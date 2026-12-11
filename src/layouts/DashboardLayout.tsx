import {
  Bell,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { ReactNode, useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import { api } from '../services/api';
import { logoutUser } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { formatDateTime } from '../utils/format';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  navItems: NavItem[];
  children: ReactNode;
}

export function DashboardLayout({ title, subtitle, navItems, children }: DashboardLayoutProps) {
  useSocket();
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Array<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data.notifications || []);
      setUnreadCount(res.data.data.unreadCount || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/login');
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    loadNotifications();
  };

  const locationLabel = user?.shop?.name
    ? `Shop: ${user.shop.name}`
    : user?.plant?.name
    ? `Plant: ${user.plant.name}`
    : 'Central Organization';

  return (
    <div className="flex min-h-screen bg-[#FFFDF5]">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col border-r border-[#E5E7EB] bg-[#14532D] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:self-start lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="Suddhanta Dairy"
              className="h-9 w-9 rounded-lg bg-white object-cover"
            />
            <div>
              <p className="text-sm font-bold tracking-wide text-white">SUDDHANTA</p>
              <p className="text-[10px] font-medium uppercase tracking-widest text-emerald-200">
                Dairy ERP
              </p>
            </div>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-emerald-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="shrink-0 border-b border-white/10 px-4 py-3">
          <p className="truncate text-xs font-medium text-emerald-200">{user?.role?.replace(/_/g, ' ')}</p>
          <p className="truncate text-xs text-white/80">{locationLabel}</p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-emerald-100 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-emerald-100 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5E7EB] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#E5E7EB] p-2 text-[#1F2937] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-[#1F2937] sm:text-lg">{title}</h1>
              {subtitle && <p className="hidden truncate text-xs text-[#64748B] sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  if (!notifOpen) loadNotifications();
                }}
                className="relative rounded-lg border border-[#E5E7EB] p-2 text-[#64748B] hover:bg-[#F0FDF4] hover:text-[#166534]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="card absolute right-0 mt-2 w-80 overflow-hidden bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3.5 py-2.5">
                    <span className="text-xs font-semibold uppercase text-[#64748B]">Notifications</span>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-xs font-medium text-[#166534] hover:underline">
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-[#64748B]">No notifications yet</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n._id} className={`p-3 text-xs ${n.isRead ? 'bg-white' : 'bg-[#F0FDF4]'}`}>
                          <p className="font-semibold text-[#1F2937]">{n.title}</p>
                          <p className="mt-0.5 text-[#64748B]">{n.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-[#1F2937]">{user?.name}</p>
              <p className="text-[11px] text-[#64748B]">{user?.email}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
