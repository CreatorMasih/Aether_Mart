import { prisma } from '../../config/database.config';
import { UserStatus, UserRole, OrderStatus, DeliveryStatus, CouponType, LinkType } from '@prisma/client';

export class AdminRepository {
  private db = prisma;

  // ─── User Management ────────────────────────────────────────────────────────

  public async findUsers(params: {
    page: number;
    limit: number;
    search?: string;
    role?: UserRole;
  }): Promise<{ users: any[]; total: number }> {
    const { page, limit, search, role } = params;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (role) {
      where.role = role;
    }
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      this.db.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          isActive: true,
          isVerified: true,
          createdAt: true,
          customer: {
            select: {
              id: true,
              fullName: true,
              wallet: { select: { balance: true } },
              orders: { select: { id: true } },
            },
          },
          merchant: {
            select: {
              id: true,
              fullName: true,
              gstNumber: true,
              panNumber: true,
              fssaiNumber: true,
              isApproved: true,
              store: {
                select: {
                  id: true,
                  name: true,
                  address: true,
                  isOpen: true,
                  isPaused: true,
                  commissionRate: true,
                  rating: true,
                },
              },
            },
          },
          rider: {
            select: {
              id: true,
              fullName: true,
              vehicleType: true,
              vehiclePlateNumber: true,
              licenseNumber: true,
              rcNumber: true,
              isRcUploaded: true,
              isInsuranceUploaded: true,
              isLicenseUploaded: true,
              licenseDocUrl: true,
              rcDocUrl: true,
              insuranceDocUrl: true,
              aadhaarDocUrl: true,
              photoUrl: true,
              isOnline: true,
              isApproved: true,
              balance: true,
              rating: true,
            },
          },
        },
      }),
      this.db.user.count({ where }),
    ]);

    return { users, total };
  }

  public async findUserById(userId: string) {
    return this.db.user.findUnique({
      where: { id: userId },
    });
  }

  public async updateUserStatus(userId: string, status: UserStatus, isActive: boolean) {
    return this.db.user.update({
      where: { id: userId },
      data: { status, isActive },
    });
  }

  // ─── Merchant Management ──────────────────────────────────────────────────

  public async findPendingMerchants() {
    return this.db.merchant.findMany({
      where: { isApproved: false, deletedAt: null },
      include: {
        user: {
          select: { id: true, email: true, phone: true, status: true, createdAt: true },
        },
        store: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  public async findMerchantById(merchantId: string) {
    return this.db.merchant.findUnique({
      where: { id: merchantId },
      include: { store: true },
    });
  }

  public async updateMerchantApproval(merchantId: string, isApproved: boolean) {
    return this.db.merchant.update({
      where: { id: merchantId },
      data: { isApproved },
    });
  }

  // ─── Rider Management ─────────────────────────────────────────────────────

  public async findPendingRiders() {
    return this.db.rider.findMany({
      where: { isApproved: false },
      include: {
        user: {
          select: { id: true, email: true, phone: true, status: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  public async findRiderById(riderId: string) {
    return this.db.rider.findUnique({
      where: { id: riderId },
      include: {
        user: {
          select: { id: true, email: true, phone: true, status: true },
        },
      },
    });
  }

  public async updateRider(riderId: string, data: any) {
    return this.db.rider.update({
      where: { id: riderId },
      data,
      include: {
        user: {
          select: { id: true, email: true, phone: true, status: true },
        },
      },
    });
  }

  public async updateRiderApproval(riderId: string, isApproved: boolean) {
    return this.db.rider.update({
      where: { id: riderId },
      data: { isApproved },
    });
  }

  // ─── Product Moderation ───────────────────────────────────────────────────

  public async findProductById(productId: string) {
    return this.db.product.findUnique({
      where: { id: productId },
    });
  }

  public async updateProductStatus(productId: string, isActive: boolean) {
    return this.db.product.update({
      where: { id: productId },
      data: { isActive },
    });
  }

  // ─── Banner Management ─────────────────────────────────────────────────────

  public async findBanners() {
    return this.db.banner.findMany({
      orderBy: { displayOrder: 'asc' },
    });
  }

  public async findBannerById(bannerId: string) {
    return this.db.banner.findUnique({
      where: { id: bannerId },
    });
  }

  public async createBanner(data: {
    title: string;
    imageUrl: string;
    linkType: LinkType;
    linkTarget: string;
    isActive: boolean;
    displayOrder: number;
    startsAt?: Date | null;
    endsAt?: Date | null;
  }) {
    return this.db.banner.create({ data });
  }

  public async updateBanner(bannerId: string, data: any) {
    return this.db.banner.update({
      where: { id: bannerId },
      data,
    });
  }

  public async deleteBanner(bannerId: string) {
    return this.db.banner.delete({
      where: { id: bannerId },
    });
  }

  // ─── Coupon Management ─────────────────────────────────────────────────────

  public async findCoupons() {
    return this.db.coupon.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  public async findCouponById(couponId: string) {
    return this.db.coupon.findUnique({
      where: { id: couponId },
    });
  }

  public async createCoupon(data: {
    code: string;
    type: CouponType;
    value: number;
    minOrderValue: number;
    maxDiscount?: number | null;
    usageLimit: number;
    expiry: Date;
    isActive: boolean;
  }) {
    return this.db.coupon.create({ data });
  }

  public async updateCoupon(couponId: string, data: any) {
    return this.db.coupon.update({
      where: { id: couponId },
      data,
    });
  }

  public async deleteCoupon(couponId: string) {
    return this.db.coupon.update({
      where: { id: couponId },
      data: { isActive: false },
    });
  }

  // ─── Settings Management ───────────────────────────────────────────────────

  public async findSettings() {
    return this.db.appSetting.findMany({
      orderBy: { key: 'asc' },
    });
  }

  public async upsertSetting(key: string, value: string, description?: string) {
    return this.db.appSetting.upsert({
      where: { key },
      update: { value, ...(description ? { description } : {}) },
      create: { key, value, description },
    });
  }

  // ─── Audit Logging ────────────────────────────────────────────────────────

  public async logAction(params: {
    userId?: string;
    action: string;
    targetType: string;
    targetId?: string;
    beforeValue?: any;
    afterValue?: any;
    ipAddress?: string;
  }) {
    return this.db.auditLog.create({
      data: {
        userId: params.userId || null,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId || null,
        beforeValue: params.beforeValue ? JSON.stringify(params.beforeValue) : null,
        afterValue: params.afterValue ? JSON.stringify(params.afterValue) : null,
        ipAddress: params.ipAddress || null,
      },
    });
  }

  // ─── Analytics Helpers ─────────────────────────────────────────────────────

  public async calculateKPIs(): Promise<any> {
    const deliveredOrders = await this.db.order.findMany({
      where: { status: OrderStatus.DELIVERED },
      include: { store: true },
    });

    const gmv = deliveredOrders.reduce((sum: number, o: any) => sum + o.totalAmount, 0);
    const revenue = deliveredOrders.reduce((sum: number, o: any) => sum + (o.subtotal * (o.store?.commissionRate || 0.1)), 0);

    const activeUsersCount = await this.db.order.groupBy({
      by: ['customerId'],
      where: {
        createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
    });

    const activeOrders = await this.db.order.count({
      where: {
        status: {
          in: [
            OrderStatus.PLACED,
            OrderStatus.CONFIRMED,
            OrderStatus.PACKING,
            OrderStatus.READY_FOR_PICKUP,
            OrderStatus.OUT_FOR_DELIVERY,
          ],
        },
      },
    });

    const totalOrders = await this.db.order.count();

    return {
      gmv: parseFloat(gmv.toFixed(2)),
      revenue: parseFloat(revenue.toFixed(2)),
      activeUsers: activeUsersCount.length,
      activeOrders,
      totalOrders,
    };
  }

  public async calculateStorePerformance(): Promise<any[]> {
    const stores = await this.db.store.findMany({
      where: { deletedAt: null },
      include: {
        orders: {
          where: { status: OrderStatus.DELIVERED },
        },
        products: {
          where: { deletedAt: null },
        },
      },
    });

    return stores.map((store: any) => {
      const totalOrders = store.orders.length;
      const gmv = store.orders.reduce((sum: number, o: any) => sum + o.totalAmount, 0);
      const revenue = store.orders.reduce((sum: number, o: any) => sum + (o.subtotal * store.commissionRate), 0);

      return {
        storeId: store.id,
        name: store.name,
        totalOrders,
        gmv: parseFloat(gmv.toFixed(2)),
        revenue: parseFloat(revenue.toFixed(2)),
        productCount: store.products.length,
        rating: store.rating,
      };
    });
  }

  public async calculateRiderPerformance(): Promise<any[]> {
    const riders = await this.db.rider.findMany({
      include: {
        assignments: {
          include: {
            order: true,
          },
        },
      },
    });

    return riders.map((rider: any) => {
      const completed = rider.assignments.filter((a: any) => a.status === DeliveryStatus.DELIVERED);
      const total = rider.assignments.length;
      const totalEarnings = completed.reduce((sum: number, a: any) => sum + (a.order?.deliveryFee || 0), 0);

      return {
        riderId: rider.id,
        fullName: rider.fullName,
        vehicleType: rider.vehicleType,
        totalDeliveries: total,
        completedDeliveries: completed.length,
        earnings: parseFloat(totalEarnings.toFixed(2)),
        rating: rider.rating,
      };
    });
  }

  public async calculateOrderFunnel(): Promise<any> {
    const statuses = Object.values(OrderStatus);
    const funnel: any = {};

    for (const status of statuses) {
      funnel[status] = await this.db.order.count({ where: { status } });
    }

    return funnel;
  }

  public async calculateCancellationAnalytics(): Promise<any> {
    const totalOrders = await this.db.order.count();
    const cancelledOrders = await this.db.order.count({
      where: { status: OrderStatus.CANCELLED },
    });

    const cancellationRate = totalOrders > 0 ? (cancelledOrders / totalOrders) * 100 : 0;

    const refundedAmountObj = await this.db.payment.aggregate({
      where: {
        status: 'REFUNDED',
      },
      _sum: {
        amount: true,
      },
    });

    return {
      totalOrders,
      cancelledOrders,
      cancellationRate: parseFloat(cancellationRate.toFixed(2)),
      refundedAmount: refundedAmountObj._sum.amount || 0.0,
    };
  }

  public async calculateTopProducts(): Promise<any[]> {
    const topItems = await this.db.orderItem.groupBy({
      by: ['productId', 'productName', 'variantLabel'],
      where: {
        order: {
          status: OrderStatus.DELIVERED,
        },
      },
      _sum: {
        quantity: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: 10,
    });

    return topItems.map((item: any) => ({
      productId: item.productId,
      productName: item.productName,
      variantLabel: item.variantLabel,
      unitsSold: item._sum.quantity || 0,
    }));
  }

  public async calculateCategoryAnalytics(): Promise<any[]> {
    const categories = await this.db.category.findMany({
      include: {
        products: {
          where: { deletedAt: null },
          include: {
            orderItems: {
              where: {
                order: {
                  status: OrderStatus.DELIVERED,
                },
              },
            },
          },
        },
      },
    });

    return categories.map((cat: any) => {
      let unitsSold = 0;
      let gmv = 0;

      for (const prod of cat.products) {
        for (const item of prod.orderItems) {
          unitsSold += item.quantity;
          gmv += item.quantity * item.unitPrice;
        }
      }

      return {
        categoryId: cat.id,
        name: cat.name,
        productCount: cat.products.length,
        unitsSold,
        gmv: parseFloat(gmv.toFixed(2)),
      };
    });
  }

  public async findAuditLogs(params: {
    page: number;
    limit: number;
  }): Promise<{ logs: any[]; total: number }> {
    const { page, limit } = params;
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      this.db.auditLog.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              email: true,
              role: true,
            },
          },
        },
      }),
      this.db.auditLog.count(),
    ]);

    return { logs, total };
  }

  public async updateStoreCommission(merchantId: string, commissionRatePercentage: number) {
    const merchant = await this.db.merchant.findUnique({
      where: { id: merchantId },
      include: { store: true },
    });
    if (!merchant || !merchant.store) {
      throw new Error('Merchant or associated storefront not found.');
    }

    return this.db.store.update({
      where: { id: merchant.store.id },
      data: { commissionRate: commissionRatePercentage / 100 },
    });
  }

  // ─── Master Overview Snapshot ──────────────────────────────────────────────

  public async getMasterOverview(): Promise<any> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalCustomers,
      totalMerchants,
      pendingMerchants,
      totalRiders,
      onlineRiders,
      pendingRiders,
      totalStores,
      openStores,
      totalProducts,
      activeProducts,
      activeBanners,
      activeCoupons,
      openTickets,
      totalReviews,
      todayOrders,
      kpis,
      funnel,
      cancellations,
      lowStockCount,
      outOfStockCount,
      pendingPayoutsAgg,
    ] = await Promise.all([
      this.db.user.count({ where: { role: UserRole.CUSTOMER } }),
      this.db.merchant.count({ where: { deletedAt: null } }),
      this.db.merchant.count({ where: { isApproved: false, deletedAt: null } }),
      this.db.rider.count(),
      this.db.rider.count({ where: { isOnline: true } }),
      this.db.rider.count({ where: { isApproved: false } }),
      this.db.store.count({ where: { deletedAt: null } }),
      this.db.store.count({ where: { deletedAt: null, isOpen: true, isPaused: false, isHoliday: false } }),
      this.db.product.count({ where: { deletedAt: null } }),
      this.db.product.count({ where: { deletedAt: null, isActive: true } }),
      this.db.banner.count({ where: { isActive: true } }),
      this.db.coupon.count({ where: { isActive: true, expiry: { gt: new Date() } } }),
      this.db.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      this.db.review.count(),
      this.db.order.count({ where: { createdAt: { gte: startOfToday } } }),
      this.calculateKPIs(),
      this.calculateOrderFunnel(),
      this.calculateCancellationAnalytics(),
      this.db.inventory.count({ where: { stockQty: { gt: 0, lte: 5 } } }),
      this.db.inventory.count({ where: { stockQty: { lte: 0 } } }),
      this.db.payout.aggregate({ where: { status: 'PENDING' }, _sum: { amount: true } }),
    ]);

    return {
      users: {
        totalCustomers,
        totalMerchants,
        pendingMerchants,
        totalRiders,
        onlineRiders,
        pendingRiders,
        totalPendingApprovals: pendingMerchants + pendingRiders,
      },
      orders: {
        todayOrders,
        activeOrders: kpis.activeOrders,
        totalOrders: kpis.totalOrders,
        deliveredOrders: funnel.DELIVERED || 0,
        cancelledOrders: cancellations.cancelledOrders,
        cancellationRate: cancellations.cancellationRate,
        funnel,
      },
      finance: {
        gmv: kpis.gmv,
        revenue: kpis.revenue,
        refundedAmount: cancellations.refundedAmount,
        pendingPayouts: pendingPayoutsAgg._sum.amount || 0,
      },
      catalog: {
        totalStores,
        openStores,
        totalProducts,
        activeProducts,
        lowStockCount,
        outOfStockCount,
      },
      engagement: {
        activeBanners,
        activeCoupons,
        openTickets,
        totalReviews,
        activeUsers30d: kpis.activeUsers,
      },
    };
  }

  // ─── Orders Monitor ────────────────────────────────────────────────────────

  public async findOrders(params: {
    page: number;
    limit: number;
    status?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    search?: string;
  }) {
    const { page, limit, status, paymentMethod, paymentStatus, search } = params;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (status) where.status = status;
    if (paymentMethod) where.paymentMethod = paymentMethod;
    if (paymentStatus) where.paymentStatus = paymentStatus;
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { customer: { fullName: { contains: search, mode: 'insensitive' } } },
        { store: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [orders, total] = await Promise.all([
      this.db.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
              user: { select: { phone: true, email: true } },
            },
          },
          store: { select: { id: true, name: true, address: true } },
          deliveryAddress: { select: { city: true, streetAddress: true, postalCode: true } },
          items: { select: { id: true, productName: true, quantity: true, unitPrice: true } },
          deliveryAssignment: {
            include: {
              rider: { select: { id: true, fullName: true, vehicleType: true } },
            },
          },
        },
      }),
      this.db.order.count({ where }),
    ]);

    return { orders, total, page, limit };
  }

  public async findOrderById(orderId: string) {
    return this.db.order.findUnique({
      where: { id: orderId },
      include: {
        customer: {
          include: { user: { select: { id: true, phone: true, email: true } } },
        },
        store: true,
        deliveryAddress: true,
        items: true,
        payment: { include: { transactions: true } },
        deliveryAssignment: {
          include: {
            rider: { include: { user: { select: { phone: true, email: true } } } },
          },
        },
      },
    });
  }

  // ─── Stores, Products & Categories ─────────────────────────────────────────

  public async findAllStores(search?: string) {
    const where: any = { deletedAt: null };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
      ];
    }
    return this.db.store.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        merchant: {
          select: {
            id: true,
            fullName: true,
            isApproved: true,
            gstNumber: true,
            fssaiNumber: true,
            user: { select: { id: true, phone: true, email: true, status: true } },
          },
        },
        _count: {
          select: { products: true, orders: true },
        },
      },
    });
  }

  public async findAllProducts(params: {
    page: number;
    limit: number;
    search?: string;
    storeId?: string;
    categoryId?: string;
    activeFilter?: string;
  }) {
    const { page, limit, search, storeId, categoryId, activeFilter } = params;
    const skip = (page - 1) * limit;
    const where: any = { deletedAt: null };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (storeId) where.storeId = storeId;
    if (categoryId) where.categoryId = categoryId;
    if (activeFilter === 'ACTIVE') where.isActive = true;
    if (activeFilter === 'INACTIVE') where.isActive = false;

    const [products, total] = await Promise.all([
      this.db.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          store: { select: { id: true, name: true } },
          category: { select: { id: true, name: true } },
          images: { take: 1, orderBy: { isPrimary: 'desc' } },
          variants: { select: { id: true, name: true, price: true, stock: true } },
          inventories: { select: { stockQty: true, lowStockThreshold: true } },
        },
      }),
      this.db.product.count({ where }),
    ]);

    return { products, total, page, limit };
  }

  public async findAllCategories() {
    return this.db.category.findMany({
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  // ─── Finance & Payouts ─────────────────────────────────────────────────────

  public async getFinanceSummary() {
    const [payments, payouts, ridersWithBalance, kpis] = await Promise.all([
      this.db.payment.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          order: {
            select: {
              orderNumber: true,
              paymentMethod: true,
              totalAmount: true,
              status: true,
              store: { select: { name: true } },
              customer: { select: { fullName: true } },
            },
          },
        },
      }),
      this.db.payout.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          merchant: { select: { fullName: true, store: { select: { name: true } } } },
          rider: { select: { fullName: true } },
        },
      }),
      this.db.rider.findMany({
        where: { balance: { gt: 0 } },
        select: { id: true, fullName: true, balance: true, bankName: true, bankAccount: true },
        orderBy: { balance: 'desc' },
      }),
      this.calculateKPIs(),
    ]);

    const codAgg = await this.db.order.aggregate({
      where: { paymentMethod: 'COD', status: OrderStatus.DELIVERED },
      _sum: { totalAmount: true },
      _count: true,
    });

    const onlineAgg = await this.db.order.aggregate({
      where: { paymentMethod: { not: 'COD' }, status: OrderStatus.DELIVERED },
      _sum: { totalAmount: true },
      _count: true,
    });

    const refundedAgg = await this.db.payment.aggregate({
      where: { status: 'REFUNDED' },
      _sum: { amount: true },
      _count: true,
    });

    return {
      kpis,
      breakdown: {
        codTotal: codAgg._sum.totalAmount || 0,
        codCount: codAgg._count,
        onlineTotal: onlineAgg._sum.totalAmount || 0,
        onlineCount: onlineAgg._count,
        refundedTotal: refundedAgg._sum.amount || 0,
        refundedCount: refundedAgg._count,
      },
      recentPayments: payments,
      recentPayouts: payouts,
      riderPendingBalances: ridersWithBalance,
    };
  }

  // ─── Support Tickets & Reviews ─────────────────────────────────────────────

  public async findSupportTickets(status?: string) {
    const where: any = {};
    if (status) where.status = status;
    return this.db.supportTicket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, email: true, phone: true, role: true } },
      },
    });
  }

  public async updateSupportTicket(ticketId: string, data: any) {
    return this.db.supportTicket.update({
      where: { id: ticketId },
      data,
      include: {
        user: { select: { id: true, email: true, phone: true, role: true } },
      },
    });
  }

  public async findRecentReviews() {
    return this.db.review.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        customer: { select: { fullName: true } },
        product: { select: { name: true, store: { select: { name: true } } } },
      },
    });
  }

  // ─── Notification Broadcast Helpers ────────────────────────────────────────

  public async findNotificationRecipients(target: 'ALL' | 'CUSTOMER' | 'SHOPKEEPER' | 'RIDER' | 'USER', userId?: string) {
    if (target === 'USER' && userId) {
      return this.db.user.findMany({
        where: { id: userId, isActive: true },
        select: { id: true, fcmToken: true, role: true },
      });
    }

    const where: any = { isActive: true };
    if (target === 'CUSTOMER') where.role = UserRole.CUSTOMER;
    else if (target === 'SHOPKEEPER') where.role = UserRole.SHOPKEEPER;
    else if (target === 'RIDER') where.role = UserRole.RIDER;
    else where.role = { in: [UserRole.CUSTOMER, UserRole.SHOPKEEPER, UserRole.RIDER] };

    return this.db.user.findMany({
      where,
      select: { id: true, fcmToken: true, role: true },
    });
  }

  public async findNotificationHistory(limit = 30) {
    return this.db.auditLog.findMany({
      where: { action: 'NOTIFICATION_BROADCAST' },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: { select: { email: true, role: true } },
      },
    });
  }
}

export const adminRepository = new AdminRepository();
export default adminRepository;
