import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ShoppingBag, Layers, Package, Store, LogOut } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../features/auth/store/auth-store';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';
import { LogoutConfirmationModal } from '../ui/LogoutConfirmationModal';
import { socketService } from '../../core/socket/socket-service';
import { queryKeys } from '../../core/network/queryKeys';
import { soundNotificationService } from '../../core/notifications/sound-notification.service';
import { SoundAlertToggle, ActiveRingingBanner } from '../ui/SoundAlertControls';
import { NotificationBell } from '../ui/NotificationBell';

export const MerchantLayout: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { user, clearSession } = useAuthStore();
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Global Shopkeeper loud new-order listener (works across Dashboard, Catalog, Inventory, Orders, Profile)
  useEffect(() => {
    if (!user || user.role !== 'SHOPKEEPER') return;

    const handleNewOrder = (order: any) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.merchantOrders() });
      queryClient.invalidateQueries({ queryKey: queryKeys.merchantDashboard() });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });

      const orderId = order?.id;
      const orderNum = order?.orderNumber || orderId?.slice?.(0, 8) || 'Order';
      const total = order?.totalAmount ? `₹${order.totalAmount}` : '';

      if (orderId) {
        const triggered = soundNotificationService.startMerchantAlert({
          orderId,
          orderNumber: orderNum,
          title: `New Order Received #${orderNum}!`,
          body: total
            ? `Customer placed an order worth ${total}. Review and accept now.`
            : 'A new customer order requires your confirmation.',
          payload: order,
        });

        if (triggered) {
          showToast({
            type: 'info',
            title: `New Order Received! #${orderNum}`,
            description: total ? `Order worth ${total} is pending review.` : 'Order is pending review.',
            duration: 7000,
          });
        }
      }
    };

    const handleStatusUpdate = (data: any) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.merchantOrders() });
      queryClient.invalidateQueries({ queryKey: queryKeys.merchantDashboard() });

      // Stop ringing once order is no longer pending PLACED
      if (data?.orderId && data?.status && data.status !== 'PLACED') {
        soundNotificationService.stopAlert(data.orderId);
      }
    };

    socketService.on('merchant:new_order', handleNewOrder);
    socketService.on('order:status_update', handleStatusUpdate);

    return () => {
      socketService.off('merchant:new_order', handleNewOrder);
      socketService.off('order:status_update', handleStatusUpdate);
    };
  }, [user, queryClient, showToast]);

  const handleLogoutConfirm = () => {
    clearSession();
    showToast({
      type: 'success',
      title: 'Logged Out',
      description: 'Merchant portal session closed.',
    });
    navigate('/');
  };

  const navItems = [
    { to: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard },
    { to: 'orders', label: 'Orders Checklist', icon: ShoppingBag },
    { to: 'catalog', label: 'Product Catalog', icon: Layers },
    { to: 'inventory', label: 'Inventory Stock', icon: Package },
    { to: 'profile', label: 'Store Profile', icon: Store },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-bg-primary text-text-primary select-none">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-bg-secondary border-b md:border-b-0 md:border-r border-border-primary p-6 md:min-h-screen flex-shrink-0 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 mb-6">
            <div className="flex items-center gap-2">
              <span className="font-heading font-extrabold text-lg text-brand-emerald">Aether Mart</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-emerald/10 text-brand-emerald font-semibold uppercase tracking-wider">Store</span>
            </div>
            <NotificationBell />
          </div>

          {/* User Profile Info Card */}
          <div className="p-3 border border-border-primary rounded-xl bg-bg-tertiary flex items-center gap-3 mb-6">
            <div className="h-8 w-8 rounded-full bg-brand-emerald text-white flex items-center justify-center font-heading font-extrabold text-xs uppercase flex-shrink-0">
              {user?.fullName?.charAt(0) || user?.phone?.charAt(0) || 'M'}
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold text-text-primary truncate">{user?.fullName || 'Store Manager'}</h3>
              <p className="text-[9px] text-text-secondary truncate font-semibold uppercase tracking-wider mt-0.5">Merchant</p>
            </div>
          </div>

          <div className="text-[10px] font-bold text-text-secondary uppercase tracking-wider mb-3">Merchant Management</div>
          
          <nav className="flex flex-col gap-1 text-xs font-semibold">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all",
                    isActive 
                      ? "bg-brand-emerald/10 text-brand-emerald" 
                      : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary"
                  )}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="pt-6 border-t border-border-primary/60 mt-4 md:mt-auto space-y-4">
          <SoundAlertToggle role="MERCHANT" />

          <button
            onClick={() => setShowLogoutModal(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-status-error hover:bg-status-error/5 transition-all cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" />
            Logout Portal
          </button>
        </div>
      </aside>

      {/* Primary Dashboard Area */}
      <main className="flex-1 p-6 md:p-8 overflow-y-auto">
        <ActiveRingingBanner
          role="MERCHANT"
          actionLabel="Open Orders"
          onAction={() => navigate('/m/orders')}
        />
        <Outlet />
      </main>

      <LogoutConfirmationModal
        isOpen={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={handleLogoutConfirm}
      />
    </div>
  );
};

export default MerchantLayout;
