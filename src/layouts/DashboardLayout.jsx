import {
  AlertCircle,
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  Download,
  Home,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import { api, getApiErrorMessage } from '../services/api';
import { exitLocationView, logoutUser } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { addToast } from '../store/uiSlice';
import { formatDateTime, formatINR } from '../utils/format';
import { enablePushNotifications, isPushSupported } from '../utils/pushNotifications';

const TILE_GRADIENTS = [
  'from-[#166534] to-[#134E2A]',
  'from-[#D99B16] to-[#B45309]',
  'from-[#0D9488] to-[#0F766E]',
  'from-[#2563EB] to-[#1D4ED8]',
];

export function DashboardLayout({ title, subtitle, navItems, children }) {
  useSocket();
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [openOrdersCount, setOpenOrdersCount] = useState(0);
  const [incomingOrder, setIncomingOrder] = useState(null);
  const [acceptingIncoming, setAcceptingIncoming] = useState(false);
  const [moduleQuery, setModuleQuery] = useState('');
  const [canInstall, setCanInstall] = useState(() => Boolean(window.__sdInstallPrompt));
  const [pushEnabled, setPushEnabled] = useState(
    () => isPushSupported() && Notification.permission === 'granted'
  );
  const [pushBusy, setPushBusy] = useState(false);
  const desktopNotifRef = useRef(null);
  const mobileNotifBtnRef = useRef(null);
  const mobileNotifSheetRef = useRef(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutsideClick = (event) => {
      const target = event.target;
      if (
        desktopNotifRef.current?.contains(target) ||
        mobileNotifBtnRef.current?.contains(target) ||
        mobileNotifSheetRef.current?.contains(target)
      ) {
        return;
      }
      setNotifOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  useEffect(() => {
    const onReady = () => setCanInstall(Boolean(window.__sdInstallPrompt));
    window.addEventListener('sd-install-ready', onReady);
    return () => window.removeEventListener('sd-install-ready', onReady);
  }, []);

  const handleInstallApp = async () => {
    const promptEvent = window.__sdInstallPrompt;
    if (!promptEvent) return;
    promptEvent.prompt();
    await promptEvent.userChoice.catch(() => {});
    window.__sdInstallPrompt = null;
    setCanInstall(false);
  };

  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      await enablePushNotifications();
      setPushEnabled(true);
      dispatch(addToast({ type: 'success', message: 'Push notifications enabled on this device!' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: err.message || 'Could not enable notifications.' }));
    } finally {
      setPushBusy(false);
    }
  };

  const ordersRoute = useMemo(() => {
    if (user?.role === 'SUPER_ADMIN') return '/admin/orders';
    if (user?.role === 'PLANT_ADMIN' || user?.role === 'PLANT_STAFF') return '/plant/orders';
    if (user?.role === 'SHOP_ADMIN' || user?.role === 'SHOP_STAFF') return '/shop/orders';
    if (user?.role === 'DELIVERY_BOY') return '/delivery';
    return '/';
  }, [user?.role]);

  const isLocationOrderViewer = ['PLANT_ADMIN', 'PLANT_STAFF', 'SHOP_ADMIN', 'SHOP_STAFF'].includes(user?.role);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data.notifications || []);
      setUnreadCount(res.data.data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, []);

  const loadOpenPoolCount = useCallback(async () => {
    if (!isLocationOrderViewer) return;
    try {
      const res = await api.get('/orders/shop?scope=open&limit=1');
      setOpenOrdersCount(res.data.meta?.total ?? (res.data.data || []).length);
    } catch {
      // ignore
    }
  }, [isLocationOrderViewer]);

  useEffect(() => {
    loadNotifications();
    loadOpenPoolCount();
  }, [loadNotifications, loadOpenPoolCount]);

  useEffect(() => {
    const onOrderUpdate = () => {
      loadNotifications();
      loadOpenPoolCount();
    };
    const onNewOrder = (event) => {
      if (isLocationOrderViewer && event?.detail?.orderId) {
        setIncomingOrder(event.detail);
      }
      loadNotifications();
      loadOpenPoolCount();
    };
    const onOrderClaimed = (event) => {
      const claimedId = event?.detail?.orderId;
      if (claimedId) {
        setIncomingOrder((prev) => (prev && String(prev.orderId) === String(claimedId) ? null : prev));
      }
      loadOpenPoolCount();
    };
    window.addEventListener('suddhanta:order-updated', onOrderUpdate);
    window.addEventListener('suddhanta:new-online-order', onNewOrder);
    window.addEventListener('suddhanta:order-claimed', onOrderClaimed);
    return () => {
      window.removeEventListener('suddhanta:order-updated', onOrderUpdate);
      window.removeEventListener('suddhanta:new-online-order', onNewOrder);
      window.removeEventListener('suddhanta:order-claimed', onOrderClaimed);
    };
  }, [isLocationOrderViewer, loadNotifications, loadOpenPoolCount]);

  const handleAcceptIncomingOrder = async () => {
    if (!incomingOrder?.orderId || acceptingIncoming) return;
    setAcceptingIncoming(true);
    try {
      await api.post(`/orders/${incomingOrder.orderId}/respond`, { action: 'ACCEPT' });
      dispatch(addToast({ type: 'success', message: `Order ${incomingOrder.orderNumber} accepted & stock reserved!` }));
      setIncomingOrder(null);
      loadOpenPoolCount();
      window.dispatchEvent(new CustomEvent('suddhanta:order-updated'));
      navigate(ordersRoute);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setAcceptingIncoming(false);
    }
  };

  const handleNotificationClick = (notif) => {
    setNotifOpen(false);
    if (notif?.referenceType === 'ORDER' || notif?.type === 'ORDER') {
      navigate(ordersRoute);
    }
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/login');
  };

  const handleExitLocation = async () => {
    try {
      await dispatch(exitLocationView()).unwrap();
      dispatch(addToast({ type: 'success', message: 'Returned to Super Admin panel' }));
      navigate('/admin/locations');
    } catch (err) {
      dispatch(addToast({ type: 'error', message: String(err || 'Failed to return to Super Admin') }));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      loadNotifications();
    } catch {
      // ignore notification error
    }
  };

  const visibleNavItems = useMemo(
    () => navItems.filter((item) => !item.roles || item.roles.includes(user?.role)),
    [navItems, user?.role]
  );

  const locationLabel = user?.shop?.name
    ? `Shop: ${user.shop.name}`
    : user?.plant?.name
    ? `Plant: ${user.plant.name}`
    : 'Central Organization';

  const quickShortcuts = useMemo(() => visibleNavItems.slice(0, 4), [visibleNavItems]);
  const filteredNavItems = useMemo(() => {
    const q = moduleQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleNavItems.filter((item) => item.label.toLowerCase().includes(q));
  }, [moduleQuery, visibleNavItems]);

  const homePath = visibleNavItems[0]?.to || '/';

  return (
    <div className="flex min-h-screen bg-[#F3F5F8]">
      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/20 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar (Desktop Sticky + Mobile Slide Drawer) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col bg-[#134E2A] text-white transition-transform duration-200 lg:sticky lg:top-0 lg:self-start lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link to="/" className="flex items-center">
            <img
              src="/logo.png"
              alt="Suddhanta Dairy"
              className="h-10 w-auto rounded-xl bg-white/95 px-2 py-1 object-contain"
            />
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="shrink-0 border-b border-white/10 px-4 py-3">
          <p className="truncate text-xs font-bold text-[#F5B82E]">
            {user?.role?.replace(/_/g, ' ')}
          </p>
          <p className="truncate text-xs text-emerald-100/80">{locationLabel}</p>
        </div>

        <nav className="sidebar-scroll min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-white text-[#134E2A] font-bold shadow-sm'
                    : 'text-emerald-100 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-white/10 p-3">
          {user?.isImpersonating && (
            <button
              type="button"
              onClick={handleExitLocation}
              className="flex w-full items-center gap-2.5 rounded-xl bg-[#F5B82E] px-3 py-2 text-xs font-bold text-[#0F3D21] shadow-sm hover:bg-amber-300"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Super Admin</span>
            </button>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-emerald-100 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop Header */}
        <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b border-[#E5E7EB] bg-white px-6 lg:flex">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold text-[#111827]">{title}</h1>
            {subtitle && <p className="truncate text-xs text-[#64748B]">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-3">
            {user?.isImpersonating && (
              <button
                type="button"
                onClick={handleExitLocation}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Super Admin</span>
              </button>
            )}
            {canInstall && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#134E2A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0F3D21]"
              >
                <Download className="h-3.5 w-3.5 text-[#F5B82E]" />
                <span>Install App</span>
              </button>
            )}

            <div ref={desktopNotifRef} className="relative">
              <button
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  if (!notifOpen) loadNotifications();
                }}
                className="relative rounded-full border border-[#E5E7EB] bg-[#F8FAFC] p-2 text-[#475569] hover:bg-[#F0FDF4] hover:text-[#134E2A]"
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
                    <span className="text-xs font-bold uppercase text-[#64748B]">Notifications</span>
                    <div className="flex items-center gap-2">
                      {isPushSupported() && !pushEnabled && (
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={handleEnablePush}
                          className="inline-flex items-center gap-1 rounded-md bg-[#F0FDF4] px-2 py-1 text-[11px] font-bold text-[#134E2A] hover:bg-[#DCFCE7]"
                        >
                          <BellRing className="h-3 w-3" />
                          {pushBusy ? 'Enabling...' : 'Enable Push'}
                        </button>
                      )}
                      {unreadCount > 0 && (
                        <button onClick={markAllRead} className="text-xs font-semibold text-[#134E2A] hover:underline">
                          Mark all read
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-[#64748B]">No notifications yet</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => handleNotificationClick(n)}
                          className={`block w-full p-3 text-left text-xs transition hover:bg-emerald-50/70 ${n.isRead ? 'bg-white' : 'bg-[#F0FDF4]'}`}
                        >
                          <p className="font-semibold text-[#1F2937]">{n.title}</p>
                          <p className="mt-0.5 text-[#64748B]">{n.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F8FAFC] py-1 pl-1.5 pr-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#134E2A] text-xs font-bold text-[#F5B82E]">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#1F2937]">{user?.name}</p>
                <p className="text-[10px] text-[#64748B]">{user?.role?.replace(/_/g, ' ')}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Super-App Header (Scenic Green Theme matching Reference) */}
        <header className="relative z-30 rounded-b-3xl bg-gradient-to-br from-[#134E2A] via-[#166534] to-[#0F3D21] px-4 pb-4 pt-3 text-white shadow-md lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open Menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-[#F5B82E]">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{locationLabel}</span>
                </div>
                <h1 className="truncate text-base font-extrabold leading-tight text-white">
                  {title}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {user?.isImpersonating && (
                <button
                  type="button"
                  onClick={handleExitLocation}
                  className="flex h-9 items-center gap-1 rounded-full bg-[#F5B82E] px-2.5 text-[11px] font-extrabold text-[#0F3D21] shadow-sm"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </button>
              )}
              {canInstall && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  aria-label="Install App"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5B82E] text-[#0F3D21] shadow-sm"
                >
                  <Download className="h-4 w-4" />
                </button>
              )}
              <button
                ref={mobileNotifBtnRef}
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  if (!notifOpen) loadNotifications();
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5B82E] px-1 text-[10px] font-extrabold text-[#0F3D21]">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* White Pill Search / Quick Jump Bar */}
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              value={moduleQuery}
              onChange={(e) => setModuleQuery(e.target.value)}
              placeholder="Search modules, orders, gala, stock..."
              className="w-full rounded-full bg-white py-2 pl-10 pr-4 text-xs font-medium text-[#1F2937] placeholder-[#64748B] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#F5B82E]"
            />
            {filteredNavItems.length > 0 && (
              <div className="absolute left-0 right-0 top-11 z-40 max-h-56 divide-y divide-[#E5E7EB] overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white text-[#1F2937] shadow-xl">
                {filteredNavItems.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      setModuleQuery('');
                      navigate(item.to);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-[#F0FDF4]"
                  >
                    <span className="text-[#134E2A]">{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Mobile Notification Sheet */}
        {notifOpen && (
          <div ref={mobileNotifSheetRef} className="fixed inset-x-3 top-28 z-50 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-2xl lg:hidden">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
              <span className="text-xs font-bold uppercase text-[#64748B]">Notifications</span>
              <div className="flex items-center gap-2">
                {isPushSupported() && !pushEnabled && (
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={handleEnablePush}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-1 text-[11px] font-bold text-[#134E2A]"
                  >
                    <BellRing className="h-3 w-3" />
                    {pushBusy ? 'Enabling...' : 'Enable Push'}
                  </button>
                )}
                {unreadCount > 0 && (
                  <button onClick={markAllRead} className="text-xs font-bold text-[#134E2A]">
                    Mark read
                  </button>
                )}
                <button onClick={() => setNotifOpen(false)} className="rounded-full p-1 text-[#64748B]">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="p-5 text-center text-xs text-[#64748B]">No notifications yet</p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n._id}
                    type="button"
                    onClick={() => handleNotificationClick(n)}
                    className={`block w-full p-3 text-left text-xs transition hover:bg-emerald-50/70 ${n.isRead ? 'bg-white' : 'bg-[#F0FDF4]'}`}
                  >
                    <p className="font-bold text-[#1F2937]">{n.title}</p>
                    <p className="mt-0.5 text-[#64748B]">{n.message}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* Mobile Colored Quick-Action Row (5-icon Super-App Strip) */}
        <div className="px-3 pt-3 lg:hidden">
          <div className="grid grid-cols-5 gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-2.5 shadow-sm">
            {quickShortcuts.map((item, idx) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="flex flex-col items-center gap-1 text-center"
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${
                    TILE_GRADIENTS[idx % TILE_GRADIENTS.length]
                  } text-white shadow-sm`}
                >
                  {item.icon}
                </div>
                <span className="line-clamp-1 text-[10px] font-semibold text-[#1F2937]">
                  {item.label.split(' ')[0]}
                </span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setLauncherOpen(true)}
              className="flex flex-col items-center gap-1 text-center"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F0FDF4] text-[#134E2A] border border-[#134E2A]/20">
                <LayoutGrid className="h-4 w-4" />
              </div>
              <span className="text-[10px] font-bold text-[#134E2A]">All</span>
            </button>
          </div>
        </div>

        <main className="flex-1 p-3 pb-24 sm:p-6 lg:pb-6">
          {isLocationOrderViewer && openOrdersCount > 0 && location.pathname !== ordersRoute && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-sm">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  {openOrdersCount} New Online Order{openOrdersCount > 1 ? 's' : ''} available in the Open Pool — accept now to fulfill!
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate(ordersRoute)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166534]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Open Online Orders
              </button>
            </div>
          )}
          {children}
        </main>

        {/* Live Incoming Online Order Popup (Shop & Plant Panels) */}
        {incomingOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-700">New Online Order</p>
                    <h3 className="font-mono text-lg font-extrabold text-[#14532D]">{incomingOrder.orderNumber}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIncomingOrder(null)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-1 rounded-xl bg-[#FFFDF5] p-3 text-sm border border-[#E5E7EB]">
                <p>
                  Order Amount: <strong className="text-[#14532D]">{formatINR(incomingOrder.totalAmount)}</strong>
                </p>
                <p className="text-xs text-[#64748B]">
                  Type: <strong>{incomingOrder.fulfillmentType}</strong>
                </p>
                <p className="text-xs text-[#64748B]">
                  The first Plant or Shop to accept will reserve stock; order status remains visible on all other panels.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIncomingOrder(null);
                    navigate(ordersRoute);
                  }}
                  className="btn-secondary text-xs"
                >
                  Open Orders Page
                </button>
                <button
                  type="button"
                  disabled={acceptingIncoming}
                  onClick={handleAcceptIncomingOrder}
                  className="btn-primary text-xs"
                >
                  <Check className="h-4 w-4" />
                  {acceptingIncoming ? 'Accepting...' : 'Accept Order Now'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile "All Modules" App Launcher Sheet */}
      {launcherOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-900/20 backdrop-blur-[2px] lg:hidden">
          <div className="max-h-[82vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#111827]">Service Shortcuts</h3>
                <p className="text-xs text-[#64748B]">{user?.role?.replace(/_/g, ' ')} • {locationLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setLauncherOpen(false)}
                className="rounded-full bg-[#F3F5F8] p-2 text-[#64748B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {visibleNavItems.map((item, idx) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setLauncherOpen(false)}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition ${
                      isActive
                        ? 'border-[#134E2A] bg-[#F0FDF4] text-[#134E2A]'
                        : 'border-[#E5E7EB] bg-[#FAF8F2] text-[#1F2937]'
                    }`
                  }
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${
                      TILE_GRADIENTS[idx % TILE_GRADIENTS.length]
                    } text-white shadow-sm`}
                  >
                    {item.icon}
                  </div>
                  <span className="line-clamp-2 text-[11px] font-semibold leading-tight">
                    {item.label}
                  </span>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Native-App Bottom Navigation Bar */}
      <nav
        aria-label="Panel Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E7EB] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          <NavLink
            to={homePath}
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                isActive ? 'text-[#134E2A]' : 'text-[#64748B]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div className={`rounded-xl px-2.5 py-1 ${isActive ? 'bg-[#F0FDF4]' : ''}`}>
                  <Home className="h-5 w-5" />
                </div>
                <span>Home</span>
              </>
            )}
          </NavLink>

          <button
            type="button"
            onClick={() => setLauncherOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#64748B]"
          >
            <div className="rounded-xl px-2.5 py-1">
              <LayoutGrid className="h-5 w-5" />
            </div>
            <span>Modules</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNotifOpen(!notifOpen);
              if (!notifOpen) loadNotifications();
            }}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#64748B]"
          >
            <div className="relative rounded-xl px-2.5 py-1">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            <span>Alerts</span>
          </button>

          <Link
            to="/"
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#64748B]"
          >
            <div className="rounded-xl px-2.5 py-1">
              <Store className="h-5 w-5" />
            </div>
            <span>Store</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-red-600"
          >
            <div className="rounded-xl px-2.5 py-1">
              <LogOut className="h-5 w-5" />
            </div>
            <span>Logout</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
