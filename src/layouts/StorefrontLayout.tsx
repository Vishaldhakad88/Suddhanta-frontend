import {
  ChevronDown,
  MapPin,
  Menu,
  Phone,
  Search,
  ShoppingCart,
  Truck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { FormEvent, ReactNode, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { logoutUser } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { getHomeRouteForRole } from '../utils/format';

export function StorefrontLayout({ children }: { children: ReactNode }) {
  const { user } = useAppSelector((s) => s.auth);
  const cartItems = useAppSelector((s) => s.cart.items);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const totalCartQty = cartItems.reduce((s, i) => s + i.quantity, 0);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/');
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    navigate(`/products${searchTerm.trim() ? `?search=${encodeURIComponent(searchTerm.trim())}` : ''}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFDF5] text-[#1F2937]">
      {/* Unified Sticky Header (Utility Strip + Main Navbar) */}
      <header className="sticky top-0 z-50 w-full border-b border-[#E5E7EB] bg-white/95 shadow-sm backdrop-blur">
        {/* Top Dark Green Utility Strip */}
        <div className="bg-[#14532D] px-3 py-1.5 text-[11px] font-medium text-emerald-50 sm:px-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-200" />
              <span className="truncate">Garoth, Mandsaur (M.P.)</span>
            </div>
            <div className="hidden items-center gap-2 md:flex">
              <Truck className="h-3.5 w-3.5 text-emerald-200" />
              <span>Fresh Dairy Products | Home Delivery &amp; Shop Pickup</span>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <a href="tel:7693945313" className="inline-flex items-center gap-1 hover:text-white">
                <Phone className="h-3 w-3 text-emerald-200" /> +91 7693945313
              </a>
              <span className="hidden text-emerald-300/60 sm:inline">|</span>
              <Link to="/contact" className="hidden hover:text-white sm:inline">Help</Link>
            </div>
          </div>
        </div>

        {/* Main Navigation Bar */}
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="Suddhanta Logo"
              className="h-11 w-11 rounded-lg border border-[#E5E7EB] bg-white object-cover"
            />
            <div>
              <span className="block font-serif text-lg font-bold leading-tight tracking-tight text-[#14532D]">
                SUDDHANTA
              </span>
              <span className="block text-[9px] font-semibold uppercase tracking-[0.16em] text-[#64748B]">
                Milk &amp; Foods • शुद्धता है पहचान
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium lg:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                isActive
                  ? 'border-b-2 border-[#166534] pb-1 font-semibold text-[#166534]'
                  : 'pb-1 text-[#1F2937] hover:text-[#166534]'
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/products"
              className={({ isActive }) =>
                isActive
                  ? 'inline-flex items-center gap-1 border-b-2 border-[#166534] pb-1 font-semibold text-[#166534]'
                  : 'inline-flex items-center gap-1 pb-1 text-[#1F2937] hover:text-[#166534]'
              }
            >
              Products <ChevronDown className="h-3.5 w-3.5" />
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                isActive
                  ? 'border-b-2 border-[#166534] pb-1 font-semibold text-[#166534]'
                  : 'pb-1 text-[#1F2937] hover:text-[#166534]'
              }
            >
              About Us
            </NavLink>
            <NavLink
              to="/plants"
              className={({ isActive }) =>
                isActive
                  ? 'border-b-2 border-[#166534] pb-1 font-semibold text-[#166534]'
                  : 'pb-1 text-[#1F2937] hover:text-[#166534]'
              }
            >
              Our Plants
            </NavLink>
            <NavLink
              to="/shops"
              className={({ isActive }) =>
                isActive
                  ? 'border-b-2 border-[#166534] pb-1 font-semibold text-[#166534]'
                  : 'pb-1 text-[#1F2937] hover:text-[#166534]'
              }
            >
              Our Shops
            </NavLink>
            <NavLink
              to="/contact"
              className={({ isActive }) =>
                isActive
                  ? 'border-b-2 border-[#166534] pb-1 font-semibold text-[#166534]'
                  : 'pb-1 text-[#1F2937] hover:text-[#166534]'
              }
            >
              Contact
            </NavLink>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search Products"
              className="rounded-lg p-2 text-[#1F2937] hover:bg-[#F0FDF4] hover:text-[#166534]"
            >
              <Search className="h-5 w-5" />
            </button>

            {user ? (
              <div className="hidden items-center gap-2 sm:flex">
                {user.role === 'CUSTOMER' ? (
                  <Link
                    to="/account"
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#1F2937] hover:bg-[#F0FDF4]"
                  >
                    <UserIcon className="h-4 w-4 text-[#166534]" />
                    <span>Account</span>
                  </Link>
                ) : (
                  <Link to={getHomeRouteForRole(user.role)} className="btn-primary py-1.5 text-xs">
                    Open ERP Panel
                  </Link>
                )}
                <button onClick={handleLogout} className="text-xs font-medium text-[#64748B] hover:text-red-600">
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-[#1F2937] hover:bg-[#F0FDF4] sm:inline-flex"
              >
                <UserIcon className="h-4 w-4 text-[#166534]" />
                <span>Login</span>
              </Link>
            )}

            <Link
              to="/cart"
              className="relative flex items-center justify-center rounded-lg p-2 text-[#1F2937] hover:bg-[#F0FDF4]"
              aria-label="Shopping Cart"
            >
              <ShoppingCart className="h-5 w-5 text-[#14532D]" />
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#166534] px-1 text-[10px] font-bold text-white">
                {totalCartQty}
              </span>
            </Link>

            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="rounded-lg border border-[#E5E7EB] p-2 lg:hidden"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Expandable Quick Search Bar */}
        {searchOpen && (
          <form onSubmit={handleSearchSubmit} className="border-t border-[#E5E7EB] bg-[#FFFDF5] px-4 py-2.5">
            <div className="mx-auto flex max-w-3xl gap-2">
              <input
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Fresh Milk, Curd, Paneer, Bilona Ghee, Butter, Lassi, Sweets..."
                className="input-field"
              />
              <button type="submit" className="btn-primary">Search</button>
            </div>
          </form>
        )}

        {/* Mobile Drawer */}
        {menuOpen && (
          <div className="border-t border-[#E5E7EB] bg-white px-4 py-3 lg:hidden">
            <div className="flex flex-col space-y-2 text-sm font-medium">
              <Link to="/" onClick={() => setMenuOpen(false)} className="py-1.5 text-[#1F2937]">Home</Link>
              <Link to="/products" onClick={() => setMenuOpen(false)} className="py-1.5 text-[#1F2937]">Products</Link>
              <Link to="/about" onClick={() => setMenuOpen(false)} className="py-1.5 text-[#1F2937]">About Us</Link>
              <Link to="/plants" onClick={() => setMenuOpen(false)} className="py-1.5 text-[#1F2937]">Our Plants</Link>
              <Link to="/shops" onClick={() => setMenuOpen(false)} className="py-1.5 text-[#1F2937]">Our Shops</Link>
              <Link to="/contact" onClick={() => setMenuOpen(false)} className="py-1.5 text-[#1F2937]">Contact</Link>
              <hr className="border-[#E5E7EB]" />
              {user ? (
                <>
                  <Link
                    to={user.role === 'CUSTOMER' ? '/account' : getHomeRouteForRole(user.role)}
                    onClick={() => setMenuOpen(false)}
                    className="py-1.5 font-semibold text-[#166534]"
                  >
                    {user.role === 'CUSTOMER' ? 'My Account & Orders' : 'Open ERP Dashboard'}
                  </Link>
                  <button onClick={handleLogout} className="py-1.5 text-left text-red-600">
                    Logout
                  </button>
                </>
              ) : (
                <div className="flex gap-2 pt-1">
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="btn-secondary flex-1">Login</Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="btn-primary flex-1">Register</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-[#E5E7EB] bg-[#14532D] text-emerald-100">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              <img src="/logo.jpg" alt="Suddhanta Dairy" className="h-10 w-10 rounded-lg bg-white object-cover" />
              <div>
                <span className="block font-serif text-base font-bold tracking-wide">SUDDHANTA</span>
                <span className="block text-[10px] text-emerald-200">सुधांता - जहां शुद्धता है पहचान</span>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-emerald-200">
              SUDDHANTA MILK &amp; FOODS — Pure, lab-tested farm milk, malai paneer, bilona ghee, and traditional sweets delivered fresh from our dairy plant.
            </p>
            <div className="mt-3 space-y-1 text-xs text-emerald-100">
              <p>Founder &amp; CEO: Ratnesh Gurjar</p>
              <p>Ph: +91 7693945313, 8435324237</p>
              <p>Email: suddhanta9@gmail.com</p>
              <p>Instagram: @suddhanta_milk_foods</p>
              <p>Plant: Sathkehda Road, Barkheda Ganagsa, Tehsil Garoth, Dist - Mandsaur, M.P. - 458880</p>
            </div>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Shop Categories</h4>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li><Link to="/products?section=FRESH_MILK" className="hover:text-white">Fresh Cow &amp; Buffalo Milk</Link></li>
              <li><Link to="/products?section=GHEE_PANEER" className="hover:text-white">Malai Paneer &amp; Pure Ghee</Link></li>
              <li><Link to="/products?section=CURD_LASSI" className="hover:text-white">Matka Curd, Chhach &amp; Lassi</Link></li>
              <li><Link to="/products?section=SWEETS" className="hover:text-white">Traditional Mithai</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Company &amp; Outlets</h4>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li><Link to="/about" className="hover:text-white">About Suddhanta Dairy</Link></li>
              <li><Link to="/plants" className="hover:text-white">Our Dairy Plants</Link></li>
              <li><Link to="/shops" className="hover:text-white">Our Retail Shops</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Staff &amp; ERP Portals</h4>
            <p className="mt-3 text-xs text-emerald-200">Central Admin, Plant, Shop POS, and Delivery access:</p>
            <Link to="/login" className="mt-2 inline-block rounded bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25">
              Staff / Partner Login
            </Link>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-emerald-200">
          © {new Date().getFullYear()} Suddhanta Milk &amp; Foods. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
