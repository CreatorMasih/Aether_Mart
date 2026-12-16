import { adminRepository } from './admin.repository';
import { UserStatus, UserRole } from '@prisma/client';
import { NotFoundError, BadRequestError } from '../../common/middlewares/errorHandler.middleware';
import { createModuleLogger } from '../../utils/logger';

import notificationService from '../../common/services/notification.service';
import { uploadToCloudinary } from '../../config/cloudinary.config';
import { sendMulticastPushNotification } from '../../config/firebase.config';
import { getOptionalIO } from '../../socket/socket.gateway';
import { prisma } from '../../config/database.config';

const log = createModuleLogger('AdminService');

export class AdminService {
  // ─── User Management ────────────────────────────────────────────────────────

  public async getUsers(
    adminUserId: string,
    query: { page?: number; limit?: number; search?: string; role?: string }
  ): Promise<any> {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit || 10)));
    const search = query.search || undefined;
    const role = query.role ? (query.role as UserRole) : undefined;

    return adminRepository.findUsers({ page, limit, search, role });
  }

  public async updateUserStatus(
    adminUserId: string,
    targetUserId: string,
    status: UserStatus,
    ipAddress: string
  ): Promise<any> {
    const user = await adminRepository.findUserById(targetUserId);
    if (!user) throw new NotFoundError('User');

    if (user.id === adminUserId) {
      throw new BadRequestError('You cannot change your own status.');
    }

    const isActive = status === UserStatus.ACTIVE;
    const updated = await adminRepository.updateUserStatus(targetUserId, status, isActive);

    // Write Audit Log
    await adminRepository.logAction({
      userId: adminUserId,
      action: 'USER_STATUS_CHANGE',
      targetType: 'User',
      targetId: targetUserId,
      beforeValue: { status: user.status, isActive: user.isActive },
      afterValue: { status: updated.status, isActive: updated.isActive },
      ipAddress,
    });

    log.info(`Admin ${adminUserId} updated status of User ${targetUserId} to ${status}`);
    return updated;
  }

  // ─── Merchant Approvals ───────────────────────────────────────────────────

  public async getPendingMerchants(): Promise<any[]> {
    return adminRepository.findPendingMerchants();
  }

  public async approveMerchant(
    adminUserId: string,
    merchantId: string,
    approve: boolean,
    ipAddress: string,
    rejectionReason?: string
  ): Promise<any> {
    const merchant = await adminRepository.findMerchantById(merchantId);
    if (!merchant) throw new NotFoundError('Merchant profile');

    const updated = await adminRepository.updateMerchantApproval(merchantId, approve);

    // Audit log
    await adminRepository.logAction({
      userId: adminUserId,
      action: approve ? 'MERCHANT_APPROVE' : 'MERCHANT_REJECT',
      targetType: 'Merchant',
      targetId: merchantId,
      beforeValue: { isApproved: merchant.isApproved },
      afterValue: { isApproved: updated.isApproved, rejectionReason },
      ipAddress,
    });

    // Notify Shopkeeper
    const notifTitle = approve ? 'Store Verification Approved' : 'Store Verification Rejected';
    const notifBody = approve
      ? 'Congratulations! Your store has been approved by Admin. You can now receive live orders.'
      : `Your store verification was rejected.${rejectionReason ? ` Reason: ${rejectionReason}` : ' Please review your store documents and details.'}`;

    const notif = await notificationService.createNotification({
      userId: merchant.userId,
      title: notifTitle,
      body: notifBody,
      type: 'MERCHANT_VERIFICATION_STATUS',
      data: { isApproved: approve, rejectionReason: rejectionReason || null },
    });

    const io = getOptionalIO();
    if (io) {
      io.to(`user:${merchant.userId}`).emit('notification:new', {
        id: notif.id,
        title: notifTitle,
        body: notifBody,
        type: 'MERCHANT_VERIFICATION_STATUS',
        createdAt: notif.createdAt,
      });
    }

    log.info(`Admin ${adminUserId} set approval of Merchant ${merchantId} to ${approve}`);
    return updated;
  }

  // ─── Rider Approvals ──────────────────────────────────────────────────────

  public async getPendingRiders(): Promise<any[]> {
    return adminRepository.findPendingRiders();
  }

  public async approveRider(
    adminUserId: string,
    riderId: string,
    approve: boolean,
    ipAddress: string,
    rejectionReason?: string
  ): Promise<any> {
    const rider = await adminRepository.findRiderById(riderId);
    if (!rider) throw new NotFoundError('Rider profile');

    const updated = await adminRepository.updateRiderApproval(riderId, approve);

    // Audit log
    await adminRepository.logAction({
      userId: adminUserId,
      action: approve ? 'RIDER_APPROVE' : 'RIDER_REJECT',
      targetType: 'Rider',
      targetId: riderId,
      beforeValue: { isApproved: rider.isApproved },
      afterValue: { isApproved: updated.isApproved, rejectionReason },
      ipAddress,
    });

    // Create persisted notification for Rider
    const notif = await notificationService.createNotification({
      userId: rider.userId,
      title: approve ? 'Rider Verification Approved' : 'Rider Verification Rejected',
      body: approve
        ? 'Your rider account and verification documents have been approved by Admin. You are now authorized to go online and accept delivery jobs.'
        : `Your rider verification was rejected by Admin.${rejectionReason ? ` Reason: ${rejectionReason}` : ' Please check your profile and re-upload valid documents.'}`,
      type: 'RIDER_VERIFICATION_STATUS',
      data: { isApproved: approve, rejectionReason: rejectionReason || null },
    });

    const io = getOptionalIO();
    if (io) {
      io.to(`user:${rider.userId}`).emit('notification:new', {
        id: notif.id,
        title: notif.title,
        body: notif.body,
        type: notif.type,
        createdAt: notif.createdAt,
      });
    }

    log.info(`Admin ${adminUserId} set approval of Rider ${riderId} to ${approve}`);
    return updated;
  }

  // ─── Product Moderation ───────────────────────────────────────────────────

  public async moderateProduct(
    adminUserId: string,
    productId: string,
    isActive: boolean,
    ipAddress: string
  ): Promise<any> {
    const product = await adminRepository.findProductById(productId);
    if (!product) throw new NotFoundError('Product');

    const updated = await adminRepository.updateProductStatus(productId, isActive);

    // Audit log
    await adminRepository.logAction({
      userId: adminUserId,
      action: 'PRODUCT_MODERATE',
      targetType: 'Product',
      targetId: productId,
      beforeValue: { isActive: product.isActive },
      afterValue: { isActive: updated.isActive },
      ipAddress,
    });

    log.info(`Admin ${adminUserId} set product ${productId} active status to ${isActive}`);
    return updated;
  }

  // ─── Banner Management ─────────────────────────────────────────────────────

  public async getBanners(): Promise<any[]> {
    return adminRepository.findBanners();
  }

  public async createBanner(adminUserId: string, data: any, ipAddress: string): Promise<any> {
    const banner = await adminRepository.createBanner({
      title: data.title,
      imageUrl: data.imageUrl,
      linkType: data.linkType,
      linkTarget: data.linkTarget,
      isActive: data.isActive ?? true,
      displayOrder: data.displayOrder ?? 0,
      startsAt: data.startsAt ? new Date(data.startsAt) : null,
      endsAt: data.endsAt ? new Date(data.endsAt) : null,
    });

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'BANNER_CREATE',
      targetType: 'Banner',
      targetId: banner.id,
      afterValue: banner,
      ipAddress,
    });

    return banner;
  }

  public async updateBanner(adminUserId: string, bannerId: string, data: any, ipAddress: string): Promise<any> {
    const banner = await adminRepository.findBannerById(bannerId);
    if (!banner) throw new NotFoundError('Banner');

    const updateData: any = { ...data };
    if (data.startsAt !== undefined) updateData.startsAt = data.startsAt ? new Date(data.startsAt) : null;
    if (data.endsAt !== undefined) updateData.endsAt = data.endsAt ? new Date(data.endsAt) : null;

    const updated = await adminRepository.updateBanner(bannerId, updateData);

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'BANNER_UPDATE',
      targetType: 'Banner',
      targetId: bannerId,
      beforeValue: banner,
      afterValue: updated,
      ipAddress,
    });

    return updated;
  }

  public async deleteBanner(adminUserId: string, bannerId: string, ipAddress: string): Promise<void> {
    const banner = await adminRepository.findBannerById(bannerId);
    if (!banner) throw new NotFoundError('Banner');

    await adminRepository.deleteBanner(bannerId);

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'BANNER_DELETE',
      targetType: 'Banner',
      targetId: bannerId,
      beforeValue: banner,
      ipAddress,
    });
  }

  // ─── Coupon Management ─────────────────────────────────────────────────────

  public async getCoupons(): Promise<any[]> {
    return adminRepository.findCoupons();
  }

  public async createCoupon(adminUserId: string, data: any, ipAddress: string): Promise<any> {
    const coupon = await adminRepository.createCoupon({
      code: data.code.toUpperCase(),
      type: data.type,
      value: data.value,
      minOrderValue: data.minOrderValue ?? 0.0,
      maxDiscount: data.maxDiscount ?? null,
      usageLimit: data.usageLimit ?? 1,
      expiry: new Date(data.expiry),
      isActive: data.isActive ?? true,
    });

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'COUPON_CREATE',
      targetType: 'Coupon',
      targetId: coupon.id,
      afterValue: coupon,
      ipAddress,
    });

    return coupon;
  }

  public async updateCoupon(adminUserId: string, couponId: string, data: any, ipAddress: string): Promise<any> {
    const coupon = await adminRepository.findCouponById(couponId);
    if (!coupon) throw new NotFoundError('Coupon');

    const updateData: any = { ...data };
    if (data.code) updateData.code = data.code.toUpperCase();
    if (data.expiry) updateData.expiry = new Date(data.expiry);

    const updated = await adminRepository.updateCoupon(couponId, updateData);

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'COUPON_UPDATE',
      targetType: 'Coupon',
      targetId: couponId,
      beforeValue: coupon,
      afterValue: updated,
      ipAddress,
    });

    return updated;
  }

  public async deleteCoupon(adminUserId: string, couponId: string, ipAddress: string): Promise<any> {
    const coupon = await adminRepository.findCouponById(couponId);
    if (!coupon) throw new NotFoundError('Coupon');

    const updated = await adminRepository.deleteCoupon(couponId);

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'COUPON_DISABLE',
      targetType: 'Coupon',
      targetId: couponId,
      beforeValue: { isActive: coupon.isActive },
      afterValue: { isActive: false },
      ipAddress,
    });

    return updated;
  }

  // ─── Settings Management ───────────────────────────────────────────────────

  public async getSettings(): Promise<any[]> {
    return adminRepository.findSettings();
  }

  public async bulkUpdateSettings(adminUserId: string, settings: any[], ipAddress: string): Promise<any[]> {
    const beforeValues = await adminRepository.findSettings();
    const updatedList = [];

    for (const item of settings) {
      const updated = await adminRepository.upsertSetting(item.key, item.value, item.description);
      updatedList.push(updated);
    }

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'SETTINGS_BULK_UPDATE',
      targetType: 'AppSetting',
      beforeValue: beforeValues,
      afterValue: updatedList,
      ipAddress,
    });

    log.info(`Admin ${adminUserId} bulk updated ${settings.length} app settings`);
    return updatedList;
  }

  // ─── Analytics ─────────────────────────────────────────────────────────────

  public async getKPIs(): Promise<any> {
    return adminRepository.calculateKPIs();
  }

  public async getStorePerformance(): Promise<any[]> {
    return adminRepository.calculateStorePerformance();
  }

  public async getRiderPerformance(): Promise<any[]> {
    return adminRepository.calculateRiderPerformance();
  }

  public async getOrderFunnel(): Promise<any> {
    return adminRepository.calculateOrderFunnel();
  }

  public async getCancellationAnalytics(): Promise<any> {
    return adminRepository.calculateCancellationAnalytics();
  }

  public async getTopProducts(): Promise<any[]> {
    return adminRepository.calculateTopProducts();
  }

  public async getCategoryAnalytics(): Promise<any[]> {
    return adminRepository.calculateCategoryAnalytics();
  }

  public async getAuditLogs(
    query: { page?: number; limit?: number }
  ): Promise<any> {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit || 10)));
    return adminRepository.findAuditLogs({ page, limit });
  }

  public async updateMerchantCommission(
    adminUserId: string,
    merchantId: string,
    commissionRatePercentage: number,
    ipAddress: string
  ): Promise<any> {
    const merchant = await adminRepository.findMerchantById(merchantId);
    if (!merchant) throw new NotFoundError('Merchant profile');

    const updated = await adminRepository.updateStoreCommission(merchantId, commissionRatePercentage);

    // Audit log
    await adminRepository.logAction({
      userId: adminUserId,
      action: 'MERCHANT_COMMISSION_UPDATE',
      targetType: 'Merchant',
      targetId: merchantId,
      beforeValue: { commissionRate: merchant.store ? merchant.store.commissionRate : undefined },
      afterValue: { commissionRate: commissionRatePercentage / 100 },
      ipAddress,
    });

    log.info(`Admin ${adminUserId} adjusted commission rate for Merchant ${merchantId} to ${commissionRatePercentage}%`);
    return updated;
  }

  // ─── Master Overview ───────────────────────────────────────────────────────

  public async getMasterOverview(): Promise<any> {
    return adminRepository.getMasterOverview();
  }

  // ─── Banner Image Upload ───────────────────────────────────────────────────

  public async uploadBannerImage(file: Express.Multer.File): Promise<{ url: string; publicId: string }> {
    return uploadToCloudinary(file.buffer, 'banners', {
      originalFilename: file.originalname,
      mimetype: file.mimetype,
    });
  }

  // ─── Rider Document Upload & Details ───────────────────────────────────────

  public async getRiderDocuments(riderId: string): Promise<any> {
    const rider = await adminRepository.findRiderById(riderId);
    if (!rider) throw new NotFoundError('Rider');
    return rider;
  }

  public async uploadRiderDocument(
    adminUserId: string,
    riderId: string,
    docType: 'LICENSE' | 'RC' | 'INSURANCE' | 'AADHAAR' | 'PHOTO',
    file: Express.Multer.File,
    ipAddress: string
  ): Promise<any> {
    const rider = await adminRepository.findRiderById(riderId);
    if (!rider) throw new NotFoundError('Rider');

    const uploaded = await uploadToCloudinary(file.buffer, 'documents', {
      originalFilename: file.originalname,
      mimetype: file.mimetype,
    });

    const updateData: any = {};
    if (docType === 'LICENSE') {
      updateData.licenseDocUrl = uploaded.url;
      updateData.isLicenseUploaded = true;
    } else if (docType === 'RC') {
      updateData.rcDocUrl = uploaded.url;
      updateData.isRcUploaded = true;
    } else if (docType === 'INSURANCE') {
      updateData.insuranceDocUrl = uploaded.url;
      updateData.isInsuranceUploaded = true;
    } else if (docType === 'AADHAAR') {
      updateData.aadhaarDocUrl = uploaded.url;
    } else if (docType === 'PHOTO') {
      updateData.photoUrl = uploaded.url;
    }

    const updated = await adminRepository.updateRider(riderId, updateData);

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'RIDER_DOCUMENT_UPLOAD',
      targetType: 'Rider',
      targetId: riderId,
      afterValue: { docType, url: uploaded.url },
      ipAddress,
    });

    return { rider: updated, uploaded };
  }

  public async deleteRiderDocument(
    adminUserId: string,
    riderId: string,
    docType: 'LICENSE' | 'RC' | 'INSURANCE' | 'AADHAAR' | 'PHOTO',
    ipAddress: string
  ): Promise<any> {
    const rider = await adminRepository.findRiderById(riderId);
    if (!rider) throw new NotFoundError('Rider');

    const updateData: any = {};
    if (docType === 'LICENSE') {
      updateData.licenseDocUrl = null;
      updateData.isLicenseUploaded = false;
    } else if (docType === 'RC') {
      updateData.rcDocUrl = null;
      updateData.isRcUploaded = false;
    } else if (docType === 'INSURANCE') {
      updateData.insuranceDocUrl = null;
      updateData.isInsuranceUploaded = false;
    } else if (docType === 'AADHAAR') {
      updateData.aadhaarDocUrl = null;
    } else if (docType === 'PHOTO') {
      updateData.photoUrl = null;
    }

    const updated = await adminRepository.updateRider(riderId, updateData);

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'RIDER_DOCUMENT_DELETE',
      targetType: 'Rider',
      targetId: riderId,
      afterValue: { docType },
      ipAddress,
    });

    return updated;
  }

  public async updateRiderDetails(
    adminUserId: string,
    riderId: string,
    details: any,
    ipAddress: string
  ): Promise<any> {
    const rider = await adminRepository.findRiderById(riderId);
    if (!rider) throw new NotFoundError('Rider');

    const updated = await adminRepository.updateRider(riderId, details);

    await adminRepository.logAction({
      userId: adminUserId,
      action: 'RIDER_DETAILS_UPDATE',
      targetType: 'Rider',
      targetId: riderId,
      afterValue: details,
      ipAddress,
    });

    return updated;
  }

  // ─── Notification Broadcast & History ──────────────────────────────────────

  public async sendNotificationBroadcast(
    adminUserId: string,
    payload: {
      target: 'ALL' | 'CUSTOMER' | 'SHOPKEEPER' | 'RIDER' | 'USER';
      userId?: string;
      title: string;
      body: string;
      type?: string;
      link?: string;
    },
    ipAddress: string
  ): Promise<any> {
    if (payload.target === 'USER' && !payload.userId) {
      throw new BadRequestError('userId is required when target is USER');
    }

    const recipients = await adminRepository.findNotificationRecipients(payload.target, payload.userId);
    if (recipients.length === 0) {
      throw new BadRequestError('No active users found for the selected audience');
    }

    const notifType = payload.type || 'SYSTEM';
    const dataPayload = payload.link ? JSON.stringify({ link: payload.link, fromAdmin: true }) : JSON.stringify({ fromAdmin: true });

    // 1. Persist in DB in bulk
    await prisma.notification.createMany({
      data: recipients.map((u) => ({
        userId: u.id,
        title: payload.title,
        body: payload.body,
        type: notifType,
        data: dataPayload,
      })),
    });

    // 2. Real-time Socket.IO delivery
    const io = getOptionalIO();
    if (io) {
      const socketPayload = {
        title: payload.title,
        body: payload.body,
        type: notifType,
        link: payload.link || null,
        createdAt: new Date().toISOString(),
      };
      if (payload.target === 'USER' && payload.userId) {
        io.to(`user:${payload.userId}`).emit('notification:new', socketPayload);
      } else if (payload.target === 'CUSTOMER') {
        io.to('customers').emit('notification:new', socketPayload);
      } else if (payload.target === 'SHOPKEEPER') {
        io.to('merchants').emit('notification:new', socketPayload);
      } else if (payload.target === 'RIDER') {
        io.to('riders').emit('notification:new', socketPayload);
      } else {
        io.to('customers').emit('notification:new', socketPayload);
        io.to('merchants').emit('notification:new', socketPayload);
        io.to('riders').emit('notification:new', socketPayload);
      }
    }

    // 3. FCM Multicast push to devices with tokens
    const fcmTokens = recipients.map((u) => u.fcmToken).filter((t): t is string => Boolean(t));
    let pushResult = { successCount: 0, failureCount: 0 };
    if (fcmTokens.length > 0) {
      pushResult = await sendMulticastPushNotification(fcmTokens, {
        title: payload.title,
        body: payload.body,
        data: { type: notifType, ...(payload.link ? { link: payload.link } : {}) },
      });
    }

    // 4. Audit Log (also powers Sent History)
    await adminRepository.logAction({
      userId: adminUserId,
      action: 'NOTIFICATION_BROADCAST',
      targetType: payload.target,
      targetId: payload.userId || undefined,
      afterValue: {
        target: payload.target,
        userId: payload.userId || null,
        title: payload.title,
        body: payload.body,
        type: notifType,
        link: payload.link || null,
        recipientCount: recipients.length,
        pushSentCount: pushResult.successCount,
      },
      ipAddress,
    });

    log.info(`Admin ${adminUserId} broadcast notification "${payload.title}" to ${recipients.length} users (${payload.target})`);
    return {
      recipientCount: recipients.length,
      pushSentCount: pushResult.successCount,
      target: payload.target,
      title: payload.title,
    };
  }

  public async getNotificationHistory(): Promise<any[]> {
    const logs = await adminRepository.findNotificationHistory(40);
    return logs.map((entry: any) => {
      let parsed: any = {};
      try {
        parsed = entry.afterValue ? JSON.parse(entry.afterValue) : {};
      } catch {
        parsed = {};
      }
      return {
        id: entry.id,
        target: parsed.target || entry.targetType,
        title: parsed.title || 'Notification',
        body: parsed.body || '',
        type: parsed.type || 'SYSTEM',
        recipientCount: parsed.recipientCount || 0,
        pushSentCount: parsed.pushSentCount || 0,
        sentBy: entry.user?.email || 'Admin',
        createdAt: entry.createdAt,
      };
    });
  }

  // ─── Orders, Catalog, Finance, Support Monitors ────────────────────────────

  public async getOrders(query: {
    page?: number;
    limit?: number;
    status?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    search?: string;
  }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit || 20)));
    return adminRepository.findOrders({
      page,
      limit,
      status: query.status || undefined,
      paymentMethod: query.paymentMethod || undefined,
      paymentStatus: query.paymentStatus || undefined,
      search: query.search || undefined,
    });
  }

  public async getOrderById(orderId: string) {
    const order = await adminRepository.findOrderById(orderId);
    if (!order) throw new NotFoundError('Order');
    return order;
  }

  public async getStores(search?: string) {
    return adminRepository.findAllStores(search);
  }

  public async getProducts(query: {
    page?: number;
    limit?: number;
    search?: string;
    storeId?: string;
    categoryId?: string;
    activeFilter?: string;
  }) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit || 25)));
    return adminRepository.findAllProducts({
      page,
      limit,
      search: query.search || undefined,
      storeId: query.storeId || undefined,
      categoryId: query.categoryId || undefined,
      activeFilter: query.activeFilter || undefined,
    });
  }

  public async getCategories() {
    return adminRepository.findAllCategories();
  }

  public async getFinanceSummary() {
    return adminRepository.getFinanceSummary();
  }

  public async getSupportTickets(status?: string) {
    return adminRepository.findSupportTickets(status);
  }

  public async updateSupportTicket(
    adminUserId: string,
    ticketId: string,
    data: { status?: string; priority?: string },
    ipAddress: string
  ) {
    const updated = await adminRepository.updateSupportTicket(ticketId, data);
    await adminRepository.logAction({
      userId: adminUserId,
      action: 'SUPPORT_TICKET_UPDATE',
      targetType: 'SupportTicket',
      targetId: ticketId,
      afterValue: data,
      ipAddress,
    });
    return updated;
  }

  public async getRecentReviews() {
    return adminRepository.findRecentReviews();
  }
}

export const adminService = new AdminService();
export default adminService;
