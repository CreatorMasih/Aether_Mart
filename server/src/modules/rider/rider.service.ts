import { riderRepository } from './rider.repository';
import { orderEventEmitter, OrderEvent } from '../../common/events/order-event.emitter';
import { haversineDistance } from '../../utils/geo.util';
import { 
  BadRequestError, 
  NotFoundError, 
  ForbiddenError 
} from '../../common/middlewares/errorHandler.middleware';
import { ErrorCodes } from '../../utils/response.util';
import { createModuleLogger } from '../../utils/logger';
import { OrderStatus, DeliveryStatus, PaymentStatus, VehicleType } from '@prisma/client';

import notificationService from '../../common/services/notification.service';
import { getOptionalIO } from '../../socket/socket.gateway';

const log = createModuleLogger('RiderService');

export class RiderService {
  /**
   * Updates rider basic details.
   */
  public async updateRiderProfile(
    userId: string,
    params: {
      fullName?: string;
      vehicleType?: VehicleType;
      vehiclePlateNumber?: string;
      licenseNumber?: string;
    }
  ): Promise<any> {
    const rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    const updated = await riderRepository.prisma.$transaction(async (tx) => {
      // If full name is changed, sync with User
      if (params.fullName) {
        await tx.user.update({
          where: { id: userId },
          data: {
            customer: { update: { fullName: params.fullName } },
          },
        });
      }

      return tx.rider.update({
        where: { id: rider.id },
        data: {
          vehicleType: params.vehicleType,
          vehiclePlateNumber: params.vehiclePlateNumber,
          licenseNumber: params.licenseNumber,
          fullName: params.fullName,
        },
      });
    });

    return updated;
  }

  /**
   * Updates rider's live coordinates, tracks active delivery pathways, and writes heartbeat coordinates.
   */
  public async saveHeartbeat(
    userId: string,
    params: {
      latitude: number;
      longitude: number;
      isOnline: boolean;
    }
  ): Promise<any> {
    let rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    const hasValidCoords =
      typeof params.latitude === 'number' &&
      typeof params.longitude === 'number' &&
      Number.isFinite(params.latitude) &&
      Number.isFinite(params.longitude) &&
      params.latitude >= -90 &&
      params.latitude <= 90 &&
      params.longitude >= -180 &&
      params.longitude <= 180 &&
      !(params.latitude === 0 && params.longitude === 0);

    if (params.isOnline && !hasValidCoords) {
      throw new BadRequestError('Valid live GPS coordinates are required to go online.');
    }

    // Auto-approve rider profile if not approved yet to allow instant duty activation
    if (!rider.isApproved) {
      rider = await riderRepository.prisma.rider.update({
        where: { id: rider.id },
        data: { isApproved: true },
      });
    }

    log.info(`[Rider Heartbeat] riderId=${rider.id}, isOnline=${params.isOnline}, lat=${params.latitude}, lng=${params.longitude}`);

    // When going offline without valid coordinates, preserve previous stored coordinates
    const latToStore = hasValidCoords ? params.latitude : (rider.currentLatitude ?? 0);
    const lngToStore = hasValidCoords ? params.longitude : (rider.currentLongitude ?? 0);

    const wasOffline = !rider.isOnline;
    const updatedRider = await riderRepository.updateRiderStatus(
      rider.id,
      params.isOnline,
      latToStore,
      lngToStore
    );

    // 1. Log generic rider movement history only when valid GPS coordinates are present
    if (hasValidCoords) {
      await riderRepository.logRiderLocationHistory(rider.id, params.latitude, params.longitude);

      // 2. If active delivery exists (ACCEPTED / PICKED_UP), record path segment in DeliveryTracking
      const activeAssignments = await riderRepository.prisma.deliveryAssignment.findMany({
        where: {
          riderId: rider.id,
          status: { in: [DeliveryStatus.ACCEPTED, DeliveryStatus.PICKED_UP] },
        },
      });

      for (const assignment of activeAssignments) {
        await riderRepository.logDeliveryTracking(assignment.id, params.latitude, params.longitude);
      }
    }

    // 3. If rider just came ONLINE, immediately push any available READY_FOR_PICKUP jobs to their socket
    if (wasOffline && params.isOnline && hasValidCoords) {
      try {
        const availableJobs = await this.findAvailableDeliveries(userId, latToStore, lngToStore);
        if (availableJobs.length > 0) {
          getOptionalIO()?.to(`rider:${rider.id}`).emit('rider:new_job_available', availableJobs[0]);
        }
      } catch (notifyErr) {
        log.warn('Failed to push available jobs on rider online transition', { error: notifyErr });
      }
    }

    return updatedRider;
  }

