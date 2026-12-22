import { Bell, BellRing, ChevronRight, Download, Home, LayoutGrid, Menu, Phone, Search, ShoppingBag, ShoppingCart, Store, User as UserIcon, X, } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { logoutUser } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { addToast } from '../store/uiSlice';
import { formatINR, getHomeRouteForRole } from '../utils/format';
import { enablePushNotifications, isPushSupported } from '../utils/pushNotifications';
export function StorefrontLayout({ children }) {
    const { user } = useAppSelector((s) => s.auth);
    const cartItems = useAppSelector((s) => s.cart.items);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [canInstall, setCanInstall] = useState(() => Boolean(window.__sdInstallPrompt));
    const [pushEnabled, setPushEnabled] = useState(() => isPushSupported() && Notification.permission === 'granted');
    const [pushBusy, setPushBusy] = useState(false);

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
        if (!user) {
            dispatch(addToast({ type: 'info', message: 'Please login to enable order notifications.' }));
            navigate('/login');
            return;
        }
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
    const totalCartQty = cartItems.reduce((s, i) => s + i.quantity, 0);
    const totalCartAmount = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);
    const isCartOrCheckout = location.pathname.startsWith('/cart') || location.pathname.startsWith('/checkout');
    const handleLogout = async () => {
        await dispatch(logoutUser());
        setMenuOpen(false);
        navigate('/');
    };
    const handleSearchSubmit = (e) => {
        e.preventDefault();
        navigate(`/products${searchTerm.trim() ? `?search=${encodeURIComponent(searchTerm.trim())}` : ''}`);
    };
    const accountTarget = user
        ? user.role === 'CUSTOMER'
            ? '/account'
            : getHomeRouteForRole(user.role)
        : '/login';
    return (<div className="flex min-h-screen flex-col bg-[#FAF8F2] text-[#1F2937]">
      {/* Deep Forest Green App & E-commerce Header (Logo Theme) */}
      <header className="sticky top-0 z-40 w-full bg-[#134E2A] text-white shadow-md">
        {/* Main Header Row */}
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2.5 sm:px-6 lg:h-16 lg:py-0">
          {/* Brand Logo (no extra text beside logo) */}
          <Link to="/" className="flex min-w-0 shrink items-center">
            <img src="/logo.png" alt="Suddhanta" className="h-8 w-auto rounded-xl bg-white/95 px-2 py-1 object-contain shadow-sm sm:h-11"/>
          </Link>

          {/* Desktop Integrated Pill Search Bar */}
          <form onSubmit={handleSearchSubmit} className="hidden max-w-md flex-1 items-center lg:flex">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"/>
              <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search Milk, Paneer, Bilona Ghee, Curd, Sweets..." className="w-full rounded-full border-0 bg-white py-2 pl-10 pr-20 text-sm text-[#1F2937] placeholder-[#64748B] shadow-inner focus:outline-none focus:ring-2 focus:ring-[#F5B82E]"/>
              <button type="submit" className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-[#F5B82E] px-3.5 py-1 text-xs font-bold text-[#0F3D21] transition hover:bg-[#D99B16]">
                Search
              </button>
            </div>
          </form>

          {/* Desktop Navigation Links */}
          <nav className="hidden items-center gap-5 text-sm font-medium lg:flex">
            <NavLink to="/products" className={({ isActive }) => isActive ? 'font-bold text-[#F5B82E]' : 'text-emerald-50 hover:text-[#F5B82E]'}>
              Catalog
            </NavLink>
            <NavLink to="/shops" className={({ isActive }) => isActive ? 'font-bold text-[#F5B82E]' : 'text-emerald-50 hover:text-[#F5B82E]'}>
              Outlets
            </NavLink>
            <NavLink to="/plants" className={({ isActive }) => isActive ? 'font-bold text-[#F5B82E]' : 'text-emerald-50 hover:text-[#F5B82E]'}>
              Dairy Plant
            </NavLink>
            <NavLink to="/about" className={({ isActive }) => isActive ? 'font-bold text-[#F5B82E]' : 'text-emerald-50 hover:text-[#F5B82E]'}>
              About
            </NavLink>
            <NavLink to="/contact" className={({ isActive }) => isActive ? 'font-bold text-[#F5B82E]' : 'text-emerald-50 hover:text-[#F5B82E]'}>
              Contact
            </NavLink>
          </nav>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            {canInstall && (
              <button
                type="button"
                onClick={handleInstallApp}
                title="Install Suddhanta App"
                className="hidden items-center gap-1.5 rounded-full border border-[#F5B82E]/70 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-[#F5B82E] transition hover:bg-white/20 sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install App</span>
              </button>
            )}

            {isPushSupported() && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleEnablePush}
                aria-label="Enable Notifications"
                title={pushEnabled ? 'Notifications Active' : 'Enable Push Notifications'}
                className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                  pushEnabled
                    ? 'bg-[#F5B82E]/20 text-[#F5B82E]'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {pushEnabled ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              </button>
            )}
            {user ? (<div className="hidden items-center gap-2 sm:flex">
                {user.role === 'CUSTOMER' ? (<Link to="/account" className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20">
                    <UserIcon className="h-3.5 w-3.5 text-[#F5B82E]"/>
                    <span>Account</span>
                  </Link>) : (<Link to={getHomeRouteForRole(user.role)} className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25">
                    ERP Panel
                  </Link>)}
                <button onClick={handleLogout} className="text-xs font-medium text-emerald-100 hover:text-white">
                  Logout
                </button>
              </div>) : (<Link to="/login" className="hidden items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 sm:inline-flex">
                <UserIcon className="h-3.5 w-3.5 text-[#F5B82E]"/>
                <span>Login</span>
              </Link>)}

            {/* Desktop Golden Cart Pill */}
            <Link to="/cart" className="hidden items-center gap-2 rounded-full bg-[#F5B82E] px-4 py-1.5 text-xs font-bold text-[#0F3D21] shadow-sm transition hover:bg-[#D99B16] sm:inline-flex" aria-label="Shopping Cart">
              <ShoppingCart className="h-4 w-4"/>
              {totalCartQty > 0 ? (<span>
                  {totalCartQty} • {formatINR(totalCartAmount)}
                </span>) : (<span>Cart (0)</span>)}
            </Link>

            {/* Mobile Quick Account, Cart Icon + Menu */}
            {user?.role === 'CUSTOMER' && (
              <Link to="/account" aria-label="My Account & Password" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white sm:hidden">
                <UserIcon className="h-4 w-4 text-[#F5B82E]"/>
              </Link>
            )}
            <Link to="/cart" aria-label="Cart" className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white sm:hidden">
              <ShoppingCart className="h-4 w-4"/>
              {totalCartQty > 0 && (<span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5B82E] px-1 text-[10px] font-extrabold text-[#0F3D21]">
                  {totalCartQty}
                </span>)}
            </Link>

            <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle Menu" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white lg:hidden">
              {menuOpen ? <X className="h-4 w-4"/> : <Menu className="h-4 w-4"/>}
            </button>
          </div>
        </div>

        {/* Mobile App White Pill Search Bar inside Dark Green Header */}
        <div className="px-3 pb-3 pt-0.5 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#64748B]"/>
            <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder='Search "A2 Milk", "Paneer", "Bilona Ghee"...' className="w-full rounded-full bg-white py-2 pl-10 pr-16 text-xs text-[#1F2937] placeholder-[#64748B] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#F5B82E]"/>
            <button type="submit" className="absolute right-1 rounded-full bg-[#F5B82E] px-3 py-1 text-[11px] font-bold text-[#0F3D21]">
              Search
            </button>
          </form>
        </div>

        {/* Mobile Slide-Down Drawer */}
        {menuOpen && (<div className="border-t border-white/10 bg-white px-4 py-3 text-[#1F2937] shadow-lg lg:hidden">
            <div className="flex flex-col space-y-1 text-sm font-medium">
              <Link to="/" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F0FDF4]">
                Home
              </Link>
              <Link to="/products" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F0FDF4]">
                All Dairy Products
              </Link>
              <Link to="/shops" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F0FDF4]">
                Our Retail Outlets
              </Link>
              <Link to="/plants" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F0FDF4]">
                Our Dairy Plant
              </Link>
              <Link to="/about" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F0FDF4]">
                About Us
              </Link>
              <Link to="/contact" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 hover:bg-[#F0FDF4]">
                Contact &amp; Support
              </Link>
              <hr className="my-2 border-[#E5E7EB]"/>
              {canInstall && (
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); handleInstallApp(); }}
                  className="flex items-center gap-2 rounded-lg bg-[#F0FDF4] px-3 py-2 text-left font-bold text-[#134E2A]"
                >
                  <Download className="h-4 w-4" /> Install Suddhanta App
                </button>
              )}
              {isPushSupported() && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => { setMenuOpen(false); handleEnablePush(); }}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-[#134E2A] hover:bg-[#F0FDF4]"
                >
                  {pushEnabled ? <BellRing className="h-4 w-4 text-emerald-600" /> : <Bell className="h-4 w-4" />}
                  {pushEnabled ? 'Push Notifications Active' : pushBusy ? 'Enabling Alerts...' : 'Enable Push Alerts'}
                </button>
              )}
              {user ? (<>
                  <Link to={accountTarget} onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2 font-semibold text-[#134E2A] hover:bg-[#F0FDF4]">
                    {user.role === 'CUSTOMER' ? 'My Account, Orders & Password' : 'Open ERP Dashboard'}
                  </Link>
                  <button onClick={handleLogout} className="rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50">
                    Logout
                  </button>
                </>) : (<div className="flex gap-2 pt-1">
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="btn-secondary flex-1 text-xs">
                    Login
                  </Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="btn-primary flex-1 text-xs">
                    Register
                  </Link>
                </div>)}
            </div>
          </div>)}
      </header>

      <main className="flex-1 pb-28 lg:pb-0">{children}</main>

      {/* Mobile Floating "View Cart" Bar */}
      {totalCartQty > 0 && !isCartOrCheckout && (<div className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 right-3 z-40 lg:hidden">
          <Link to="/cart" className="flex items-center justify-between rounded-2xl bg-[#134E2A] px-4 py-3 text-white shadow-xl shadow-emerald-950/30 active:scale-[0.99]">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5B82E] text-[#0F3D21]">
                <ShoppingBag className="h-4 w-4"/>
              </div>
              <div>
                <p className="text-xs font-bold leading-tight">
                  {totalCartQty} {totalCartQty === 1 ? 'Item' : 'Items'} in Cart
                </p>
                <p className="text-[11px] font-medium text-emerald-100">
                  {formatINR(totalCartAmount)} • Fresh Delivery
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#F5B82E] px-3 py-1.5 text-xs font-bold text-[#0F3D21]">
              View Cart <ChevronRight className="h-3.5 w-3.5"/>
            </span>
          </Link>
        </div>)}

      {/* Mobile Native-App Bottom Tab Navigation (5 tabs like reference) */}
      <nav aria-label="Mobile Navigation" className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E7EB] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="grid h-16 grid-cols-5 items-center">
          <NavLink to="/" end className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${isActive ? 'text-[#134E2A]' : 'text-[#64748B]'}`}>
            {({ isActive }) => (<>
                <div className={`rounded-xl px-2.5 py-1 ${isActive ? 'bg-[#F0FDF4]' : ''}`}>
                  <Home className="h-5 w-5"/>
                </div>
                <span>Home</span>
              </>)}
          </NavLink>

          <NavLink to="/products" className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${isActive ? 'text-[#134E2A]' : 'text-[#64748B]'}`}>
            {({ isActive }) => (<>
                <div className={`rounded-xl px-2.5 py-1 ${isActive ? 'bg-[#F0FDF4]' : ''}`}>
                  <LayoutGrid className="h-5 w-5"/>
                </div>
                <span>Categories</span>
              </>)}
          </NavLink>

          <NavLink to="/shops" className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${isActive ? 'text-[#134E2A]' : 'text-[#64748B]'}`}>
            {({ isActive }) => (<>
                <div className={`rounded-xl px-2.5 py-1 ${isActive ? 'bg-[#F0FDF4]' : ''}`}>
                  <Store className="h-5 w-5"/>
                </div>
                <span>Outlets</span>
              </>)}
          </NavLink>

          <NavLink to="/cart" className={({ isActive }) => `relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${isActive ? 'text-[#134E2A]' : 'text-[#64748B]'}`}>
            {({ isActive }) => (<>
                <div className={`relative rounded-xl px-2.5 py-1 ${isActive ? 'bg-[#F0FDF4]' : ''}`}>
                  <ShoppingCart className="h-5 w-5"/>
                  {totalCartQty > 0 && (<span className="absolute right-0.5 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5B82E] px-1 text-[10px] font-extrabold text-[#0F3D21]">
                      {totalCartQty}
                    </span>)}
                </div>
                <span>Cart</span>
              </>)}
          </NavLink>

          <NavLink to={accountTarget} className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition ${isActive ? 'text-[#134E2A]' : 'text-[#64748B]'}`}>
            {({ isActive }) => (<>
                <div className={`rounded-xl px-2.5 py-1 ${isActive ? 'bg-[#F0FDF4]' : ''}`}>
                  <UserIcon className="h-5 w-5"/>
                </div>
                <span>{user ? 'Account' : 'Login'}</span>
              </>)}
          </NavLink>
        </div>
      </nav>

      {/* Footer (Desktop only) */}
      <footer className="hidden border-t border-[#E5E7EB] bg-[#134E2A] text-emerald-100 lg:block">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <div className="flex items-center">
              <img src="/logo.png" alt="Suddhanta Dairy" className="h-12 w-auto rounded-xl bg-white/95 px-2.5 py-1 object-contain"/>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-emerald-100/90">
              SUDDHANTA MILK &amp; FOODS — Pure, lab-tested farm milk, malai paneer, bilona ghee, and traditional sweets delivered fresh from our dairy plant.
            </p>
            <div className="mt-3 space-y-1 text-xs text-emerald-100">
              <p>Founder &amp; CEO: Ratnesh Gurjar</p>
              <p className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-[#F5B82E]"/> +91 7693945313, 8435324237
              </p>
              <p>Email: suddhanta9@gmail.com</p>
              <p>Instagram: @suddhanta_milk_foods</p>
              <p>Plant: Sathkehda Road, Barkheda Ganagsa, Tehsil Garoth, Dist - Mandsaur, M.P. - 458880</p>
            </div>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F5B82E]">Shop Categories</h4>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li><Link to="/products?section=FRESH_MILK" className="hover:text-white">Fresh Cow &amp; Buffalo Milk</Link></li>
              <li><Link to="/products?section=GHEE_PANEER" className="hover:text-white">Malai Paneer &amp; Pure Ghee</Link></li>
              <li><Link to="/products?section=CURD_LASSI" className="hover:text-white">Matka Curd, Chhach &amp; Lassi</Link></li>
              <li><Link to="/products?section=SWEETS" className="hover:text-white">Traditional Mithai</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F5B82E]">Company &amp; Outlets</h4>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li><Link to="/about" className="hover:text-white">About Suddhanta Dairy</Link></li>
              <li><Link to="/plants" className="hover:text-white">Our Dairy Plants</Link></li>
              <li><Link to="/shops" className="hover:text-white">Our Retail Shops</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#F5B82E]">Staff &amp; ERP Portals</h4>
            <p className="mt-3 text-xs text-emerald-100/90">Central Admin, Plant, Shop POS, and Delivery access:</p>
            <Link to="/login" className="mt-2 inline-block rounded-full bg-[#F5B82E] px-4 py-1.5 text-xs font-bold text-[#0F3D21] hover:bg-[#D99B16]">
              Staff / Partner Login
            </Link>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-emerald-100/80">
          © {new Date().getFullYear()} Suddhanta Milk &amp; Foods. All rights reserved.
        </div>
      </footer>
    </div>);
}
