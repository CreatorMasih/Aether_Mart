import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Store, Package, Layers, Search, Eye, EyeOff, Star } from 'lucide-react';
import { adminService } from '../services/admin-service';
import { formatCurrency } from '../../../utils/formatters';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';

type CatalogTab = 'STORES' | 'PRODUCTS' | 'CATEGORIES';

export const AdminCatalog: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [tab, setTab] = useState<CatalogTab>('STORES');
  const [search, setSearch] = useState('');

  const { data: stores = [], isLoading: loadingStores } = useQuery({
    queryKey: ['admin', 'stores', search],
    queryFn: () => adminService.getStores(search || undefined),
    enabled: tab === 'STORES',
  });

  const { data: productsRes, isLoading: loadingProducts } = useQuery({
    queryKey: ['admin', 'catalog-products', search],
    queryFn: () => adminService.getProducts({ search: search || undefined, limit: 60 }),
    enabled: tab === 'PRODUCTS',
  });

  const { data: categories = [], isLoading: loadingCategories } = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminService.getCategories(),
    enabled: tab === 'CATEGORIES',
  });

  const moderateProductMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminService.moderateProduct(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'catalog-products'] });
      showToast({ type: 'success', title: 'Updated', description: 'Product visibility toggled.' });
    },
  });

  return (
    <div className="space-y-5 pb-12 text-xs">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border-primary/60 pb-4">
        <div>
          <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
            <Store className="h-5 w-5 text-brand-emerald" />
            Stores, Products & Categories
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Full visibility of every store status, product stock level, and category across the platform.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex border border-border-primary p-1 bg-bg-secondary rounded-xl gap-1">
            {[
              { id: 'STORES', label: 'Stores', icon: Store },
              { id: 'PRODUCTS', label: 'Products & Stock', icon: Package },
              { id: 'CATEGORIES', label: 'Categories', icon: Layers },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setTab(item.id as CatalogTab);
                    setSearch('');
                  }}
                  className={cn(
                    'px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer',
                    tab === item.id ? 'bg-brand-emerald text-white' : 'text-text-secondary hover:text-text-primary'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab !== 'CATEGORIES' && (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tab === 'STORES' ? 'Search stores...' : 'Search products/SKU...'}
                className="pl-9 pr-3 py-2 border border-border-primary rounded-xl bg-bg-secondary focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* STORES TAB */}
      {tab === 'STORES' && (
        <div className="p-4 rounded-2xl border border-border-primary bg-bg-secondary overflow-x-auto">
          {loadingStores ? (
            <div className="py-12 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="border-b border-border-primary/60 text-text-secondary text-[9px] uppercase tracking-wider">
                  <th className="pb-3 pl-2">Store</th>
                  <th className="pb-3">Owner</th>
                  <th className="pb-3">Live Status</th>
                  <th className="pb-3">Products / Orders</th>
                  <th className="pb-3">Radius & Timing</th>
                  <th className="pb-3">Rating</th>
                  <th className="pb-3 text-right pr-2">Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-primary/40">
                {stores.map((s: any) => (
                  <tr key={s.id} className="hover:bg-bg-tertiary/20">
                    <td className="py-3.5 pl-2 font-extrabold text-text-primary">
                      {s.name}
                      <span className="block text-[9px] text-text-secondary font-semibold truncate max-w-[220px]">
                        {s.address}
                      </span>
                    </td>
                    <td className="py-3.5">
                      <span className="font-bold text-text-primary block">{s.merchant?.fullName}</span>
                      <span className="text-[10px] text-text-secondary">{s.merchant?.user?.phone || s.merchant?.user?.email}</span>
                    </td>
                    <td className="py-3.5">
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded text-[9px] font-extrabold uppercase',
                          s.isHoliday
                            ? 'bg-status-error/15 text-status-error'
                            : s.isPaused
                            ? 'bg-amber-500/15 text-amber-600'
                            : s.isOpen
                            ? 'bg-brand-emerald/15 text-brand-emerald'
                            : 'bg-slate-500/15 text-slate-600'
                        )}
                      >
                        {s.isHoliday ? 'HOLIDAY' : s.isPaused ? 'PAUSED' : s.isOpen ? 'OPEN' : 'CLOSED'}
                      </span>
                    </td>
                    <td className="py-3.5 font-bold text-text-primary">
                      {s._count?.products || 0} items • {s._count?.orders || 0} orders
                    </td>
                    <td className="py-3.5 text-text-secondary">
                      {s.deliveryRadiusKm} km • {s.openingTime}–{s.closingTime}
                    </td>
                    <td className="py-3.5">
                      <span className="flex items-center gap-1 font-bold text-text-primary">
                        {(s.rating || 0).toFixed(1)} <Star className="h-3 w-3 fill-brand-emerald text-brand-emerald" />
                      </span>
                    </td>
                    <td className="py-3.5 text-right pr-2 font-extrabold text-brand-emerald">
                      {Math.round((s.commissionRate || 0.1) * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* PRODUCTS TAB */}
      {tab === 'PRODUCTS' && (
        <div className="p-4 rounded-2xl border border-border-primary bg-bg-secondary overflow-x-auto">
          {loadingProducts ? (
            <div className="py-12 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[750px]">
              <thead>
                <tr className="border-b border-border-primary/60 text-text-secondary text-[9px] uppercase tracking-wider">
                  <th className="pb-3 pl-2">Product</th>
                  <th className="pb-3">Store / Category</th>
                  <th className="pb-3">Price</th>
                  <th className="pb-3">Stock</th>
                  <th className="pb-3">Visibility</th>
                  <th className="pb-3 text-right pr-2">Toggle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-primary/40">
                {(productsRes?.products || []).map((p: any) => {
                  const stock =
                    p.inventories?.reduce((acc: number, inv: any) => acc + (inv.stockQty || 0), 0) ||
                    p.variants?.reduce((acc: number, v: any) => acc + (v.stock || 0), 0) ||
                    0;
                  return (
                    <tr key={p.id} className="hover:bg-bg-tertiary/20">
                      <td className="py-3 pl-2 font-extrabold text-text-primary">
                        {p.name}
                        <span className="block text-[9px] text-text-secondary">SKU: {p.sku}</span>
                      </td>
                      <td className="py-3">
                        <span className="font-bold text-text-primary block">{p.store?.name}</span>
                        <span className="text-[10px] text-text-secondary">{p.category?.name}</span>
                      </td>
                      <td className="py-3 font-extrabold text-text-primary">{formatCurrency(p.price)}</td>
                      <td className="py-3">
                        <span
                          className={cn(
                            'px-2 py-0.5 rounded text-[9px] font-extrabold',
                            stock <= 0
                              ? 'bg-status-error/15 text-status-error'
                              : stock <= 5
                              ? 'bg-amber-500/15 text-amber-600'
                              : 'bg-brand-emerald/15 text-brand-emerald'
                          )}
                        >
                          {stock <= 0 ? 'OUT OF STOCK' : `${stock} in stock`}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={cn('font-extrabold text-[10px]', p.isActive ? 'text-brand-emerald' : 'text-status-error')}>
                          {p.isActive ? 'ACTIVE' : 'HIDDEN'}
                        </span>
                      </td>
                      <td className="py-3 text-right pr-2">
                        <button
                          onClick={() => moderateProductMutation.mutate({ id: p.id, isActive: !p.isActive })}
                          className="px-2.5 py-1.5 rounded-lg border border-border-primary hover:bg-bg-tertiary font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {p.isActive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          {p.isActive ? 'Hide' : 'Show'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* CATEGORIES TAB */}
      {tab === 'CATEGORIES' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {loadingCategories ? (
            <div className="col-span-full py-12 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
            </div>
          ) : (
            categories.map((c: any) => (
              <div key={c.id} className="p-4 rounded-2xl border border-border-primary bg-bg-secondary space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-text-primary text-sm">{c.name}</span>
                  <span
                    className={cn(
                      'px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase',
                      c.isActive ? 'bg-brand-emerald/15 text-brand-emerald' : 'bg-status-error/15 text-status-error'
                    )}
                  >
                    {c.isActive ? 'Active' : 'Off'}
                  </span>
                </div>
                <p className="text-[11px] text-text-secondary">
                  Slug: <span className="font-bold text-text-primary">{c.slug}</span>
                </p>
                <p className="text-[11px] text-text-secondary">
                  Products: <span className="font-extrabold text-brand-emerald">{c._count?.products || 0}</span>
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default AdminCatalog;
