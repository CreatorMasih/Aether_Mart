import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tag, Plus, X, Power } from 'lucide-react';
import { adminService } from '../services/admin-service';
import { formatCurrency } from '../../../utils/formatters';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';

export const AdminCoupons: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [type, setType] = useState<'FLAT' | 'PERCENTAGE'>('FLAT');
  const [value, setValue] = useState(50);
  const [minOrderValue, setMinOrderValue] = useState(199);
  const [maxDiscount, setMaxDiscount] = useState('');
  const [usageLimit, setUsageLimit] = useState(100);
  const [expiry, setExpiry] = useState(() => {
    const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });

  const { data: coupons = [], isLoading } = useQuery({
    queryKey: ['admin', 'coupons'],
    queryFn: () => adminService.getCoupons(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminService.createCoupon({
        code: code.trim().toUpperCase(),
        type,
        value: Number(value),
        minOrderValue: Number(minOrderValue) || 0,
        maxDiscount: maxDiscount ? Number(maxDiscount) : null,
        usageLimit: Number(usageLimit) || 1,
        expiry: new Date(expiry).toISOString(),
        isActive: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      showToast({ type: 'success', title: 'Coupon Created', description: `Promo code ${code.toUpperCase()} is now live.` });
      setShowCreate(false);
      setCode('');
    },
    onError: (err: any) => {
      showToast({ type: 'error', title: 'Failed', description: err.message || 'Could not create coupon.' });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminService.updateCoupon(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      showToast({ type: 'error', title: 'Missing Code', description: 'Enter a coupon code (e.g. WELCOME50).' });
      return;
    }
    createMutation.mutate();
  };

  return (
    <div className="space-y-6 pb-12 text-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border-primary/60 pb-4">
        <div>
          <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
            <Tag className="h-5 w-5 text-brand-emerald" />
            Coupons & Promo Codes
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Create, monitor usage, and toggle discount codes for customer checkout.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2.5 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold flex items-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Coupon
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-2xl border border-brand-emerald/30 bg-bg-secondary shadow-subtle space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border-primary/60 pb-2">
            <h2 className="text-sm font-extrabold text-text-primary">Create Promo Coupon</h2>
            <button type="button" onClick={() => setShowCreate(false)} className="p-1 text-text-secondary cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Coupon Code</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="WELCOME50"
                className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary font-extrabold uppercase"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as any)}
                className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary font-bold"
              >
                <option value="FLAT">Flat (₹)</option>
                <option value="PERCENTAGE">Percentage (%)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">
                Discount Value ({type === 'FLAT' ? '₹' : '%'})
              </label>
              <input
                type="number"
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Min Order (₹)</label>
              <input
                type="number"
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(Number(e.target.value))}
                className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Max Discount (Optional)</label>
              <input
                type="number"
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                placeholder="e.g. 150"
                className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Usage Limit</label>
              <input
                type="number"
                value={usageLimit}
                onChange={(e) => setUsageLimit(Number(e.target.value))}
                className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary font-bold"
              />
            </div>
            <div className="col-span-2">
              <label className="text-[10px] font-bold text-text-secondary uppercase block mb-1">Expiry Date & Time</label>
              <input
                type="datetime-local"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                className="w-full px-3 py-2 border border-border-primary rounded-xl bg-bg-tertiary font-bold"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-6 py-2.5 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-bold cursor-pointer"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Coupon'}
            </button>
          </div>
        </form>
      )}

      <div className="p-4 rounded-2xl border border-border-primary bg-bg-secondary overflow-x-auto shadow-subtle">
        {isLoading ? (
          <div className="py-12 flex justify-center">
            <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-border-primary/60 text-text-secondary text-[9px] uppercase tracking-wider">
                <th className="pb-3 pl-2">Code</th>
                <th className="pb-3">Discount</th>
                <th className="pb-3">Min Order</th>
                <th className="pb-3">Used / Limit</th>
                <th className="pb-3">Expiry</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right pr-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-primary/40">
              {coupons.length ? (
                coupons.map((c: any) => {
                  const isExpired = new Date(c.expiry) < new Date();
                  return (
                    <tr key={c.id} className="hover:bg-bg-tertiary/20">
                      <td className="py-3.5 pl-2 font-extrabold text-brand-emerald text-sm">{c.code}</td>
                      <td className="py-3.5 font-extrabold text-text-primary">
                        {c.type === 'FLAT' ? formatCurrency(c.value) : `${c.value}%`}
                        {c.maxDiscount ? (
                          <span className="block text-[9px] text-text-secondary">Max {formatCurrency(c.maxDiscount)}</span>
                        ) : null}
                      </td>
                      <td className="py-3.5 text-text-primary font-semibold">{formatCurrency(c.minOrderValue)}</td>
                      <td className="py-3.5 font-bold text-text-primary">
                        {c.usageCount} / {c.usageLimit}
                      </td>
                      <td className="py-3.5 text-text-secondary">
                        {new Date(c.expiry).toLocaleDateString()}
                        {isExpired && <span className="ml-1.5 text-[9px] font-extrabold text-status-error">EXPIRED</span>}
                      </td>
                      <td className="py-3.5">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded text-[9px] font-extrabold uppercase',
                            c.isActive && !isExpired
                              ? 'bg-brand-emerald/15 text-brand-emerald'
                              : 'bg-status-error/15 text-status-error'
                          )}
                        >
                          {c.isActive ? 'ACTIVE' : 'DISABLED'}
                        </span>
                      </td>
                      <td className="py-3.5 text-right pr-2">
                        <button
                          onClick={() => toggleMutation.mutate({ id: c.id, isActive: !c.isActive })}
                          className="px-2.5 py-1.5 rounded-lg border border-border-primary hover:bg-bg-tertiary font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Power className="h-3.5 w-3.5" />
                          {c.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-text-secondary">
                    No coupons created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminCoupons;
