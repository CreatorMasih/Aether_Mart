import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Wallet, DollarSign, CreditCard, Banknote, RotateCcw, Truck } from 'lucide-react';
import { adminService } from '../services/admin-service';
import { formatCurrency } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';

export const AdminFinance: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'finance-summary'],
    queryFn: () => adminService.getFinanceSummary(),
  });

  if (isLoading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const breakdown = data?.breakdown || {};
  const payments = data?.recentPayments || [];
  const payouts = data?.recentPayouts || [];
  const riderBalances = data?.riderPendingBalances || [];

  return (
    <div className="space-y-6 pb-12 text-xs">
      <div className="border-b border-border-primary/60 pb-4">
        <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
          <Wallet className="h-5 w-5 text-brand-emerald" />
          Finance, Payments & Payouts Ledger
        </h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Complete financial breakdown: GMV, platform commission, COD vs Online collections, refunds, and rider/merchant payouts.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary space-y-1">
          <span className="text-[9px] uppercase font-bold text-text-secondary flex items-center gap-1">
            <DollarSign className="h-3.5 w-3.5 text-brand-emerald" /> Delivered GMV
          </span>
          <p className="text-xl font-extrabold text-text-primary font-heading">{formatCurrency(kpis.gmv || 0)}</p>
          <p className="text-[10px] text-brand-emerald font-bold">Commission: {formatCurrency(kpis.revenue || 0)}</p>
        </div>

        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary space-y-1">
          <span className="text-[9px] uppercase font-bold text-text-secondary flex items-center gap-1">
            <Banknote className="h-3.5 w-3.5 text-amber-600" /> COD Collections
          </span>
          <p className="text-xl font-extrabold text-text-primary font-heading">{formatCurrency(breakdown.codTotal || 0)}</p>
          <p className="text-[10px] text-text-secondary font-bold">{breakdown.codCount || 0} delivered COD orders</p>
        </div>

        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary space-y-1">
          <span className="text-[9px] uppercase font-bold text-text-secondary flex items-center gap-1">
            <CreditCard className="h-3.5 w-3.5 text-sky-600" /> Online / UPI / Card
          </span>
          <p className="text-xl font-extrabold text-text-primary font-heading">{formatCurrency(breakdown.onlineTotal || 0)}</p>
          <p className="text-[10px] text-text-secondary font-bold">{breakdown.onlineCount || 0} online orders</p>
        </div>

        <div className="p-4 rounded-xl border border-border-primary bg-bg-secondary space-y-1">
          <span className="text-[9px] uppercase font-bold text-text-secondary flex items-center gap-1">
            <RotateCcw className="h-3.5 w-3.5 text-status-error" /> Total Refunded
          </span>
          <p className="text-xl font-extrabold text-status-error font-heading">{formatCurrency(breakdown.refundedTotal || 0)}</p>
          <p className="text-[10px] text-text-secondary font-bold">{breakdown.refundedCount || 0} refund(s)</p>
        </div>
      </div>

      {/* Rider Wallet Balances + Payout History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-3">
          <h2 className="text-xs font-extrabold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2 flex items-center gap-1.5">
            <Truck className="h-4 w-4 text-brand-emerald" />
            Rider Wallet Balances ({riderBalances.length})
          </h2>
          <div className="divide-y divide-border-primary/50 max-h-64 overflow-y-auto">
            {riderBalances.length ? (
              riderBalances.map((r: any) => (
                <div key={r.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-text-primary block">{r.fullName}</span>
                    <span className="text-[10px] text-text-secondary">
                      {r.bankName || 'No Bank'} • {r.bankAccount || 'No A/C'}
                    </span>
                  </div>
                  <span className="font-extrabold text-brand-emerald">{formatCurrency(r.balance)}</span>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-text-secondary">No pending rider wallet balances.</div>
            )}
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-3">
          <h2 className="text-xs font-extrabold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2">
            Recent Payouts ({payouts.length})
          </h2>
          <div className="divide-y divide-border-primary/50 max-h-64 overflow-y-auto">
            {payouts.length ? (
              payouts.map((p: any) => (
                <div key={p.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <span className="font-bold text-text-primary block">
                      {p.merchant?.store?.name || p.merchant?.fullName || p.rider?.fullName || 'Partner'}
                    </span>
                    <span className="text-[10px] text-text-secondary">
                      {p.merchantId ? 'Merchant' : 'Rider'} • {new Date(p.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-text-primary block">{formatCurrency(p.amount)}</span>
                    <span className="text-[9px] uppercase font-extrabold text-brand-emerald">{p.status}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-text-secondary">No payouts recorded yet.</div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Payments Table */}
      <div className="p-5 rounded-2xl border border-border-primary bg-bg-secondary overflow-x-auto">
        <h2 className="text-xs font-extrabold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2.5 mb-3">
          Recent Payment Transactions
        </h2>
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-border-primary/60 text-text-secondary text-[9px] uppercase tracking-wider">
              <th className="pb-3 pl-2">Order #</th>
              <th className="pb-3">Customer / Store</th>
              <th className="pb-3">Method</th>
              <th className="pb-3">Amount</th>
              <th className="pb-3">Status</th>
              <th className="pb-3 text-right pr-2">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-primary/40">
            {payments.length ? (
              payments.map((pay: any) => (
                <tr key={pay.id} className="hover:bg-bg-tertiary/20">
                  <td className="py-3 pl-2 font-extrabold text-text-primary">#{pay.order?.orderNumber || 'N/A'}</td>
                  <td className="py-3">
                    <span className="font-bold text-text-primary block">{pay.order?.customer?.fullName || 'Customer'}</span>
                    <span className="text-[10px] text-text-secondary">{pay.order?.store?.name}</span>
                  </td>
                  <td className="py-3 font-bold text-text-primary">{pay.method || pay.order?.paymentMethod || 'N/A'}</td>
                  <td className="py-3 font-extrabold text-text-primary">{formatCurrency(pay.amount)}</td>
                  <td className="py-3">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded text-[9px] font-extrabold uppercase',
                        pay.status === 'PAID'
                          ? 'bg-brand-emerald/15 text-brand-emerald'
                          : pay.status === 'REFUNDED' || pay.status === 'FAILED'
                          ? 'bg-status-error/15 text-status-error'
                          : 'bg-amber-500/15 text-amber-600'
                      )}
                    >
                      {pay.status}
                    </span>
                  </td>
                  <td className="py-3 text-right pr-2 text-text-secondary">
                    {new Date(pay.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-8 text-center text-text-secondary">
                  No payment records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminFinance;
