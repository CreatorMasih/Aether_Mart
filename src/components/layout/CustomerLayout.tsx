import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CustomerHeader } from '../../features/customer-catalog/components/CustomerHeader';
import { BottomNavBar } from '../../features/customer-catalog/components/BottomNavBar';
import { useDrawerStore } from '../ui/drawer-manager/drawer-store';
import { useAuthStore } from '../../features/auth/store/auth-store';
import { useToast } from '../../hooks/useToast';
import { socketService } from '../../core/socket/socket-service';
import { queryKeys } from '../../core/network/queryKeys';
import { soundNotificationService } from '../../core/notifications/sound-notification.service';

export const CustomerLayout: React.FC = () => {
  const openDrawer = useDrawerStore((state) => state.openDrawer);
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { showToast } = useToast();

  // Global Customer real-time order & delivery milestone notifications with sound
  useEffect(() => {
    if (!user || user.role !== 'CUSTOMER') return;

    const handleOrderMilestoneNotification = (payload: any) => {
      if (!payload?.orderId) return;

      const milestone = payload.milestone || payload.status || payload.event || 'UPDATE';
      const title = payload.title || 'Order Update';
      const body = payload.body || `Order #${payload.orderNumber || ''} updated.`;

      const triggered = soundNotificationService.triggerCustomerMilestone({
        orderId: payload.orderId,
        milestone,
        title,
        body,
        soundPriority: payload.soundPriority || 'chime',
      });

      if (triggered) {
        showToast({
          type: milestone === 'CANCELLED' ? 'warning' : 'success',
          title,
          description: body,
          duration: 6000,
        });
      }

      queryClient.invalidateQueries({ queryKey: queryKeys.orderHistory() });
      queryClient.invalidateQueries({ queryKey: queryKeys.orderDetail(payload.orderId) });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };

    const handleStatusUpdate = (data: any) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orderHistory() });
      if (data?.orderId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.orderDetail(data.orderId) });
      }
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };

    const handleAdminNotification = (payload: any) => {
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

    socketService.on('customer:order_notification', handleOrderMilestoneNotification);
    socketService.on('order:status_update', handleStatusUpdate);
    socketService.on('notification:new', handleAdminNotification);

    return () => {
      socketService.off('customer:order_notification', handleOrderMilestoneNotification);
      socketService.off('order:status_update', handleStatusUpdate);
      socketService.off('notification:new', handleAdminNotification);
    };
  }, [user, queryClient, showToast]);

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary text-text-primary pb-16 md:pb-0">
      {/* Universal Customer Header */}
      <CustomerHeader onNotificationClick={() => openDrawer('NOTIFICATIONS')} />

      {/* Main viewport */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <Outlet />
      </main>

      {/* Sticky Bottom Navigation (Mobile & Tablet) */}
      <BottomNavBar />
    </div>
  );
};

export default CustomerLayout;
