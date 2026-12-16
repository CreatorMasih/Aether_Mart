import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Users,
  LogOut,
  CheckCircle2,
  Image as ImageIcon,
  Bell,
  ShoppingBag,
  Store,
  Tag,
  Wallet,
  Headphones,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '../../features/auth/store/auth-store';
import { adminService } from '../../features/admin/services/admin-service';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';
import { LogoutConfirmationModal } from '../ui/LogoutConfirmationModal';

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, clearSession } = useAuthStore();
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Live overview badge counts (approvals & open support tickets)
  const { data: overview } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminService.getOverview(),
    refetchInterval: 30000,
  });

  const pendingApprovals = overview?.users?.totalPendingApprovals || 0;
  const openTickets = overview?.engagement?.openTickets || 0;

  const handleLogoutConfirm = () => {
    clearSession();
    showToast({
      type: 'success',
      title: 'Logged Out',
      description: 'Super Admin session terminated.',
    });
    navigate('/');
  };

  const navItems = [
    { to: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: 'approvals', label: 'Approvals', icon: CheckCircle2, badge: pendingApprovals },
    { to: 'orders', label: 'Orders', icon: ShoppingBag },
    { to: 'users', label: 'Users & Riders', icon: Users },
    { to: 'catalog', label: 'Stores & Catalog', icon: Store },
    { to: 'banners', label: 'Banners', icon: ImageIcon },
    { to: 'notifications', label: 'Notifications', icon: Bell },
    { to: 'coupons', label: 'Coupons', icon: Tag },
    { to: 'finance', label: 'Finance', icon: Wallet },
    { to: 'support', label: 'Support', icon: Headphones, badge: openTickets },
    { to: 'security', label: 'Security', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg-primary text-text-primary select-none">
      {/* Super Admin Top Header */}
      <header className="bg-bg-secondary border-b border-border-primary shadow-subtle sticky top-0 z-30">
        <div className="px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="font-heading font-extrabold text-xl text-brand-emerald">Aether Mart</span>
            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-status-error/10 text-status-error font-bold uppercase tracking-wider">
              Super Admin Command Center
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 border border-border-primary rounded-xl bg-bg-tertiary">
              <div className="h-5 w-5 rounded-full bg-status-error text-white flex items-center justify-center font-heading font-extrabold text-[9px] uppercase">
                {user?.fullName?.charAt(0) || 'A'}
              </div>
              <span className="text-xs font-bold text-text-primary hidden sm:inline">
                {user?.email || user?.fullName || 'Super Admin'}
              </span>
            </div>

            <button
              onClick={() => setShowLogoutModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-status-error hover:bg-status-error/10 cursor-pointer transition-all"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Full Navigation Strip */}
        <nav className="px-6 py-2 border-t border-border-primary/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0',
                    isActive
                      ? 'bg-brand-emerald text-white shadow-subtle'
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
                  )
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-status-error text-white">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>
      </header>

      {/* Admin workspace */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-6">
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

export default AdminLayout;
