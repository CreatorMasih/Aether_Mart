import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  XCircle,
  Store,
  Truck,
  Package,
  FileText,
  Search,
  Eye,
  EyeOff,
} from 'lucide-react';
import { adminService } from '../services/admin-service';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';
import { formatCurrency } from '../../../utils/formatters';
import { RiderDocumentsModal } from './RiderDocumentsModal';

type ApprovalTab = 'MERCHANTS' | 'RIDERS' | 'PRODUCTS';

export const AdminApprovals: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [tab, setTab] = useState<ApprovalTab>('MERCHANTS');
  const [selectedRiderId, setSelectedRiderId] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [productFilter, setProductFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const { data: pendingMerchants = [], isLoading: loadingMerchants } = useQuery({
    queryKey: ['admin', 'pending-merchants'],
    queryFn: () => adminService.getPendingMerchants(),
  });

  const { data: pendingRiders = [], isLoading: loadingRiders } = useQuery({
    queryKey: ['admin', 'pending-riders'],
    queryFn: () => adminService.getPendingRiders(),
  });

  const { data: productsRes, isLoading: loadingProducts } = useQuery({
    queryKey: ['admin', 'products-moderation', productSearch, productFilter],
    queryFn: () =>
      adminService.getProducts({
        search: productSearch || undefined,
        activeFilter: productFilter === 'ALL' ? undefined : productFilter,
        limit: 50,
      }),
    enabled: tab === 'PRODUCTS',
  });

  const approveMerchantMutation = useMutation({
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason?: string }) =>
      adminService.approveMerchant(id, approve, reason),
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'pending-merchants'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      showToast({
        type: 'success',
        title: vars.approve ? 'Store Approved' : 'Store Rejected',
        description: 'Notification sent to the shopkeeper.',
      });
    },
  });

  const approveRiderMutation = useMutation({
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason?: string }) =>
      adminService.approveRider(id, approve, reason),
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'pending-riders'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      showToast({
        type: 'success',
        title: vars.approve ? 'Rider Approved' : 'Rider Rejected',
        description: 'Notification sent to the rider.',
      });
    },
  });

  const moderateProductMutation = useMutation({
    mutationFn: ({ productId, isActive }: { productId: string; isActive: boolean }) =>
      adminService.moderateProduct(productId, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products-moderation'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      showToast({ type: 'success', title: 'Product Updated', description: 'Product visibility updated.' });
    },
  });

  const handleRejectMerchant = (id: string) => {
    const reason = prompt('Enter rejection reason for this shopkeeper (optional):') ?? undefined;
    approveMerchantMutation.mutate({ id, approve: false, reason });
  };

  const handleRejectRider = (id: string) => {
    const reason = prompt('Enter rejection reason for this rider (optional):') ?? undefined;
    approveRiderMutation.mutate({ id, approve: false, reason });
  };

  return (
    <div className="space-y-6 pb-12 text-xs">
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border-primary/60 pb-4">
        <div>
          <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-brand-emerald" />
            Approvals & Moderation Center
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Approve or reject pending shopkeepers, verify/upload rider KYC documents, and moderate product listings.
          </p>
        </div>

        <div className="flex border border-border-primary p-1 bg-bg-secondary rounded-xl gap-1">
          {[
            { id: 'MERCHANTS', label: 'Shopkeepers', icon: Store, count: pendingMerchants.length },
            { id: 'RIDERS', label: 'Riders KYC', icon: Truck, count: pendingRiders.length },
            { id: 'PRODUCTS', label: 'Products', icon: Package, count: 0 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as ApprovalTab)}
                className={cn(
                  'px-3.5 py-2 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-all',
                  tab === item.id
                    ? 'bg-brand-emerald text-white'
                    : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-status-error text-white">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pending Merchants */}
      {tab === 'MERCHANTS' && (
        <div className="space-y-3">
          {loadingMerchants ? (
            <div className="py-12 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
            </div>
          ) : pendingMerchants.length === 0 ? (
            <div className="p-10 rounded-2xl border border-border-primary bg-bg-secondary text-center text-text-secondary">
              All shopkeeper applications are reviewed! No pending store approvals.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingMerchants.map((m: any) => (
                <div
                  key={m.id}
                  className="p-5 rounded-2xl border border-border-primary bg-bg-secondary shadow-subtle space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-text-primary">{m.store?.name || 'Unnamed Store'}</h3>
                      <p className="text-[11px] text-text-secondary font-semibold mt-0.5">
                        Owner: {m.fullName} • {m.user?.phone || m.user?.email}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/15 text-amber-600 uppercase">
                      Pending
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-bg-tertiary/50 text-[11px]">
                    <div>
                      <span className="text-text-secondary block">Address</span>
                      <span className="font-bold text-text-primary">{m.store?.address || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-text-secondary block">GST / FSSAI</span>
                      <span className="font-bold text-text-primary">
                        {m.gstNumber || 'No GST'} • {m.fssaiNumber || 'No FSSAI'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-primary/60">
                    <button
                      onClick={() => handleRejectMerchant(m.id)}
                      disabled={approveMerchantMutation.isPending}
                      className="px-3.5 py-2 rounded-xl border border-status-error/40 text-status-error hover:bg-status-error/10 font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      onClick={() => approveMerchantMutation.mutate({ id: m.id, approve: true })}
                      disabled={approveMerchantMutation.isPending}
                      className="px-4 py-2 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Store
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pending Riders */}
      {tab === 'RIDERS' && (
        <div className="space-y-3">
          {loadingRiders ? (
            <div className="py-12 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
            </div>
          ) : pendingRiders.length === 0 ? (
            <div className="p-10 rounded-2xl border border-border-primary bg-bg-secondary text-center text-text-secondary">
              No pending rider KYC applications right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingRiders.map((r: any) => {
                const uploadedCount = [r.licenseDocUrl, r.rcDocUrl, r.insuranceDocUrl, r.aadhaarDocUrl, r.photoUrl].filter(Boolean).length;
                return (
                  <div
                    key={r.id}
                    className="p-5 rounded-2xl border border-border-primary bg-bg-secondary shadow-subtle space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-extrabold text-text-primary">{r.fullName}</h3>
                        <p className="text-[11px] text-text-secondary font-semibold mt-0.5">
                          {r.user?.phone || r.user?.email} • {r.vehicleType} ({r.vehiclePlateNumber || 'No Plate'})
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/15 text-amber-600 uppercase">
                        {uploadedCount}/5 Docs
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-bg-tertiary/50 text-[11px]">
                      <div>
                        <span className="text-text-secondary block">License Number</span>
                        <span className="font-bold text-text-primary">{r.licenseNumber || 'Not Provided'}</span>
                      </div>
                      <div>
                        <span className="text-text-secondary block">RC Number</span>
                        <span className="font-bold text-text-primary">{r.rcNumber || 'Not Provided'}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-primary/60 flex-wrap">
                      <button
                        onClick={() => setSelectedRiderId(r.id)}
                        className="px-3.5 py-2 rounded-xl bg-brand-violet/10 text-brand-violet hover:bg-brand-violet/20 font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Upload / View Docs
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleRejectRider(r.id)}
                          disabled={approveRiderMutation.isPending}
                          className="px-3.5 py-2 rounded-xl border border-status-error/40 text-status-error hover:bg-status-error/10 font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                        <button
                          onClick={() => approveRiderMutation.mutate({ id: r.id, approve: true })}
                          disabled={approveRiderMutation.isPending}
                          className="px-4 py-2 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve KYC
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Product Moderation */}
      {tab === 'PRODUCTS' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products by name, brand, or SKU..."
                className="w-full pl-10 pr-4 py-2.5 border border-border-primary rounded-xl bg-bg-secondary focus:outline-none"
              />
            </div>
            <div className="flex gap-1.5">
              {(['ALL', 'ACTIVE', 'INACTIVE'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setProductFilter(f)}
                  className={cn(
                    'px-3.5 py-2 rounded-xl font-bold border cursor-pointer',
                    productFilter === f
                      ? 'bg-brand-emerald text-white border-brand-emerald'
                      : 'border-border-primary bg-bg-secondary text-text-secondary'
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-border-primary bg-bg-secondary overflow-x-auto">
            {loadingProducts ? (
              <div className="py-12 flex justify-center">
                <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[650px]">
                <thead>
                  <tr className="border-b border-border-primary/60 text-text-secondary text-[9px] uppercase tracking-wider">
                    <th className="pb-3 pl-2">Product</th>
                    <th className="pb-3">Store</th>
                    <th className="pb-3">Category</th>
                    <th className="pb-3">Price</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right pr-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary/40">
                  {(productsRes?.products || []).map((p: any) => (
                    <tr key={p.id} className="hover:bg-bg-tertiary/20">
                      <td className="py-3 pl-2 font-extrabold text-text-primary">
                        {p.name}
                        <span className="block text-[9px] text-text-secondary font-semibold">SKU: {p.sku}</span>
                      </td>
                      <td className="py-3 text-text-primary font-semibold">{p.store?.name || 'N/A'}</td>
                      <td className="py-3 text-text-secondary">{p.category?.name || 'N/A'}</td>
                      <td className="py-3 font-extrabold text-text-primary">{formatCurrency(p.price)}</td>
                      <td className="py-3">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded text-[9px] font-extrabold uppercase',
                            p.isActive ? 'bg-brand-emerald/15 text-brand-emerald' : 'bg-status-error/15 text-status-error'
                          )}
                        >
                          {p.isActive ? 'ACTIVE' : 'HIDDEN'}
                        </span>
                      </td>
                      <td className="py-3 text-right pr-2">
                        <button
                          onClick={() => moderateProductMutation.mutate({ productId: p.id, isActive: !p.isActive })}
                          className={cn(
                            'px-3 py-1.5 rounded-lg font-bold border inline-flex items-center gap-1 cursor-pointer',
                            p.isActive
                              ? 'border-status-error/30 text-status-error hover:bg-status-error/10'
                              : 'border-brand-emerald/30 text-brand-emerald hover:bg-brand-emerald/10'
                          )}
                        >
                          {p.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          {p.isActive ? 'Deactivate' : 'Approve / Show'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Rider Docs Upload & KYC Modal */}
      <RiderDocumentsModal riderId={selectedRiderId} onClose={() => setSelectedRiderId(null)} />
    </div>
  );
};

export default AdminApprovals;
