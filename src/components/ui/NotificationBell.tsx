import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../../core/network/api-client';
import { socketService } from '../../core/socket/socket-service';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await apiClient.get('/notifications');
      return (res.data.data || []) as any[];
    },
    refetchInterval: 30000,
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiClient.put('/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markSingleReadMutation = useMutation({
    mutationFn: (id: string) => apiClient.put(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  useEffect(() => {
    const handleNewNotification = (payload: any) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (payload?.title) {
        showToast({
          type: 'info',
          title: payload.title,
          description: payload.body || '',
          duration: 6000,
        });
      }
    };

    socketService.on('notification:new', handleNewNotification);
    return () => {
      socketService.off('notification:new', handleNewNotification);
    };
  }, [queryClient, showToast]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const unreadCount = notifications.filter((n: any) => !n.isRead).length;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative p-2 rounded-xl border border-border-primary bg-bg-tertiary hover:bg-border-primary/40 text-text-primary cursor-pointer transition-all"
        title="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-status-error text-white text-[9px] font-extrabold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-border-primary bg-bg-secondary shadow-high z-50 overflow-hidden text-xs">
          <div className="px-4 py-3 border-b border-border-primary flex items-center justify-between bg-bg-tertiary/40">
            <span className="font-extrabold text-text-primary">Notifications ({unreadCount} unread)</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllReadMutation.mutate()}
                className="text-[10px] font-bold text-brand-emerald hover:underline flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-border-primary/50">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-text-secondary">No notifications yet.</div>
            ) : (
              notifications.slice(0, 20).map((n: any) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.isRead) markSingleReadMutation.mutate(n.id);
                    if (n.data?.link) {
                      navigate(n.data.link);
                      setOpen(false);
                    }
                  }}
                  className={cn(
                    'w-full text-left px-4 py-3 hover:bg-bg-tertiary/40 transition-colors cursor-pointer space-y-0.5',
                    !n.isRead && 'bg-brand-emerald/5'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-text-primary">{n.title}</span>
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-brand-emerald shrink-0" />}
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed">{n.body}</p>
                  <span className="text-[9px] text-text-secondary block pt-0.5">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
