import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  TrendingUp,
  ShoppingBag,
  DollarSign,
  ShieldCheck,
  Activity,
  AlertTriangle,
  Sliders,
  Play,
  Users,
  Store,
  Truck,
  Bell,
  Image as ImageIcon,
  CheckCircle2,
  Package,
  Headphones,
  Tag,
  ArrowRight,
} from 'lucide-react';
import { queryKeys } from '../../../core/network/queryKeys';
import { adminService } from '../services/admin-service';
import { formatCurrency } from '../../../utils/formatters';
import { useToast } from '../../../hooks/useToast';

export const AdminDashboard: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Master Overview + Analytics Queries
  const { data: overview, isLoading: isOverviewLoading } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminService.getOverview(),
    refetchInterval: 30000,
  });

  const { data: settingsList, isLoading: isSettingsLoading } = useQuery({
    queryKey: queryKeys.adminSettings(),
    queryFn: () => adminService.getSettings(),
  });

  const { data: auditLogsRes } = useQuery({
    queryKey: queryKeys.adminAuditLogs(1),
    queryFn: () => adminService.getAuditLogs({ page: 1, limit: 12 }),
  });

  const { data: categoryData } = useQuery({
    queryKey: queryKeys.adminCategoryAnalytics(),
    queryFn: () => adminService.getCategoryAnalytics(),
  });

  const { data: topStores } = useQuery({
    queryKey: ['admin', 'analytics', 'stores'],
    queryFn: () => adminService.getStorePerformance(),
  });

  const { data: topProducts } = useQuery({
    queryKey: ['admin', 'analytics', 'products'],
    queryFn: () => adminService.getTopProducts(),
  });

  // Local state for configuration inputs
  const [platformFee, setPlatformFee] = useState(5);
  const [kmCharge, setKmCharge] = useState(15);
  const [commRate, setCommRate] = useState(10);
  const [maintMode, setMaintMode] = useState(false);

  useEffect(() => {
    if (settingsList) {
      const getVal = (key: string, def: number | boolean) => {
        const item = settingsList.find((s) => s.key === key);
        if (!item) return def;
        if (typeof def === 'boolean') return item.value === 'true';
        return parseFloat(item.value) || def;
      };
      setPlatformFee(getVal('generalPlatformFee', 5) as number);
      setKmCharge(getVal('deliveryChargePerKm', 15) as number);
      setCommRate(getVal('commissionPercentage', 10) as number);
      setMaintMode(getVal('maintenanceMode', false) as boolean);
    }
  }, [settingsList]);

  const updateSettingsMutation = useMutation({
    mutationFn: (settings: Array<{ key: string; value: string }>) => adminService.bulkUpdateSettings(settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminSettings() });
      queryClient.invalidateQueries({ queryKey: queryKeys.adminAuditLogs(1) });
      showToast({ type: 'success', title: 'Settings Saved', description: 'Platform configurations updated.' });
    },
  });

  const triggerJobsMutation = useMutation({
    mutationFn: () => adminService.triggerJobs(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.adminAuditLogs(1) });
      showToast({ type: 'success', title: 'Cleanup Executed', description: 'Background maintenance jobs completed.' });
    },
  });

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettingsMutation.mutate([
      { key: 'generalPlatformFee', value: String(platformFee) },
      { key: 'deliveryChargePerKm', value: String(kmCharge) },
      { key: 'commissionPercentage', value: String(commRate) },
      { key: 'maintenanceMode', value: String(maintMode) },
    ]);
  };

  const geoRouting = settingsList ? settingsList.find((s) => s.key === 'geoRoutingEnabled')?.value === 'true' : true;
  const dynamicPricing = settingsList ? settingsList.find((s) => s.key === 'dynamicPricingEnabled')?.value === 'true' : false;

  const handleToggleFeature = (key: string, currentVal: boolean) => {
    updateSettingsMutation.mutate([{ key, value: String(!currentVal) }]);
  };

  if (isOverviewLoading || isSettingsLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center p-6">
        <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
      </div>
    );
  }

  const users = overview?.users || {};
  const orders = overview?.orders || {};
  const finance = overview?.finance || {};
  const catalog = overview?.catalog || {};
  const engagement = overview?.engagement || {};

  return (
    <div className="space-y-6 pb-12 text-xs font-semibold text-text-secondary select-none">
      {/* 1. Quick Action Command Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => navigate('/a/approvals')}
          className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary hover:border-brand-emerald transition-all flex items-center justify-between cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <span className="block font-extrabold text-text-primary">Pending Approvals</span>
              <span className="text-[10px] text-text-secondary">
                {users.pendingMerchants || 0} Stores • {users.pendingRiders || 0} Riders
              </span>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-text-secondary" />
        </button>

        <button
          onClick={() => navigate('/a/notifications')}
          className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary hover:border-brand-emerald transition-all flex items-center justify-between cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-brand-emerald/10 text-brand-emerald">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <span className="block font-extrabold text-text-primary">Send Notification</span>
              <span className="text-[10px] text-text-secondary">Customer / Rider / Store</span>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-text-secondary" />
        </button>

        <button
          onClick={() => navigate('/a/banners')}
          className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary hover:border-brand-emerald transition-all flex items-center justify-between cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-brand-violet/10 text-brand-violet">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div>
              <span className="block font-extrabold text-text-primary">Home Banners</span>
              <span className="text-[10px] text-text-secondary">{engagement.activeBanners || 0} active slides</span>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-text-secondary" />
        </button>

        <button
          onClick={() => navigate('/a/orders')}
          className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary hover:border-brand-emerald transition-all flex items-center justify-between cursor-pointer text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-sky-500/10 text-sky-600">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <span className="block font-extrabold text-text-primary">Live Orders</span>
              <span className="text-[10px] text-text-secondary">{orders.activeOrders || 0} in progress now</span>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-text-secondary" />
        </button>
      </div>

      {/* 2. Primary 360° KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary flex flex-col justify-between h-28 shadow-subtle">
          <span className="text-[9px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
            <DollarSign className="h-4 w-4 text-brand-emerald" />
            Gross GMV Revenue
          </span>
          <div>
            <span className="text-xl font-extrabold text-text-primary font-heading">
              {formatCurrency(finance.gmv || 0)}
            </span>
            <p className="text-[9px] text-brand-emerald font-bold mt-0.5 uppercase tracking-wider flex items-center gap-0.5">
              <TrendingUp className="h-3 w-3" />
              Commission: {formatCurrency(finance.revenue || 0)}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary flex flex-col justify-between h-28 shadow-subtle">
          <span className="text-[9px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
            <ShoppingBag className="h-4 w-4 text-brand-violet" />
            Orders Overview
          </span>
          <div>
            <span className="text-xl font-extrabold text-text-primary font-heading">
              {orders.totalOrders || 0}
            </span>
            <p className="text-[9px] text-text-secondary font-bold mt-0.5 uppercase tracking-wider">
              Today: {orders.todayOrders || 0} • Active: {orders.activeOrders || 0} • Delivered: {orders.deliveredOrders || 0}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary flex flex-col justify-between h-28 shadow-subtle">
          <span className="text-[9px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
            <Users className="h-4 w-4 text-sky-600" />
            Platform Users
          </span>
          <div>
            <span className="text-xl font-extrabold text-text-primary font-heading">
              {(users.totalCustomers || 0) + (users.totalMerchants || 0) + (users.totalRiders || 0)}
            </span>
            <p className="text-[9px] text-text-secondary font-bold mt-0.5 uppercase tracking-wider">
              {users.totalCustomers || 0} Cust • {users.totalMerchants || 0} Stores • {users.totalRiders || 0} Riders
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary flex flex-col justify-between h-28 shadow-subtle">
          <span className="text-[9px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-status-error" />
            Cancellation & Refunds
          </span>
          <div>
            <span className="text-xl font-extrabold text-status-error font-heading">
              {(orders.cancellationRate || 0).toFixed(1)}%
            </span>
            <p className="text-[9px] text-text-secondary font-bold mt-0.5 uppercase tracking-wider">
              {orders.cancelledOrders || 0} cancelled • {formatCurrency(finance.refundedAmount || 0)} refunded
            </p>
          </div>
        </div>
      </div>

      {/* 3. Live Operations & Inventory Health Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary">
          <span className="text-[9px] uppercase text-text-secondary flex items-center gap-1">
            <Store className="h-3.5 w-3.5 text-brand-emerald" /> Open Stores
          </span>
          <p className="text-base font-extrabold text-text-primary mt-1">
            {catalog.openStores || 0} <span className="text-xs font-semibold text-text-secondary">/ {catalog.totalStores || 0}</span>
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary">
          <span className="text-[9px] uppercase text-text-secondary flex items-center gap-1">
            <Truck className="h-3.5 w-3.5 text-brand-emerald" /> Riders Online
          </span>
          <p className="text-base font-extrabold text-text-primary mt-1">
            {users.onlineRiders || 0} <span className="text-xs font-semibold text-text-secondary">/ {users.totalRiders || 0}</span>
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary">
          <span className="text-[9px] uppercase text-text-secondary flex items-center gap-1">
            <Package className="h-3.5 w-3.5 text-amber-600" /> Stock Alerts
          </span>
          <p className="text-base font-extrabold text-text-primary mt-1">
            {catalog.outOfStockCount || 0} OOS <span className="text-xs font-semibold text-amber-600">• {catalog.lowStockCount || 0} Low</span>
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary">
          <span className="text-[9px] uppercase text-text-secondary flex items-center gap-1">
            <Tag className="h-3.5 w-3.5 text-brand-violet" /> Active Coupons
          </span>
          <p className="text-base font-extrabold text-text-primary mt-1">{engagement.activeCoupons || 0}</p>
        </div>

        <div className="p-3.5 rounded-xl border border-border-primary bg-bg-secondary">
          <span className="text-[9px] uppercase text-text-secondary flex items-center gap-1">
            <Headphones className="h-3.5 w-3.5 text-status-error" /> Open Tickets
          </span>
          <p className="text-base font-extrabold text-text-primary mt-1">
            {engagement.openTickets || 0} <span className="text-xs font-semibold text-text-secondary">• {engagement.totalReviews || 0} Reviews</span>
          </p>
        </div>
      </div>

      {/* 4. Order Status Funnel + Top Stores / Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Category Sales Chart */}
        <div className="lg:col-span-2 p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-4">
          <h3 className="text-xs font-bold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2">
            Category Sales Performance
          </h3>
          <div className="relative h-48 w-full flex items-end justify-between px-4 pt-6 border-b border-border-primary overflow-x-auto gap-2">
            {categoryData && categoryData.length > 0 ? (
              categoryData.slice(0, 10).map((cat: any, idx: number) => {
                const maxGmv = Math.max(...categoryData.map((c: any) => c.gmv || 1));
                const heightPercentage = ((cat.gmv || 0) / maxGmv) * 80;
                return (
                  <div key={idx} className="flex flex-col items-center flex-1 min-w-[48px] space-y-2">
                    <div
                      className="relative w-8 rounded-t bg-brand-emerald/15 hover:bg-brand-emerald/25 transition-all flex items-end justify-center"
                      style={{ height: `${Math.max(12, heightPercentage)}%` }}
                    >
                      <span className="absolute -top-6 text-[9px] font-extrabold text-brand-emerald whitespace-nowrap">
                        {formatCurrency(cat.gmv)}
                      </span>
                      <div className="w-full h-2 rounded-t bg-brand-emerald" />
                    </div>
                    <span className="text-[8px] text-text-secondary font-bold uppercase tracking-wider truncate max-w-[65px]">
                      {cat.name}
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="w-full text-center py-12 text-text-secondary">No category analytics recorded.</div>
            )}
          </div>
        </div>

        {/* Top Stores & Top Products */}
        <div className="p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-4">
          <h3 className="text-xs font-bold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2 flex items-center gap-1.5">
            <Activity className="h-4 w-4 text-brand-emerald" />
            Top Stores & Products
          </h3>

          <div className="space-y-3 max-h-52 overflow-y-auto pr-1">
            {(topStores || []).slice(0, 4).map((st: any) => (
              <div key={st.storeId} className="p-2.5 rounded-xl bg-bg-tertiary/50 border border-border-primary/60 flex justify-between items-center">
                <div>
                  <span className="font-extrabold text-text-primary block">{st.name}</span>
                  <span className="text-[10px] text-text-secondary">{st.totalOrders} orders • {st.productCount} products</span>
                </div>
                <span className="font-extrabold text-brand-emerald">{formatCurrency(st.gmv)}</span>
              </div>
            ))}
            {topProducts && topProducts.length > 0 && (
              <div className="pt-2 border-t border-border-primary/60 space-y-1.5">
                <span className="text-[9px] uppercase font-extrabold text-text-secondary">Best-Selling Items</span>
                {topProducts.slice(0, 3).map((p: any, i: number) => (
                  <div key={i} className="flex justify-between text-[11px]">
                    <span className="text-text-primary font-bold truncate max-w-[180px]">{p.productName}</span>
                    <span className="text-brand-emerald font-extrabold">{p.unitsSold} sold</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Global Platform Settings & Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-4 shadow-subtle">
          <h3 className="text-xs font-bold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Sliders className="h-4 w-4 text-text-secondary" />
              Platform Configurations
            </span>
            <button
              onClick={() => {
                if (confirm('Trigger all background platform cleanup and maintenance tasks?')) {
                  triggerJobsMutation.mutate();
                }
              }}
              className="py-1 px-3 bg-brand-violet hover:bg-brand-violet/90 text-white rounded-lg text-[9px] font-bold cursor-pointer transition-all flex items-center gap-1"
            >
              <Play className="h-3 w-3" />
              Run Cleanup Jobs
            </button>
          </h3>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-text-secondary uppercase block">Platform Fee (₹)</label>
                <input
                  type="number"
                  value={platformFee}
                  onChange={(e) => setPlatformFee(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-text-secondary uppercase block">Km Charge (₹)</label>
                <input
                  type="number"
                  value={kmCharge}
                  onChange={(e) => setKmCharge(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-bold text-text-secondary uppercase block">Commission (%)</label>
                <input
                  type="number"
                  value={commRate}
                  onChange={(e) => setCommRate(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-text-primary block">Dynamic Geo Routing</span>
                  <span className="text-[9px] text-text-secondary">Optimizes rider dispatches by radius</span>
                </div>
                <input
                  type="checkbox"
                  checked={geoRouting}
                  onChange={() => handleToggleFeature('geoRoutingEnabled', geoRouting)}
                  className="h-4 w-4 accent-brand-emerald cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-text-primary block">Peak Surge Engine</span>
                  <span className="text-[9px] text-text-secondary">Dynamic pricing during peak hours</span>
                </div>
                <input
                  type="checkbox"
                  checked={dynamicPricing}
                  onChange={() => handleToggleFeature('dynamicPricingEnabled', dynamicPricing)}
                  className="h-4 w-4 accent-brand-emerald cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border-primary/60">
                <div>
                  <span className="font-bold text-text-primary block">Maintenance Mode</span>
                  <span className="text-[9px] text-text-secondary">Pauses all checkout operations globally</span>
                </div>
                <input
                  type="checkbox"
                  checked={maintMode}
                  onChange={(e) => setMaintMode(e.target.checked)}
                  className="h-4 w-4 accent-status-error cursor-pointer"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={updateSettingsMutation.isPending}
              className="py-2.5 px-6 bg-brand-emerald hover:bg-brand-emerald-hover text-white rounded-xl font-bold cursor-pointer transition-all disabled:opacity-50"
            >
              Save Configuration
            </button>
          </form>
        </div>

        {/* Audit Logs */}
        <div className="p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-4 shadow-subtle">
          <h3 className="text-xs font-bold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-brand-emerald" />
            Audit Ledger Logs
          </h3>
          <div className="divide-y divide-border-primary border border-border-primary rounded-xl overflow-hidden bg-bg-tertiary/40 max-h-72 overflow-y-auto">
            {auditLogsRes?.logs?.length ? (
              auditLogsRes.logs.map((log: any) => (
                <div key={log.id} className="p-3 flex justify-between items-center text-xs gap-2">
                  <div>
                    <span className="font-bold text-text-primary block">{log.action}</span>
                    <span className="text-[9px] text-text-secondary block mt-0.5">
                      {log.targetType} • {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[9px] font-extrabold text-brand-emerald bg-brand-emerald/10 px-2 py-0.5 rounded whitespace-nowrap">
                    {log.user?.email || 'System'}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-text-secondary">No audit logs recorded yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