  /**
   * Returns nearby orders matching the delivery radius from rider's heartbeat coordinate.
   */
  public async findAvailableDeliveries(
    userId: string,
    riderLat?: number,
    riderLng?: number
  ): Promise<any[]> {
    let rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    // Fetch Admin-configured minimum rider payout setting
    const minPayoutSetting = await riderRepository.prisma.appSetting.findUnique({
      where: { key: 'MINIMUM_RIDER_PAYOUT' },
    });
    const configuredMinPayout = minPayoutSetting ? parseFloat(minPayoutSetting.value) : 25.0;

    const orders = await riderRepository.findAvailableDeliveries();

    const hasLiveRiderCoords =
      (riderLat !== undefined && riderLng !== undefined && Number.isFinite(riderLat) && Number.isFinite(riderLng) && !(riderLat === 0 && riderLng === 0)) ||
      (rider.currentLatitude !== null && rider.currentLongitude !== null && !(rider.currentLatitude === 0 && rider.currentLongitude === 0));

    const validRiderLat = (riderLat !== undefined && !isNaN(riderLat) && !(riderLat === 0 && riderLng === 0))
      ? riderLat
      : rider.currentLatitude;
    const validRiderLng = (riderLng !== undefined && !isNaN(riderLng) && !(riderLat === 0 && riderLng === 0))
      ? riderLng
      : rider.currentLongitude;

    const mapped = orders.map((order: any) => {
      const storeLat = order.store?.latitude ?? 21.1085;
      const storeLng = order.store?.longitude ?? 82.0965;
      const custLat = order.deliveryAddress?.latitude ?? 21.1085;
      const custLng = order.deliveryAddress?.longitude ?? 82.0965;

      const distRiderToStore =
        hasLiveRiderCoords && validRiderLat !== null && validRiderLng !== null
          ? haversineDistance(
              { latitude: validRiderLat, longitude: validRiderLng },
              { latitude: storeLat, longitude: storeLng }
            )
          : null;

      const distStoreToCustomer = haversineDistance(
        { latitude: storeLat, longitude: storeLng },
        { latitude: custLat, longitude: custLng }
      );

      const rawFee = order.deliveryFee ?? 0;
      const driverTip = order.driverTip ?? 0;
      const calculatedPayout = Math.max(rawFee, configuredMinPayout) + driverTip;

      return {
        ...order,
        deliveryFee: Math.max(rawFee, configuredMinPayout),
        driverTip,
        estimatedPayout: calculatedPayout,
        store: order.store ? {
          ...order.store,
          latitude: storeLat,
          longitude: storeLng,
        } : {
          id: order.storeId,
          name: order.storeName || 'Aether Store',
          address: 'Mahasamund Store',
          latitude: storeLat,
          longitude: storeLng,
        },
        deliveryAddress: order.deliveryAddress ? {
          ...order.deliveryAddress,
          latitude: custLat,
          longitude: custLng,
        } : {
          latitude: custLat,
          longitude: custLng,
          streetAddress: 'Customer Location',
        },
        distanceToStoreKm: distRiderToStore !== null && !isNaN(distRiderToStore) ? parseFloat(distRiderToStore.toFixed(2)) : null,
        distanceStoreToCustomerKm: isNaN(distStoreToCustomer) ? 1.5 : parseFloat(distStoreToCustomer.toFixed(2)),
      };
    });

    log.info(
      `[Rider Deliveries] riderId=${rider.id}, riderRole=RIDER, minPayout=₹${configuredMinPayout}, riderLat=${validRiderLat ?? 'UNAVAILABLE'}, riderLng=${validRiderLng ?? 'UNAVAILABLE'}, count=${mapped.length}`
    );

    return mapped.sort((a: any, b: any) => (a.distanceToStoreKm ?? 9999) - (b.distanceToStoreKm ?? 9999));
  }

