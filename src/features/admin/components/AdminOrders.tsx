import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShoppingBag, Search, Eye, X, MapPin, Truck, Store, CreditCard } from 'lucide-react';
import { adminService } from '../services/admin-service';
import { formatCurrency } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';

const ORDER_STATUSES = [
  'ALL',
  'PLACED',
  'CONFIRMED',
  'PACKING',
  'READY_FOR_PICKUP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

export const AdminOrders: React.FC = () => {
  const [status, setStatus] = useState('ALL');
  const [paymentMethod, setPaymentMethod] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const { data: ordersRes, isLoading } = useQuery({
    queryKey: ['admin', 'orders', status, paymentMethod, search],
    queryFn: () =>
      adminService.getOrders({
        status: status === 'ALL' ? undefined : status,
        paymentMethod: paymentMethod === 'ALL' ? undefined : paymentMethod,
        search: search || undefined,
        limit: 50,
      }),
    refetchInterval: 20000,
  });

  const { data: orderDetail, isLoading: loadingDetail } = useQuery({
    queryKey: ['admin', 'order-detail', selectedOrderId],
    queryFn: () => adminService.getOrderById(selectedOrderId!),
    enabled: Boolean(selectedOrderId),
  });

  const getStatusBadge = (st: string) => {
    switch (st) {
      case 'DELIVERED':
        return 'bg-brand-emerald/15 text-brand-emerald';
      case 'CANCELLED':
        return 'bg-status-error/15 text-status-error';
      case 'OUT_FOR_DELIVERY':
        return 'bg-sky-500/15 text-sky-600';
      default:
        return 'bg-amber-500/15 text-amber-600';
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border-primary/60 pb-4">
        <div>
          <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-brand-emerald" />
            Live Orders Monitor ({ordersRes?.total ?? 0})
          </h1>
          <p className="text-xs text-text-secondary mt-0.5">
            Track every order across all stores, riders, and payment methods in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-secondary" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, customer, or store..."
              className="w-full pl-9 pr-3 py-2 border border-border-primary rounded-xl bg-bg-secondary focus:outline-none"
            />
          </div>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="px-3 py-2 border border-border-primary rounded-xl bg-bg-secondary font-bold text-text-primary"
          >
            <option value="ALL">All Payments</option>
            <option value="COD">COD</option>
            <option value="UPI">UPI</option>
            <option value="RAZORPAY">Razorpay</option>
            <option value="CARD">Card</option>
            <option value="WALLET">Wallet</option>
          </select>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ORDER_STATUSES.map((st) => (
          <button
            key={st}
            onClick={() => setStatus(st)}
            className={cn(
              'px-3 py-1.5 rounded-xl font-bold whitespace-nowrap border cursor-pointer transition-all',
              status === st
                ? 'bg-brand-emerald text-white border-brand-emerald'
                : 'bg-bg-secondary border-border-primary text-text-secondary hover:text-text-primary'
            )}
          >
            {st.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {/* Orders Table */}
      <div className="p-4 rounded-2xl border border-border-primary bg-bg-secondary overflow-x-auto shadow-subtle">
        {isLoading ? (
          <div className="py-12 flex justify-center">
            <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-border-primary/60 text-text-secondary text-[9px] uppercase tracking-wider">
                <th className="pb-3 pl-2">Order #</th>
                <th className="pb-3">Customer</th>
                <th className="pb-3">Store</th>
                <th className="pb-3">Rider</th>
                <th className="pb-3">Payment</th>
                <th className="pb-3">Total</th>
                <th className="pb-3">Status</th>
                <th className="pb-3 text-right pr-2">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-primary/40">
              {ordersRes?.orders?.length ? (
                ordersRes.orders.map((o: any) => (
                  <tr key={o.id} className="hover:bg-bg-tertiary/20">
                    <td className="py-3.5 pl-2 font-extrabold text-text-primary">
                      #{o.orderNumber}
                      <span className="block text-[9px] text-text-secondary font-semibold">
                        {new Date(o.createdAt).toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3.5">
                      <span className="font-bold text-text-primary block">{o.customer?.fullName || 'Customer'}</span>
                      <span className="text-[10px] text-text-secondary">{o.customer?.user?.phone || o.customer?.user?.email}</span>
                    </td>
                    <td className="py-3.5 font-bold text-text-primary">{o.store?.name || 'N/A'}</td>
                    <td className="py-3.5 text-text-secondary font-semibold">
                      {o.deliveryAssignment?.rider?.fullName || 'Unassigned'}
                    </td>
                    <td className="py-3.5">
                      <span className="font-bold text-text-primary block">{o.paymentMethod}</span>
                      <span className="text-[9px] uppercase font-extrabold text-text-secondary">{o.paymentStatus}</span>
                    </td>
                    <td className="py-3.5 font-extrabold text-text-primary">
                      {formatCurrency(o.totalAmount)}
                      <span className="block text-[9px] text-text-secondary">{o.items?.length || 0} items</span>
                    </td>
                    <td className="py-3.5">
                      <span className={cn('px-2 py-0.5 rounded text-[9px] font-extrabold uppercase', getStatusBadge(o.status))}>
                        {o.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 text-right pr-2">
                      <button
                        onClick={() => setSelectedOrderId(o.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-border-primary hover:bg-bg-tertiary font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-text-secondary">
                    No orders found matching filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrderId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-border-primary bg-bg-secondary shadow-high overflow-hidden my-6">
            <div className="px-6 py-4 border-b border-border-primary flex items-center justify-between bg-bg-tertiary/40">
              <div>
                <h2 className="text-base font-extrabold text-text-primary">
                  Order #{orderDetail?.orderNumber || '...'}
                </h2>
                {orderDetail && (
                  <p className="text-[11px] text-text-secondary">{new Date(orderDetail.createdAt).toLocaleString()}</p>
                )}
              </div>
              <button
                onClick={() => setSelectedOrderId(null)}
                className="p-2 rounded-xl hover:bg-bg-tertiary text-text-secondary cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loadingDetail || !orderDetail ? (
              <div className="py-16 flex justify-center">
                <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
              </div>
            ) : (
              <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-bg-tertiary/50 border border-border-primary/60 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-text-secondary flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Customer & Address
                    </span>
                    <p className="font-extrabold text-text-primary">{orderDetail.customer?.fullName}</p>
                    <p className="text-[10px] text-text-secondary">{orderDetail.customer?.user?.phone}</p>
                    <p className="text-[10px] text-text-secondary">
                      {orderDetail.deliveryAddress?.streetAddress}, {orderDetail.deliveryAddress?.city}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-bg-tertiary/50 border border-border-primary/60 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-text-secondary flex items-center gap-1">
                      <Store className="h-3 w-3" /> Store
                    </span>
                    <p className="font-extrabold text-text-primary">{orderDetail.store?.name}</p>
                    <p className="text-[10px] text-text-secondary">{orderDetail.store?.address}</p>
                  </div>

                  <div className="p-3 rounded-xl bg-bg-tertiary/50 border border-border-primary/60 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-text-secondary flex items-center gap-1">
                      <Truck className="h-3 w-3" /> Delivery Rider
                    </span>
                    <p className="font-extrabold text-text-primary">
                      {orderDetail.deliveryAssignment?.rider?.fullName || 'Not assigned yet'}
                    </p>
                    {orderDetail.deliveryAssignment && (
                      <p className="text-[10px] text-text-secondary">
                        Status: {orderDetail.deliveryAssignment.status}
                      </p>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="border border-border-primary rounded-xl overflow-hidden">
                  <div className="px-4 py-2 bg-bg-tertiary/60 font-extrabold text-text-primary uppercase text-[10px]">
                    Ordered Items ({orderDetail.items?.length || 0})
                  </div>
                  <div className="divide-y divide-border-primary/60">
                    {(orderDetail.items || []).map((it: any) => (
                      <div key={it.id} className="px-4 py-2.5 flex justify-between items-center">
                        <div>
                          <span className="font-bold text-text-primary">{it.productName}</span>
                          {it.variantLabel && (
                            <span className="text-[10px] text-text-secondary ml-1.5">({it.variantLabel})</span>
                          )}
                          <span className="block text-[10px] text-text-secondary">Qty: {it.quantity}</span>
                        </div>
                        <span className="font-extrabold text-text-primary">
                          {formatCurrency(it.unitPrice * it.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Payment Summary */}
                <div className="p-4 rounded-xl bg-bg-tertiary/40 border border-border-primary/60 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-extrabold text-text-primary mb-2">
                    <CreditCard className="h-4 w-4 text-brand-emerald" />
                    Payment Breakdown ({orderDetail.paymentMethod} • {orderDetail.paymentStatus})
                  </div>
                  <div className="flex justify-between text-text-secondary">
                    <span>Subtotal</span>
                    <span>{formatCurrency(orderDetail.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-text-secondary">
                    <span>Delivery + Handling + Tax</span>
                    <span>{formatCurrency((orderDetail.deliveryFee || 0) + (orderDetail.handlingFee || 0) + (orderDetail.tax || 0))}</span>
                  </div>
                  {orderDetail.discount > 0 && (
                    <div className="flex justify-between text-brand-emerald">
                      <span>Discount</span>
                      <span>-{formatCurrency(orderDetail.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-extrabold text-text-primary text-sm pt-2 border-t border-border-primary">
                    <span>Total Amount</span>
                    <span>{formatCurrency(orderDetail.totalAmount)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrders;
