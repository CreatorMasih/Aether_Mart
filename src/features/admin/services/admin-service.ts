import { apiClient } from '../../../core/network/api-client';

export interface AppSetting {
  id: string;
  key: string;
  value: string;
  description?: string;
  isPublic: boolean;
}

export interface AuditLogEntry {
  id: string;
  userId?: string;
  action: string;
  targetType: string;
  targetId?: string;
  beforeValue?: string;
  afterValue?: string;
  ipAddress?: string;
  createdAt: string;
  user?: {
    email: string;
    role: string;
  };
}

export class AdminService {
  // ─── User Management ────────────────────────────────────────────────────────
  async getUsers(params: { page?: number; limit?: number; search?: string; role?: string }) {
    const res = await apiClient.get('/admin/users', { params });
    return res.data.data as { users: any[]; total: number };
  }

  async updateUserStatus(userId: string, status: 'ACTIVE' | 'BLOCKED' | 'SUSPENDED') {
    const res = await apiClient.put(`/admin/users/${userId}/status`, { status });
    return res.data.data;
  }

  // ─── Merchant Approvals ───────────────────────────────────────────────────
  async getPendingMerchants() {
    const res = await apiClient.get('/admin/merchants/pending');
    return res.data.data as any[];
  }

  async approveMerchant(merchantId: string, approve: boolean, rejectionReason?: string) {
    const res = await apiClient.put(`/admin/merchants/${merchantId}/approve`, { approve, rejectionReason });
    return res.data.data;
  }

  async updateMerchantCommission(merchantId: string, commissionRate: number) {
    const res = await apiClient.put(`/admin/merchants/${merchantId}/commission`, { commissionRate });
    return res.data.data;
  }

  // ─── Rider Approvals ──────────────────────────────────────────────────────
  async getPendingRiders() {
    const res = await apiClient.get('/admin/riders/pending');
    return res.data.data as any[];
  }

  async approveRider(riderId: string, approve: boolean, rejectionReason?: string) {
    const res = await apiClient.put(`/admin/riders/${riderId}/approve`, { approve, rejectionReason });
    return res.data.data;
  }

  // ─── Product Moderation ───────────────────────────────────────────────────
  async moderateProduct(productId: string, isActive: boolean) {
    const res = await apiClient.put(`/admin/products/${productId}/moderate`, { isActive });
    return res.data.data;
  }

  // ─── Banner Management ─────────────────────────────────────────────────────
  async getBanners() {
    const res = await apiClient.get('/admin/banners');
    return res.data.data as any[];
  }

  async createBanner(data: any) {
    const res = await apiClient.post('/admin/banners', data);
    return res.data.data;
  }

  async updateBanner(bannerId: string, data: any) {
    const res = await apiClient.put(`/admin/banners/${bannerId}`, data);
    return res.data.data;
  }

  async deleteBanner(bannerId: string) {
    const res = await apiClient.delete(`/admin/banners/${bannerId}`);
    return res.data.data;
  }

  // ─── Coupon Management ─────────────────────────────────────────────────────
  async getCoupons() {
    const res = await apiClient.get('/admin/coupons');
    return res.data.data as any[];
  }

  async createCoupon(data: any) {
    const res = await apiClient.post('/admin/coupons', data);
    return res.data.data;
  }

  async updateCoupon(couponId: string, data: any) {
    const res = await apiClient.put(`/admin/coupons/${couponId}`, data);
    return res.data.data;
  }

  async deleteCoupon(couponId: string) {
    const res = await apiClient.delete(`/admin/coupons/${couponId}`);
    return res.data.data;
  }

  // ─── Settings Management ───────────────────────────────────────────────────
  async getSettings() {
    const res = await apiClient.get('/admin/settings');
    return res.data.data as AppSetting[];
  }

  async bulkUpdateSettings(settings: Array<{ key: string; value: string; description?: string }>) {
    const res = await apiClient.put('/admin/settings', { settings });
    return res.data.data as AppSetting[];
  }

  // ─── Analytics ─────────────────────────────────────────────────────────────
  async getKPIs() {
    const res = await apiClient.get('/admin/analytics/kpis');
    return res.data.data as {
      gmv: number;
      revenue: number;
      activeUsers: number;
      activeOrders: number;
    };
  }

  async getStorePerformance() {
    const res = await apiClient.get('/admin/analytics/stores');
    return res.data.data as any[];
  }

  async getRiderPerformance() {
    const res = await apiClient.get('/admin/analytics/riders');
    return res.data.data as any[];
  }

  async getOrderFunnel() {
    const res = await apiClient.get('/admin/analytics/funnel');
    return res.data.data;
  }

  async getCancellationAnalytics() {
    const res = await apiClient.get('/admin/analytics/cancellations');
    return res.data.data as {
      totalOrders: number;
      cancelledOrders: number;
      cancellationRate: number;
      refundedAmount: number;
    };
  }

