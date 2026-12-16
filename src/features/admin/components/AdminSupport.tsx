import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Headphones, Star } from 'lucide-react';
import { adminService } from '../services/admin-service';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';

export const AdminSupport: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState('ALL');

  const { data: tickets = [], isLoading: loadingTickets } = useQuery({
    queryKey: ['admin', 'support-tickets', statusFilter],
    queryFn: () => adminService.getSupportTickets(statusFilter === 'ALL' ? undefined : statusFilter),
  });

  const { data: reviews = [], isLoading: loadingReviews } = useQuery({
    queryKey: ['admin', 'reviews'],
    queryFn: () => adminService.getReviews(),
  });

  const updateTicketMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminService.updateSupportTicket(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'support-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      showToast({ type: 'success', title: 'Ticket Updated', description: 'Support ticket status updated.' });
    },
  });

  return (
    <div className="space-y-6 pb-12 text-xs">
      <div className="border-b border-border-primary/60 pb-4">
        <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
          <Headphones className="h-5 w-5 text-brand-emerald" />
          Support Tickets & Customer Reviews
        </h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Resolve complaints from customers, riders, and shopkeepers and monitor product feedback.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Support Tickets */}
        <div className="lg:col-span-3 p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-border-primary/60 pb-3">
            <h2 className="text-xs font-extrabold text-text-primary uppercase tracking-wider">
              Support Tickets ({tickets.length})
            </h2>
            <div className="flex gap-1">
              {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg font-bold text-[10px] cursor-pointer',
                    statusFilter === st ? 'bg-brand-emerald text-white' : 'bg-bg-tertiary text-text-secondary'
                  )}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {loadingTickets ? (
            <div className="py-10 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="py-10 text-center text-text-secondary">No support tickets found.</div>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {tickets.map((t: any) => (
                <div key={t.id} className="p-4 rounded-xl border border-border-primary bg-bg-tertiary/40 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-extrabold text-text-primary text-sm">{t.subject}</h3>
                      <p className="text-[10px] text-text-secondary">
                        {t.user?.role} • {t.user?.phone || t.user?.email} • {new Date(t.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <select
                      value={t.status}
                      onChange={(e) => updateTicketMutation.mutate({ id: t.id, status: e.target.value })}
                      className="px-2.5 py-1 rounded-lg border border-border-primary bg-bg-secondary font-bold text-[10px] text-text-primary"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                  <p className="text-text-secondary leading-relaxed">{t.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Customer Reviews */}
        <div className="lg:col-span-2 p-5 rounded-2xl border border-border-primary bg-bg-secondary space-y-4">
          <h2 className="text-xs font-extrabold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-3 flex items-center gap-1.5">
            <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
            Recent Customer Reviews ({reviews.length})
          </h2>

          {loadingReviews ? (
            <div className="py-10 flex justify-center">
              <div className="h-6 w-6 rounded-full border-2 border-brand-emerald border-t-transparent animate-spin" />
            </div>
          ) : reviews.length === 0 ? (
            <div className="py-10 text-center text-text-secondary">No reviews submitted yet.</div>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {reviews.map((r: any) => (
                <div key={r.id} className="p-3.5 rounded-xl border border-border-primary bg-bg-tertiary/40 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-text-primary">{r.product?.name || 'Product'}</span>
                    <span className="flex items-center gap-0.5 font-extrabold text-amber-600">
                      {r.rating} <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    </span>
                  </div>
                  <p className="text-[11px] text-text-secondary">{r.comment || 'No comment left.'}</p>
                  <div className="text-[10px] text-text-secondary flex justify-between pt-1 border-t border-border-primary/40">
                    <span>By {r.customer?.fullName || 'Customer'}</span>
                    <span>{r.product?.store?.name}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminSupport;
