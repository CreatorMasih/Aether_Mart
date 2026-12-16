import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Send, Users, Store, Truck, User, Loader2, History, CheckCircle2 } from 'lucide-react';
import { adminService } from '../services/admin-service';
import { useToast } from '../../../hooks/useToast';
import { cn } from '../../../utils/cn';

type TargetAudience = 'ALL' | 'CUSTOMER' | 'SHOPKEEPER' | 'RIDER' | 'USER';
type NotifType = 'PROMO' | 'ALERT' | 'UPDATE' | 'SYSTEM';

export const AdminNotifications: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [target, setTarget] = useState<TargetAudience>('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [type, setType] = useState<NotifType>('PROMO');
  const [link, setLink] = useState('');

  const { data: history = [], isLoading: loadingHistory } = useQuery({
    queryKey: ['admin', 'notifications-history'],
    queryFn: () => adminService.getNotificationHistory(),
  });

  const { data: searchedUsers } = useQuery({
    queryKey: ['admin', 'user-search-notif', userSearch],
    queryFn: () => adminService.getUsers({ search: userSearch, limit: 15 }),
    enabled: target === 'USER' && userSearch.trim().length >= 2,
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      adminService.sendNotification({
        target,
        userId: target === 'USER' ? selectedUserId : undefined,
        title: title.trim(),
        body: body.trim(),
        type,
        link: link.trim() || undefined,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications-history'] });
      showToast({
        type: 'success',
        title: 'Notification Sent!',
        description: `Delivered to ${res.recipientCount} user(s) (Push: ${res.pushSentCount}).`,
      });
      setTitle('');
      setBody('');
      setLink('');
    },
    onError: (err: any) => {
      showToast({
        type: 'error',
        title: 'Failed to Send',
        description: err.message || 'Could not dispatch notification.',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showToast({ type: 'error', title: 'Missing Fields', description: 'Title and Message are required.' });
      return;
    }
    if (target === 'USER' && !selectedUserId) {
      showToast({ type: 'error', title: 'Select User', description: 'Please search and select a specific user.' });
      return;
    }
    sendMutation.mutate();
  };

  const audiences: Array<{ id: TargetAudience; label: string; icon: any; desc: string }> = [
    { id: 'ALL', label: 'Everyone', icon: Users, desc: 'Customers + Riders + Stores' },
    { id: 'CUSTOMER', label: 'Customers', icon: Users, desc: 'All registered customers' },
    { id: 'RIDER', label: 'Riders', icon: Truck, desc: 'All delivery partners' },
    { id: 'SHOPKEEPER', label: 'Shopkeepers', icon: Store, desc: 'All store merchants' },
    { id: 'USER', label: 'Specific User', icon: User, desc: 'Single person by phone/email' },
  ];

  return (
    <div className="space-y-6 pb-12 text-xs">
      <div className="border-b border-border-primary/60 pb-4">
        <h1 className="text-lg font-extrabold text-text-primary font-heading flex items-center gap-2">
          <Bell className="h-5 w-5 text-brand-emerald" />
          Notification Broadcast Center
        </h1>
        <p className="text-xs text-text-secondary mt-0.5">
          Send instant in-app + real-time + push notifications to Customers, Riders, Shopkeepers, or any specific user.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 p-6 rounded-2xl border border-border-primary bg-bg-secondary shadow-subtle space-y-5"
        >
          <div className="space-y-2">
            <label className="text-[10px] font-extrabold text-text-secondary uppercase tracking-wider block">
              1. Select Target Audience
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {audiences.map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setTarget(a.id);
                      if (a.id !== 'USER') setSelectedUserId('');
                    }}
                    className={cn(
                      'p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1',
                      target === a.id
                        ? 'border-brand-emerald bg-brand-emerald/10 text-brand-emerald'
                        : 'border-border-primary bg-bg-tertiary/40 text-text-secondary hover:text-text-primary'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="font-extrabold text-[11px]">{a.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {target === 'USER' && (
            <div className="space-y-2 p-3.5 rounded-xl border border-border-primary bg-bg-tertiary/40">
              <label className="text-[10px] font-bold text-text-secondary uppercase block">
                Search User (Phone or Email)
              </label>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Type phone number or email..."
                className="w-full px-3.5 py-2 border border-border-primary rounded-lg bg-bg-secondary text-text-primary font-semibold"
              />
              {searchedUsers?.users && searchedUsers.users.length > 0 && (
                <div className="max-h-36 overflow-y-auto divide-y divide-border-primary border border-border-primary rounded-lg bg-bg-secondary">
                  {searchedUsers.users.map((u: any) => {
                    const displayName =
                      u.customer?.fullName || u.merchant?.fullName || u.rider?.fullName || u.email || u.phone;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUserId(u.id)}
                        className={cn(
                          'w-full px-3 py-2 text-left flex items-center justify-between cursor-pointer hover:bg-bg-tertiary',
                          selectedUserId === u.id && 'bg-brand-emerald/10 text-brand-emerald'
                        )}
                      >
                        <div>
                          <span className="font-bold block">{displayName}</span>
                          <span className="text-[10px] text-text-secondary">
                            {u.role} • {u.phone || u.email}
                          </span>
                        </div>
                        {selectedUserId === u.id && <CheckCircle2 className="h-4 w-4 text-brand-emerald" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-bold text-text-secondary uppercase block">
                Notification Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekend Flash Sale — Free Delivery!"
                className="w-full px-3.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none focus:border-brand-emerald"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-text-secondary uppercase block">Category</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as NotifType)}
                className="w-full px-3 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold"
              >
                <option value="PROMO">Promo / Offer</option>
                <option value="ALERT">Important Alert</option>
                <option value="UPDATE">App / Order Update</option>
                <option value="SYSTEM">System Message</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-text-secondary uppercase block">Message Body</label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the notification message that customers, riders, or shopkeepers will receive..."
              className="w-full px-3.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none focus:border-brand-emerald resize-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold text-text-secondary uppercase block">
              Optional Deep Link / Path
            </label>
            <input
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="e.g. /c/category/groceries or /c/stores"
              className="w-full px-3.5 py-2.5 border border-border-primary rounded-xl bg-bg-tertiary text-text-primary font-semibold focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={sendMutation.isPending}
            className="w-full py-3 rounded-xl bg-brand-emerald hover:bg-brand-emerald-hover text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-all shadow-subtle"
          >
            {sendMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Send className="h-4 w-4" />
                Dispatch Notification Now
              </>
            )}
          </button>
        </form>

        {/* Sent History */}
        <div className="lg:col-span-2 p-5 rounded-2xl border border-border-primary bg-bg-secondary shadow-subtle space-y-4">
          <h2 className="text-xs font-extrabold text-text-primary uppercase tracking-wider border-b border-border-primary/60 pb-2.5 flex items-center gap-1.5">
            <History className="h-4 w-4 text-brand-emerald" />
            Sent Broadcast History
          </h2>

          {loadingHistory ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-brand-emerald" />
            </div>
          ) : history.length === 0 ? (
            <div className="py-10 text-center text-text-secondary">
              No notifications dispatched yet.
            </div>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {history.map((item: any) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-border-primary/80 bg-bg-tertiary/40 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-text-primary">{item.title}</span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-brand-emerald/15 text-brand-emerald uppercase">
                      {item.target}
                    </span>
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed">{item.body}</p>
                  <div className="flex items-center justify-between text-[10px] text-text-secondary pt-1 border-t border-border-primary/40">
                    <span>
                      Reached <strong className="text-text-primary">{item.recipientCount}</strong> users
                    </span>
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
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

export default AdminNotifications;