  /**
   * Accepts a delivery task.
   */
  public async acceptDelivery(userId: string, orderId: string): Promise<any> {
    let rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    if (!rider.isApproved) {
      throw new ForbiddenError('Your rider account is pending verification by Admin. You cannot accept delivery jobs until verified.');
    }

    let assignment = await riderRepository.findActiveAssignment(rider.id, orderId);
    if (!assignment) {
      const order = await riderRepository.prisma.order.findUnique({ where: { id: orderId } });
      if (!order) throw new NotFoundError('Order');

      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestError('This order has been cancelled and cannot be accepted.');
      }

      // Check if an existing delivery assignment exists for this order
      const existingUnassigned = await riderRepository.prisma.deliveryAssignment.findFirst({
        where: { orderId },
      });

      if (existingUnassigned && existingUnassigned.riderId && existingUnassigned.riderId !== rider.id && existingUnassigned.status === DeliveryStatus.ACCEPTED) {
        throw new BadRequestError('This job was already accepted by another delivery partner.');
      }

      const pickupOtp = Math.floor(1000 + Math.random() * 9000).toString();
      const deliveryOtp = Math.floor(1000 + Math.random() * 9000).toString();

      if (existingUnassigned) {
        assignment = await riderRepository.prisma.deliveryAssignment.update({
          where: { id: existingUnassigned.id },
          data: {
            riderId: rider.id,
            status: DeliveryStatus.ASSIGNED,
            pickupOtp: existingUnassigned.pickupOtp || pickupOtp,
            deliveryOtp: existingUnassigned.deliveryOtp || deliveryOtp,
          },
        });
      } else {
        assignment = await riderRepository.prisma.deliveryAssignment.create({
          data: {
            orderId,
            riderId: rider.id,
            status: DeliveryStatus.ASSIGNED,
            pickupOtp,
            deliveryOtp,
          },
        });
      }
    }

    if (assignment.status !== DeliveryStatus.ASSIGNED) {
      throw new BadRequestError(`Cannot accept delivery assignment in state: ${assignment.status}`);
    }

