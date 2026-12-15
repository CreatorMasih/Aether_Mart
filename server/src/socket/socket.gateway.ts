import http from 'http';
import { Server, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { verifyAccessToken } from '../utils/jwt.util';
import { logger } from '../utils/logger';
import { prisma } from '../config/database.config';
import { orderEventEmitter, OrderEvent } from '../common/events/order-event.emitter';
import notificationService from '../common/services/notification.service';

let io: Server;
const lastLocationTime = new Map<string, number>();

/**
 * Maps a domain OrderEvent to a clear human-readable customer milestone notification.
 */
export function buildCustomerOrderNotification(
  event: OrderEvent,
  order: any,
  extra?: any
): { milestone: string; title: string; body: string; soundPriority: 'chime' | 'urgent' } | null {
  const orderNumber = order?.orderNumber || order?.id?.slice(0, 8) || '';
  const storeName = order?.store?.name || extra?.storeName || 'Store';
  const riderName = extra?.riderName || order?.deliveryAssignment?.rider?.fullName || 'Delivery partner';

  switch (event) {
    case OrderEvent.CONFIRMED:
      return {
        milestone: 'CONFIRMED',
        title: 'Order Confirmed',
        body: `${storeName} accepted your order #${orderNumber}.`,
        soundPriority: 'chime',
      };
    case OrderEvent.PACKING:
      return {
        milestone: 'PACKING',
        title: 'Preparing Your Order',
        body: `${storeName} is packing your items for order #${orderNumber}.`,
        soundPriority: 'chime',
      };
    case OrderEvent.READY_FOR_PICKUP:
      return {
        milestone: 'READY_FOR_PICKUP',
        title: 'Order Packed & Ready',
        body: `Order #${orderNumber} is packed at ${storeName}. Finding a nearby rider.`,
        soundPriority: 'chime',
      };
    case OrderEvent.RIDER_ASSIGNED:
      return {
        milestone: 'RIDER_ASSIGNED',
        title: 'Rider Assigned',
        body: `${riderName} is on the way to ${storeName} to pick up order #${orderNumber}.`,
        soundPriority: 'chime',
      };
    case OrderEvent.RIDER_ARRIVED_STORE:
      return {
        milestone: 'RIDER_ARRIVED_STORE',
        title: 'Rider Reached Store',
        body: `${riderName} has arrived at ${storeName} to collect order #${orderNumber}.`,
        soundPriority: 'chime',
      };
    case OrderEvent.OUT_FOR_DELIVERY:
      return {
        milestone: 'OUT_FOR_DELIVERY',
        title: 'Order Picked Up — On the Way',
        body: `${riderName} has left ${storeName} and is heading to you with order #${orderNumber}.`,
        soundPriority: 'urgent',
      };
    case OrderEvent.RIDER_ARRIVED_CUSTOMER:
      return {
        milestone: 'RIDER_ARRIVED_CUSTOMER',
        title: 'Rider Arrived at Your Location',
        body: `${riderName} has reached your doorstep with order #${orderNumber}. Share delivery OTP to receive.`,
        soundPriority: 'urgent',
      };
    case OrderEvent.DELIVERED:
      return {
        milestone: 'DELIVERED',
        title: 'Order Delivered',
        body: `Order #${orderNumber} has been delivered. Thank you for shopping with Aether Mart!`,
        soundPriority: 'chime',
      };
    case OrderEvent.CANCELLED:
      return {
        milestone: 'CANCELLED',
        title: 'Order Cancelled',
        body: `Order #${orderNumber} has been cancelled.`,
        soundPriority: 'urgent',
      };
    default:
      return null;
  }
}

/**
 * Configure domain event listeners to broadcast database/status updates to Socket.IO clients
 */
function setupDomainEventListeners(): void {
  const events = Object.values(OrderEvent);

  for (const event of events) {
    orderEventEmitter.on(event, (data: { order: any; extra?: any }) => {
      const { order, extra } = data;
      if (!order) return;

      // Broadcast to specific order tracking room
      io.to(`order:${order.id}`).emit('order:status_update', {
        event,
        orderId: order.id,
        status: order.status,
        order,
        extra,
      });

      // Broadcast to customer room
      io.to(`customer:${order.customerId}`).emit('order:status_update', {
        event,
        orderId: order.id,
        status: order.status,
        order,
        extra,
      });

      // Broadcast to store/merchant room
      io.to(`store:${order.storeId}`).emit('order:status_update', {
        event,
        orderId: order.id,
        status: order.status,
        order,
        extra,
      });

      // Notify merchant about new orders instantly & persist notification
      if (event === OrderEvent.PLACED) {
        io.to(`store:${order.storeId}`).emit('merchant:new_order', order);
        (async () => {
          try {
            const store = await prisma.store.findUnique({
              where: { id: order.storeId },
              include: { merchant: { select: { userId: true } } },
            });
            if (store?.merchant?.userId) {
              await notificationService.createNotification({
                userId: store.merchant.userId,
                title: `New Order #${order.orderNumber}`,
                body: `New order worth ₹${order.totalAmount} received. Tap to accept or manage.`,
                type: 'MERCHANT_NEW_ORDER',
                data: { orderId: order.id, orderNumber: order.orderNumber, totalAmount: order.totalAmount },
              });
            }
          } catch (e) {
            logger.error('Failed to persist merchant new order notification', { error: e });
          }
        })();
      }

      // Notify online & approved riders about new ready for pickup jobs
      if (event === OrderEvent.READY_FOR_PICKUP) {
        io.to('riders').emit('rider:new_job_available', order);
        (async () => {
          try {
            const onlineRiders = await prisma.rider.findMany({
              where: { isOnline: true, isApproved: true },
            });
            for (const r of onlineRiders) {
              await notificationService.createNotification({
                userId: r.userId,
                title: 'New Delivery Job Available',
                body: `Order #${order.orderNumber} is ready for pickup.`,
                type: 'RIDER_JOB_AVAILABLE',
                data: { orderId: order.id, orderNumber: order.orderNumber },
              });
            }
          } catch (e) {
            logger.error('Failed to dispatch ready for pickup rider notifications', { error: e });
          }
        })();
      }

      // Let riders know if a pending job was claimed or cancelled so alerts stop immediately
      if (event === OrderEvent.RIDER_ASSIGNED || event === OrderEvent.CANCELLED) {
        io.to('riders').emit('rider:job_closed', {
          orderId: order.id,
          event,
        });
      }

      // Structured milestone notifications for customer
      const customerNotification = buildCustomerOrderNotification(event, order, extra);
      if (customerNotification) {
        const payload = {
          event,
          orderId: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          ...customerNotification,
          timestamp: new Date().toISOString(),
        };
        io.to(`customer:${order.customerId}`).emit('customer:order_notification', payload);
        io.to(`order:${order.id}`).emit('customer:order_notification', payload);

        (async () => {
          try {
            const customer = await prisma.customer.findUnique({
              where: { id: order.customerId },
              select: { userId: true },
            });
            if (customer?.userId) {
              await notificationService.createNotification({
                userId: customer.userId,
                title: customerNotification.title,
                body: customerNotification.body,
                type: `ORDER_${customerNotification.milestone}`,
                data: { orderId: order.id, orderNumber: order.orderNumber, milestone: customerNotification.milestone },
              });
            }
          } catch (e) {
            logger.error('Failed to persist customer order notification', { error: e });
          }
        })();
      }

      // Notify admins about all platform events
      io.to('admins').emit('admin:order_event', {
        event,
        orderId: order.id,
        order,
        extra,
      });
    });
  }
}

/**
 * Initialize Socket.IO Server with JWT authentication and role-based rooms
 */
export async function initializeSocket(server: http.Server): Promise<Server> {
  io = new Server(server, {
    cors: {
      origin: [
        process.env.FRONTEND_URL || 'http://localhost:5173',
        'http://localhost:5173',
        'https://localhost',
        'http://localhost',
        'capacitor://localhost',
        'https://aether-mart-six.vercel.app',
      ],
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  if (process.env.REDIS_ENABLED === 'true') {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    logger.info(`Socket.IO initializing Redis adapter with URL: ${redisUrl}`);
    const pubClient = createClient({ url: redisUrl });
    const subClient = pubClient.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    io.adapter(createAdapter(pubClient, subClient));
    logger.info('✅ Socket.IO Redis adapter connected');
  } else {
    logger.info('Socket.IO using default in-memory adapter');
  }

  // Authentication connection middleware
  io.use(async (socket: Socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization;
      if (!token) {
        return next(new Error('Authentication error: Token is required'));
      }
      const cleanToken = token.startsWith('Bearer ') ? token.slice(7) : token;
      const decoded = verifyAccessToken(cleanToken);
      socket.data.user = decoded;
      next();
    } catch (error) {
      logger.error('Socket authentication failed', { error });
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const { userId, role } = socket.data.user;
    logger.info(`Socket connected: ${socket.id} (User: ${userId}, Role: ${role})`);

    // Join general user room
    socket.join(`user:${userId}`);

    // Role-specific rooms config (non-blocking)
    (async () => {
      try {
        if (role === 'CUSTOMER') {
          const customer = await prisma.customer.findUnique({ where: { userId } });
          if (customer) {
            socket.data.customerId = customer.id;
            socket.join(`customer:${customer.id}`);
            socket.join('customers');
            logger.info(`Customer socket joined room: customer:${customer.id}`);
          }
        } else if (role === 'SHOPKEEPER') {
          const merchant = await prisma.merchant.findFirst({
            where: { userId, deletedAt: null },
            include: { store: true },
          });
          if (merchant?.store) {
            socket.data.merchantId = merchant.id;
            socket.data.storeId = merchant.store.id;
            socket.join(`store:${merchant.store.id}`);
            socket.join('merchants');
            logger.info(`Merchant socket joined room: store:${merchant.store.id}`);
          }
        } else if (role === 'RIDER') {
          const rider = await prisma.rider.findUnique({ where: { userId } });
          if (rider) {
            socket.data.riderId = rider.id;
            socket.join(`rider:${rider.id}`);
            socket.join('riders');
            logger.info(`Rider socket joined room: rider:${rider.id}`);
          }
        } else if (role === 'ADMIN') {
          socket.join('admins');
          logger.info('Admin socket joined room: admins');
        }
      } catch (error) {
        logger.error(`Error setting up roles rooms for socket ${socket.id}`, { error });
      }
    })();

    // ─── Socket Events ──────────────────────────────────────────────────────────

    // Subscribe to track order coordinates / updates
    socket.on('order:track', (data: { orderId: string }, callback?: (ack: any) => void) => {
      if (!data?.orderId) {
        if (callback) callback({ success: false, error: 'orderId is required' });
        return;
      }
      socket.join(`order:${data.orderId}`);
      logger.info(`Socket ${socket.id} tracking order:${data.orderId}`);
      if (callback) callback({ success: true, message: `Started tracking order:${data.orderId}` });
    });

    // Unsubscribe from order updates
    socket.on('order:untrack', (data: { orderId: string }, callback?: (ack: any) => void) => {
      if (!data?.orderId) {
        if (callback) callback({ success: false, error: 'orderId is required' });
        return;
      }
      socket.leave(`order:${data.orderId}`);
      logger.info(`Socket ${socket.id} untracking order:${data.orderId}`);
      if (callback) callback({ success: true, message: `Stopped tracking order:${data.orderId}` });
    });

    // Stream rider coordinates (throttled)
    socket.on('rider:location_update', async (
      data: { orderId?: string; latitude: number; longitude: number },
      callback?: (ack: any) => void
    ) => {
      const riderId = socket.data.riderId;
      if (!riderId) {
        if (callback) callback({ success: false, error: 'Only riders can emit location updates' });
        return;
      }

      const now = Date.now();
      const lastTime = lastLocationTime.get(riderId) || 0;

      // Throttle broadcast to once every 5 seconds to avoid socket flooding
      if (now - lastTime < 5000) {
        if (callback) callback({ success: true, status: 'throttled', message: 'Location update throttled' });
        return;
      }

      lastLocationTime.set(riderId, now);

      // Broadcast location to specific order room if tracking a delivery
      if (data?.orderId) {
        io.to(`order:${data.orderId}`).emit('rider:location_update', {
          orderId: data.orderId,
          riderId,
          latitude: data.latitude,
          longitude: data.longitude,
          timestamp: now,
        });
      }

      // Also send coordinates to admins
      io.to('admins').emit('rider:location_update', {
        riderId,
        latitude: data.latitude,
        longitude: data.longitude,
        timestamp: now,
      });

      if (callback) callback({ success: true, message: 'Location updated' });
    });

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id} (User: ${userId})`);
      if (socket.data.riderId) {
        lastLocationTime.delete(socket.data.riderId);
      }
    });
  });

  setupDomainEventListeners();

  return io;
}

/**
 * Accessor for the active Socket.IO server instance
 */
export function getIO(): Server {
  if (!io) {
    throw new Error('Socket.IO server has not been initialized');
  }
  return io;
}

export function getOptionalIO(): Server | null {
  return io || null;
}
