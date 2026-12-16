import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Navigation, LogOut } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../features/auth/store/auth-store';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';
import { LogoutConfirmationModal } from '../ui/LogoutConfirmationModal';
import { socketService } from '../../core/socket/socket-service';
import { queryKeys } from '../../core/network/queryKeys';
import { apiClient } from '../../core/network/api-client';
import { soundNotificationService } from '../../core/notifications/sound-notification.service';
import { SoundAlertToggle, ActiveRingingBanner } from '../ui/SoundAlertControls';
import { NotificationBell } from '../ui/NotificationBell';

export const RiderLayout: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user, clearSession } = useAuthStore();
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const { data: profileMe } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const res = await apiClient.get('/auth/me');
      return res.data.data;
    },
    enabled: user?.role === 'RIDER',
  });

  const isRiderOnline = profileMe?.profile?.isOnline ?? false;

  // Global Rider real-time job listener (works across dashboard & active routes)
  useEffect(() => {
    if (!user || user.role !== 'RIDER') return;

    const handleNewJob = (order: any) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.riderAvailableJobs() });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });

      if (!isRiderOnline) return;

      const orderId = order?.id;
      const orderNum = order?.orderNumber || orderId?.slice?.(0, 8) || 'Order';
      const storeName = order?.store?.name || order?.storeName || 'Local Store';

      if (orderId) {
        const triggered = soundNotificationService.startRiderAlert({
          orderId,
          orderNumber: orderNum,
          title: 'New Delivery Job Available!',
          body: `Order #${orderNum} is ready for pickup at ${storeName}.`,
          payload: order,
        });

        if (triggered) {
          showToast({
            type: 'info',
            title: 'New Delivery Job! 🛵',
            description: `Order #${orderNum} at ${storeName} is ready for pickup.`,
            duration: 6000,
          });
        }
      }
    };

    const handleJobClosed = (data: { orderId?: string }) => {
      if (data?.orderId) {
        soundNotificationService.stopAlert(data.orderId);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.riderAvailableJobs() });
    };

    socketService.on('rider:new_job_available', handleNewJob);
    socketService.on('rider:job_closed', handleJobClosed);

    return () => {
      socketService.off('rider:new_job_available', handleNewJob);
      socketService.off('rider:job_closed', handleJobClosed);
    };
  }, [user, isRiderOnline, queryClient, showToast]);

  const handleLogoutConfirm = () => {
    clearSession();
    showToast({
      type: 'success',
      title: 'Logged Out',
      description: 'Rider portal session closed.',
    });
    navigate('/auth');
  };

  if (user && user.role !== 'RIDER') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4 max-w-md mx-auto">
        <h2 className="text-lg font-bold text-text-primary">Signed in as {user.role}</h2>
        <p className="text-xs text-text-secondary">
          You are signed in with a <span className="font-bold text-text-primary">{user.role}</span> account. Please sign out to access the Rider Portal.
        </p>
        <button
          onClick={handleLogoutConfirm}
          className="px-6 py-2.5 bg-brand-emerald text-white rounded-xl font-bold text-xs cursor-pointer"
        >
          Sign Out & Switch to Rider Account
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary text-text-primary max-w-md mx-auto shadow-high border-x border-border-primary">
      {/* Mobile rider status header */}
      <header className="sticky top-0 z-sticky bg-bg-secondary border-b border-border-primary px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-status-warning text-white flex items-center justify-center font-heading font-extrabold text-xs uppercase flex-shrink-0">
            {user?.fullName?.charAt(0) || user?.phone?.charAt(0) || 'R'}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-text-primary leading-tight truncate">{user?.fullName || 'Delivery Partner'}</span>
            <span className="text-[9px] text-text-secondary font-semibold leading-none mt-0.5">Rider</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <NotificationBell />
          <SoundAlertToggle role="RIDER" compact />

          <button
            onClick={() => setShowLogoutModal(true)}
            className="p-1.5 border border-status-error/20 rounded-lg text-status-error hover:bg-status-error/5 cursor-pointer transition-all"
            title="Logout"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Touch action content panel */}
      <main className="flex-1 overflow-y-auto p-4 pb-20">
        <ActiveRingingBanner
          role="RIDER"
          actionLabel="View Job"
          onAction={() => navigate('/r/dashboard')}
        />
        <Outlet />
      </main>

      {/* Bottom Rider Navigation tabs */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-bg-secondary border-t border-border-primary py-2.5 px-6 flex justify-around items-center z-sticky">
        <NavLink
          to="dashboard"
          className={({ isActive }) => cn(
            "flex flex-col items-center gap-1 text-[9px] font-bold uppercase",
            isActive ? "text-brand-emerald" : "text-text-secondary"
          )}
        >
          <LayoutDashboard className="h-5 w-5" />
          Dashboard
        </NavLink>

        <NavLink
          to="active"
          className={({ isActive }) => cn(
            "flex flex-col items-center gap-1 text-[9px] font-bold uppercase",
            isActive ? "text-brand-emerald" : "text-text-secondary"
          )}
        >
          <Navigation className="h-5 w-5" />
          Navigator
        </NavLink>
      </nav>

      <LogoutConfirmationModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
      />
    </div>
  );
};

export default RiderLayout;
