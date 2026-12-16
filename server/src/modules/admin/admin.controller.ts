import { Request, Response, NextFunction } from 'express';
import { adminService } from './admin.service';
import { jobsService } from './jobs.service';
import { sendSuccess } from '../../utils/response.util';
import {
  updateUserStatusSchema,
  approveMerchantSchema,
  approveRiderSchema,
  moderateProductSchema,
  createBannerSchema,
  updateBannerSchema,
  createCouponSchema,
  updateCouponSchema,
  bulkSettingsSchema,
  updateCommissionSchema,
  updateRiderDetailsSchema,
  sendNotificationSchema,
  updateSupportTicketSchema,
} from './admin.validator';
import { BadRequestError } from '../../common/middlewares/errorHandler.middleware';

export class AdminController {
  // ─── User Management ────────────────────────────────────────────────────────

  public async getUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const query = {
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        role: typeof req.query.role === 'string' ? req.query.role : undefined,
      };

      const data = await adminService.getUsers(adminUserId, query);
      sendSuccess(res, data, 'Users retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateUserStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const userId = req.params.userId as string;
      const payload = updateUserStatusSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.updateUserStatus(adminUserId, userId, payload.status, ipAddress);
      sendSuccess(res, data, `User status updated to ${payload.status}`);
    } catch (error) {
      next(error);
    }
  }

  // ─── Merchant Approvals ───────────────────────────────────────────────────

  public async getPendingMerchants(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getPendingMerchants();
      sendSuccess(res, data, 'Pending merchants retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async approveMerchant(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const merchantId = req.params.merchantId as string;
      const payload = approveMerchantSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.approveMerchant(
        adminUserId,
        merchantId,
        payload.approve,
        ipAddress,
        payload.rejectionReason
      );
      sendSuccess(res, data, `Merchant approval set to ${payload.approve}`);
    } catch (error) {
      next(error);
    }
  }

  // ─── Rider Approvals ──────────────────────────────────────────────────────

  public async getPendingRiders(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getPendingRiders();
      sendSuccess(res, data, 'Pending riders retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async approveRider(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const riderId = req.params.riderId as string;
      const payload = approveRiderSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.approveRider(
        adminUserId,
        riderId,
        payload.approve,
        ipAddress,
        payload.rejectionReason
      );
      sendSuccess(res, data, `Rider approval set to ${payload.approve}`);
    } catch (error) {
      next(error);
    }
  }

  // ─── Product Moderation ───────────────────────────────────────────────────

  public async moderateProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const productId = req.params.productId as string;
      const payload = moderateProductSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.moderateProduct(adminUserId, productId, payload.isActive, ipAddress);
      sendSuccess(res, data, `Product active state set to ${payload.isActive}`);
    } catch (error) {
      next(error);
    }
  }

  // ─── Banner Management ─────────────────────────────────────────────────────

  public async getBanners(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getBanners();
      sendSuccess(res, data, 'Banners retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async createBanner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const payload = createBannerSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.createBanner(adminUserId, payload, ipAddress);
      sendSuccess(res, data, 'Banner created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  public async updateBanner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const bannerId = req.params.bannerId as string;
      const payload = updateBannerSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.updateBanner(adminUserId, bannerId, payload, ipAddress);
      sendSuccess(res, data, 'Banner updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async deleteBanner(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const bannerId = req.params.bannerId as string;
      const ipAddress = (req.ip || '127.0.0.1') as string;

      await adminService.deleteBanner(adminUserId, bannerId, ipAddress);
      sendSuccess(res, null, 'Banner deleted successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Coupon Management ─────────────────────────────────────────────────────

  public async getCoupons(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getCoupons();
      sendSuccess(res, data, 'Coupons retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async createCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const payload = createCouponSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.createCoupon(adminUserId, payload, ipAddress);
      sendSuccess(res, data, 'Coupon created successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  public async updateCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const couponId = req.params.couponId as string;
      const payload = updateCouponSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.updateCoupon(adminUserId, couponId, payload, ipAddress);
      sendSuccess(res, data, 'Coupon updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async deleteCoupon(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const couponId = req.params.couponId as string;
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.deleteCoupon(adminUserId, couponId, ipAddress);
      sendSuccess(res, data, 'Coupon deactivated successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Settings Management ───────────────────────────────────────────────────

  public async getSettings(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getSettings();
      sendSuccess(res, data, 'Settings retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async bulkUpdateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const payload = bulkSettingsSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.bulkUpdateSettings(adminUserId, payload.settings, ipAddress);
      sendSuccess(res, data, 'App settings updated successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Analytics ─────────────────────────────────────────────────────────────

  public async getKPIs(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getKPIs();
      sendSuccess(res, data, 'Dashboard KPIs calculated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getStorePerformance(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getStorePerformance();
      sendSuccess(res, data, 'Store performances calculated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getRiderPerformance(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getRiderPerformance();
      sendSuccess(res, data, 'Rider performances calculated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getOrderFunnel(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getOrderFunnel();
      sendSuccess(res, data, 'Order status funnel calculated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getCancellationAnalytics(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getCancellationAnalytics();
      sendSuccess(res, data, 'Cancellation metrics calculated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getTopProducts(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getTopProducts();
      sendSuccess(res, data, 'Top-selling products calculated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getCategoryAnalytics(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getCategoryAnalytics();
      sendSuccess(res, data, 'Category statistics calculated successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Background Jobs ───────────────────────────────────────────────────────

  public async triggerJobs(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const report = await jobsService.runAllJobs();
      sendSuccess(res, report, 'Background jobs executed successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = {
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      };

      const data = await adminService.getAuditLogs(query);
      sendSuccess(res, data, 'Audit logs retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateMerchantCommission(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const merchantId = req.params.merchantId as string;
      const { commissionRate } = updateCommissionSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;

      const data = await adminService.updateMerchantCommission(adminUserId, merchantId, commissionRate, ipAddress);
      sendSuccess(res, data, 'Merchant commission rate adjusted successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Master Overview ───────────────────────────────────────────────────────

  public async getOverview(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getMasterOverview();
      sendSuccess(res, data, 'Master platform overview retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Banner Image Upload ───────────────────────────────────────────────────

  public async uploadBannerImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file) {
        throw new BadRequestError('Banner image file is required (field name: image)');
      }
      const uploaded = await adminService.uploadBannerImage(req.file);
      sendSuccess(res, uploaded, 'Banner image uploaded successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  // ─── Rider Documents & Details ─────────────────────────────────────────────

  public async getRiderDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const riderId = req.params.riderId as string;
      const data = await adminService.getRiderDocuments(riderId);
      sendSuccess(res, data, 'Rider documents retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async uploadRiderDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const riderId = req.params.riderId as string;
      const docType = String(req.body.docType || '').toUpperCase() as
        | 'LICENSE'
        | 'RC'
        | 'INSURANCE'
        | 'AADHAAR'
        | 'PHOTO';
      const allowed = ['LICENSE', 'RC', 'INSURANCE', 'AADHAAR', 'PHOTO'];
      if (!allowed.includes(docType)) {
        throw new BadRequestError(`docType must be one of: ${allowed.join(', ')}`);
      }
      if (!req.file) {
        throw new BadRequestError('Document file is required (field name: document)');
      }
      const ipAddress = (req.ip || '127.0.0.1') as string;
      const data = await adminService.uploadRiderDocument(adminUserId, riderId, docType, req.file, ipAddress);
      sendSuccess(res, data, `${docType} document uploaded successfully`, 201);
    } catch (error) {
      next(error);
    }
  }

  public async deleteRiderDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const riderId = req.params.riderId as string;
      const docType = String(req.params.docType || '').toUpperCase() as
        | 'LICENSE'
        | 'RC'
        | 'INSURANCE'
        | 'AADHAAR'
        | 'PHOTO';
      const allowed = ['LICENSE', 'RC', 'INSURANCE', 'AADHAAR', 'PHOTO'];
      if (!allowed.includes(docType)) {
        throw new BadRequestError(`docType must be one of: ${allowed.join(', ')}`);
      }
      const ipAddress = (req.ip || '127.0.0.1') as string;
      const data = await adminService.deleteRiderDocument(adminUserId, riderId, docType, ipAddress);
      sendSuccess(res, data, `${docType} document removed successfully`);
    } catch (error) {
      next(error);
    }
  }

  public async updateRiderDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const riderId = req.params.riderId as string;
      const payload = updateRiderDetailsSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;
      const data = await adminService.updateRiderDetails(adminUserId, riderId, payload, ipAddress);
      sendSuccess(res, data, 'Rider details updated successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Notification Broadcast & History ──────────────────────────────────────

  public async sendNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const payload = sendNotificationSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;
      const data = await adminService.sendNotificationBroadcast(adminUserId, payload, ipAddress);
      sendSuccess(res, data, `Notification dispatched to ${data.recipientCount} recipient(s)`, 201);
    } catch (error) {
      next(error);
    }
  }

  public async getNotificationHistory(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getNotificationHistory();
      sendSuccess(res, data, 'Notification history retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  // ─── Orders, Catalog, Finance, Support Monitors ────────────────────────────

  public async getOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getOrders({
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        paymentMethod: typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod : undefined,
        paymentStatus: typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      });
      sendSuccess(res, data, 'Orders retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getOrderById(req.params.orderId as string);
      sendSuccess(res, data, 'Order details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getStores(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await adminService.getStores(search);
      sendSuccess(res, data, 'Stores retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getProducts({
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        storeId: typeof req.query.storeId === 'string' ? req.query.storeId : undefined,
        categoryId: typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined,
        activeFilter: typeof req.query.activeFilter === 'string' ? req.query.activeFilter : undefined,
      });
      sendSuccess(res, data, 'Products retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getCategories();
      sendSuccess(res, data, 'Categories retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getFinanceSummary(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getFinanceSummary();
      sendSuccess(res, data, 'Finance summary retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getSupportTickets(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const data = await adminService.getSupportTickets(status);
      sendSuccess(res, data, 'Support tickets retrieved successfully');
    } catch (error) {
      next(error);
    }
  }

  public async updateSupportTicket(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminUserId = req.user!.userId;
      const ticketId = req.params.ticketId as string;
      const payload = updateSupportTicketSchema.parse(req.body);
      const ipAddress = (req.ip || '127.0.0.1') as string;
      const data = await adminService.updateSupportTicket(adminUserId, ticketId, payload, ipAddress);
      sendSuccess(res, data, 'Support ticket updated successfully');
    } catch (error) {
      next(error);
    }
  }

  public async getReviews(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = await adminService.getRecentReviews();
      sendSuccess(res, data, 'Reviews retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
}

export const adminController = new AdminController();
export default adminController;