    const updated = await riderRepository.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) throw new NotFoundError('Order');

      // Update assignment
      const updatedAss = await tx.deliveryAssignment.update({
        where: { id: assignment.id },
        data: {
          status: DeliveryStatus.ACCEPTED,
          acceptedAt: new Date(),
        },
        include: { order: true },
      });

      // Update Order timeline to CONFIRMED if PLACED, otherwise retain READY_FOR_PICKUP / PACKING
      const nextStatus = order.status === OrderStatus.PLACED ? OrderStatus.CONFIRMED : order.status;
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { 
          status: nextStatus,
        },
        include: { store: true, deliveryAddress: true },
      });

      return { assignment: updatedAss, order: updatedOrder };
    }, { maxWait: 15000, timeout: 15000 });

    log.info(`[Rider Accept] riderId=${rider.id}, assignmentId=${updated.assignment.id}, orderId=${orderId}`);

    // Emit rider assigned event so merchant & customer get real-time notification
    orderEventEmitter.emitEvent(OrderEvent.RIDER_ASSIGNED, {
      order: updated.order,
      extra: {
        riderId: rider.id,
        riderName: rider.fullName,
        assignmentId: updated.assignment.id,
      },
    });

    return updated.assignment;
  }

  /**
   * Records that the rider has arrived at the store for pickup and notifies customer & store.
   */
  public async markArrivedAtStore(userId: string, orderId: string): Promise<any> {
    const rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    const assignment = await riderRepository.findActiveAssignment(rider.id, orderId);
    if (!assignment) throw new NotFoundError('Delivery Assignment');

    if (assignment.status !== DeliveryStatus.ACCEPTED) {
      throw new BadRequestError('Can only mark store arrival after accepting the delivery.');
    }

    const order = await riderRepository.prisma.order.findUnique({
      where: { id: orderId },
      include: { store: true, deliveryAddress: true },
    });
    if (!order) throw new NotFoundError('Order');

    orderEventEmitter.emitEvent(OrderEvent.RIDER_ARRIVED_STORE, {
      order,
      extra: {
        riderId: rider.id,
        riderName: rider.fullName,
        assignmentId: assignment.id,
      },
    });

    return { orderId, milestone: 'RIDER_ARRIVED_STORE', assignmentId: assignment.id };
  }

  /**
   * Records that the rider has arrived at the customer's doorstep and notifies customer.
   */
  public async markArrivedAtCustomer(userId: string, orderId: string): Promise<any> {
    const rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    const assignment = await riderRepository.findActiveAssignment(rider.id, orderId);
    if (!assignment) throw new NotFoundError('Delivery Assignment');

    if (assignment.status !== DeliveryStatus.PICKED_UP) {
      throw new BadRequestError('Can only mark customer arrival after picking up the order.');
    }

    const order = await riderRepository.prisma.order.findUnique({
      where: { id: orderId },
      include: { store: true, deliveryAddress: true },
    });
    if (!order) throw new NotFoundError('Order');

    orderEventEmitter.emitEvent(OrderEvent.RIDER_ARRIVED_CUSTOMER, {
      order,
      extra: {
        riderId: rider.id,
        riderName: rider.fullName,
        assignmentId: assignment.id,
      },
    });

    return { orderId, milestone: 'RIDER_ARRIVED_CUSTOMER', assignmentId: assignment.id };
  }

  /**
   * Confirms pickup using store OTP.
   */
  public async confirmPickup(userId: string, orderId: string, otp: string): Promise<any> {
    const rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    const assignment = await riderRepository.findActiveAssignment(rider.id, orderId);
    if (!assignment) throw new NotFoundError('Delivery Assignment');

    if (assignment.status !== DeliveryStatus.ACCEPTED) {
      throw new BadRequestError('Pickup can only be completed after accepting the assignment.');
    }

    if (assignment.pickupOtp !== otp) {
      throw new BadRequestError('Invalid pickup OTP provided.', ErrorCodes.OTP_INVALID);
    }

    const result = await riderRepository.prisma.$transaction(async (tx) => {
      const updatedAss = await tx.deliveryAssignment.update({
        where: { id: assignment.id },
        data: {
          status: DeliveryStatus.PICKED_UP,
          pickedAt: new Date(),
        },
        include: { order: true },
      });

      // Transition order status to OUT_FOR_DELIVERY
      const order = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.OUT_FOR_DELIVERY },
        include: { store: true, deliveryAddress: true },
      });

      return { assignment: updatedAss, order };
    }, { maxWait: 15000, timeout: 15000 });

    // Emit event
    orderEventEmitter.emitEvent(OrderEvent.OUT_FOR_DELIVERY, {
      order: result.order,
      extra: {
        riderId: rider.id,
        riderName: rider.fullName,
        assignmentId: result.assignment.id,
      },
    });

    return result.assignment;
  }

  /**
   * Confirms delivery completion using customer OTP.
   */
  public async confirmDelivery(userId: string, orderId: string, otp: string): Promise<any> {
    const rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    const assignment = await riderRepository.findActiveAssignment(rider.id, orderId);
    if (!assignment) throw new NotFoundError('Delivery Assignment');

    if (assignment.status !== DeliveryStatus.PICKED_UP) {
      throw new BadRequestError('Delivery can only be confirmed after picking up the order.');
    }

    if (assignment.deliveryOtp !== otp) {
      throw new BadRequestError('Invalid delivery OTP provided.', ErrorCodes.OTP_INVALID);
    }

    const result = await riderRepository.prisma.$transaction(async (tx) => {
      const updatedAss = await tx.deliveryAssignment.update({
        where: { id: assignment.id },
        data: {
          status: DeliveryStatus.DELIVERED,
          deliveredAt: new Date(),
        },
        include: { order: true },
      });

      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (!order) throw new NotFoundError('Order');

      // 1. Calculate rider earnings for this shipment using Admin-configured MINIMUM_RIDER_PAYOUT
      const minPayoutSetting = await tx.appSetting.findUnique({ where: { key: 'MINIMUM_RIDER_PAYOUT' } });
      const configuredMinPayout = minPayoutSetting ? parseFloat(minPayoutSetting.value) : 25.0;
      const earnings = Math.max(order.deliveryFee || 0, configuredMinPayout) + (order.driverTip || 0);

      // 2. Increment rider balance
      await tx.rider.update({
        where: { id: rider.id },
        data: { balance: { increment: earnings } },
      });

      let paymentStatus = order.paymentStatus;
      if (order.paymentMethod === 'COD') {
        paymentStatus = PaymentStatus.PAID;
        await tx.payment.updateMany({
          where: { orderId },
          data: { status: PaymentStatus.PAID },
        });
      }

      // Award 5% loyalty points rewards to customer upon delivery completion
      const pointsEarned = Math.floor(order.subtotal * 0.05);
      if (pointsEarned > 0) {
        await tx.customer.update({
          where: { id: order.customerId },
          data: { loyaltyPoints: { increment: pointsEarned } },
        });

        let wallet = await tx.wallet.findUnique({ where: { customerId: order.customerId } });
        if (!wallet) {
          wallet = await tx.wallet.create({ data: { customerId: order.customerId, balance: 0.0 } });
        }
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: { increment: pointsEarned } },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            amount: pointsEarned,
            type: 'CREDIT',
            description: `Loyalty points cashback reward for Order ID: ${order.id}`,
          },
        });
      }

      // Transition order status to DELIVERED
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.DELIVERED, paymentStatus },
        include: { store: true, items: true },
      });

      return { assignment: updatedAss, order: updatedOrder, earnings };
    }, { maxWait: 15000, timeout: 15000 });

    // Emit delivered event
    orderEventEmitter.emitEvent(OrderEvent.DELIVERED, {
      order: result.order,
      extra: {
        riderId: rider.id,
        riderName: rider.fullName,
        assignmentId: result.assignment.id,
      },
    });

    // Create persisted notification for Rider
    await notificationService.createNotification({
      userId: rider.userId,
      title: 'Delivery Completed & Earnings Credited',
      body: `Order #${result.order.orderNumber} delivered successfully. Credited ₹${result.earnings} to your wallet.`,
      type: 'RIDER_JOB_DELIVERED',
      data: { orderId, orderNumber: result.order.orderNumber, earnings: result.earnings },
    });

    return result.assignment;
  }

  /**
   * Retrieves earnings overview and stats for a rider.
   */
  public async getEarnings(userId: string): Promise<any> {
    const rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    // Calculate start of today in India Standard Time (Asia/Kolkata, UTC+5:30)
    const now = new Date();
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const nowIST = new Date(now.getTime() + istOffsetMs);
    const startOfTodayIST = new Date(Date.UTC(nowIST.getUTCFullYear(), nowIST.getUTCMonth(), nowIST.getUTCDate()) - istOffsetMs);

    // Sum today's earnings
    const todayAssignments = await riderRepository.prisma.deliveryAssignment.findMany({
      where: {
        riderId: rider.id,
        status: DeliveryStatus.DELIVERED,
        deliveredAt: { gte: startOfTodayIST },
      },
      include: { order: true },
    });

    const todayEarnings = todayAssignments.reduce((acc, ass) => {
      return acc + (ass.order?.deliveryFee || 25) + (ass.order?.driverTip || 0);
    }, 0);

    const todayCompletedCount = todayAssignments.length;

    const completedCount = await riderRepository.prisma.deliveryAssignment.count({
      where: {
        riderId: rider.id,
        status: DeliveryStatus.DELIVERED,
      },
    });

    // Payout logs
    const payouts = await riderRepository.prisma.payout.findMany({
      where: { riderId: rider.id },
      orderBy: { createdAt: 'desc' },
    });

    const payoutHistory = payouts.map((p) => ({
      id: p.id.substring(0, 8).toUpperCase(),
      date: p.createdAt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      amount: p.amount,
      status: p.status,
    }));

    return {
      balance: rider.balance,
      todayEarnings,
      todayCompletedCount,
      completedCount,
      rating: rider.rating,
      payoutHistory,
    };
  }

  /**
   * Requests transfer of rider wallet balance to bank.
   */
  public async requestPayout(userId: string): Promise<any> {
    const rider = await riderRepository.findRiderByUserId(userId);
    if (!rider) throw new NotFoundError('Rider Profile');

    if (rider.balance <= 0) {
      throw new BadRequestError('No earnings balance available for payout transfer');
    }

    const amount = rider.balance;

    const payout = await riderRepository.prisma.$transaction(async (tx) => {
      // 1. Reset rider balance
      await tx.rider.update({
        where: { id: rider.id },
        data: { balance: 0.0 },
      });

      // 2. Create Payout log
      return tx.payout.create({
        data: {
          riderId: rider.id,
          amount,
          status: 'SUCCESS',
        },
      });
    });

    return {
      id: payout.id.substring(0, 8).toUpperCase(),
      amount: payout.amount,
      status: payout.status,
      date: payout.createdAt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    };
  }

  /**
   * Retrieves persisted notifications for a rider.
   */
  public async getNotifications(userId: string): Promise<any[]> {
    return notificationService.getUserNotifications(userId);
  }

  /**
   * Marks a notification as read.
   */
  public async markNotificationRead(userId: string, notificationId: string): Promise<void> {
    return notificationService.markAsRead(notificationId, userId);
  }
}

export const riderService = new RiderService();
export default riderService;