  async getTopProducts() {
    const res = await apiClient.get('/admin/analytics/products');
    return res.data.data as any[];
  }

  async getCategoryAnalytics() {
    const res = await apiClient.get('/admin/analytics/categories');
    return res.data.data as any[];
  }

  // ─── Audit Trail Logs ──────────────────────────────────────────────────────
  async getAuditLogs(params: { page?: number; limit?: number }) {
    const res = await apiClient.get('/admin/audit-logs', { params });
    return res.data.data as { logs: AuditLogEntry[]; total: number };
  }

  // ─── Platform Background Jobs ──────────────────────────────────────────────
  async triggerJobs() {
    const res = await apiClient.post('/admin/jobs/trigger');
    return res.data.data;
  }

  // ─── Master Overview ───────────────────────────────────────────────────────
  async getOverview() {
    const res = await apiClient.get('/admin/overview');
    return res.data.data as any;
  }

  // ─── Banner Image Upload ───────────────────────────────────────────────────
  async uploadBannerImage(file: File) {
    const formData = new FormData();
    formData.append('image', file);
    const res = await apiClient.post('/admin/upload/banner', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data as { url: string; publicId: string };
  }

  // ─── Rider Documents & Details ─────────────────────────────────────────────
  async getRiderDocuments(riderId: string) {
    const res = await apiClient.get(`/admin/riders/${riderId}/documents`);
    return res.data.data as any;
  }

  async uploadRiderDocument(
    riderId: string,
    docType: 'LICENSE' | 'RC' | 'INSURANCE' | 'AADHAAR' | 'PHOTO',
    file: File
  ) {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('docType', docType);
    const res = await apiClient.post(`/admin/riders/${riderId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data as { rider: any; uploaded: { url: string; publicId: string } };
  }

  async deleteRiderDocument(
    riderId: string,
    docType: 'LICENSE' | 'RC' | 'INSURANCE' | 'AADHAAR' | 'PHOTO'
  ) {
    const res = await apiClient.delete(`/admin/riders/${riderId}/documents/${docType}`);
    return res.data.data as any;
  }

  async updateRiderDetails(riderId: string, data: any) {
    const res = await apiClient.put(`/admin/riders/${riderId}/details`, data);
    return res.data.data as any;
  }

  // ─── Notifications Broadcast & History ─────────────────────────────────────
  async sendNotification(payload: {
    target: 'ALL' | 'CUSTOMER' | 'SHOPKEEPER' | 'RIDER' | 'USER';
    userId?: string;
    title: string;
    body: string;
    type?: 'PROMO' | 'ALERT' | 'UPDATE' | 'SYSTEM';
    link?: string;
  }) {
    const res = await apiClient.post('/admin/notifications/send', payload);
    return res.data.data as { recipientCount: number; pushSentCount: number; target: string; title: string };
  }

  async getNotificationHistory() {
    const res = await apiClient.get('/admin/notifications/history');
    return res.data.data as any[];
  }

  // ─── Orders, Catalog, Finance, Support Monitors ────────────────────────────
  async getOrders(params: {
    page?: number;
    limit?: number;
    status?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    search?: string;
  }) {
    const res = await apiClient.get('/admin/orders', { params });
    return res.data.data as { orders: any[]; total: number; page: number; limit: number };
  }

  async getOrderById(orderId: string) {
    const res = await apiClient.get(`/admin/orders/${orderId}`);
    return res.data.data as any;
  }

  async getStores(search?: string) {
    const res = await apiClient.get('/admin/stores', { params: { search: search || undefined } });
    return res.data.data as any[];
  }

  async getProducts(params: {
    page?: number;
    limit?: number;
    search?: string;
    storeId?: string;
    categoryId?: string;
    activeFilter?: string;
  }) {
    const res = await apiClient.get('/admin/products', { params });
    return res.data.data as { products: any[]; total: number; page: number; limit: number };
  }

  async getCategories() {
    const res = await apiClient.get('/admin/categories');
    return res.data.data as any[];
  }

  async getFinanceSummary() {
    const res = await apiClient.get('/admin/finance/summary');
    return res.data.data as any;
  }

  async getSupportTickets(status?: string) {
    const res = await apiClient.get('/admin/support/tickets', { params: { status: status || undefined } });
    return res.data.data as any[];
  }

  async updateSupportTicket(ticketId: string, data: { status?: string; priority?: string }) {
    const res = await apiClient.put(`/admin/support/tickets/${ticketId}`, data);
    return res.data.data as any;
  }

  async getReviews() {
    const res = await apiClient.get('/admin/reviews');
    return res.data.data as any[];
  }
}

export const adminService = new AdminService();
export default adminService;
