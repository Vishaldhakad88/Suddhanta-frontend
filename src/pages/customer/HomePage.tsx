import {
  ArrowRight,
  Award,
  CheckCircle2,
  Droplets,
  Factory,
  FlaskConical,
  Heart,
  LayoutGrid,
  Leaf,
  MapPin,
  Phone,
  ShieldCheck,
  Sprout,
  Star,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StoreProductCard } from '../../components/customer/StoreProductCard';
import { api } from '../../services/api';
import { Category, Product } from '../../types';

const QUICK_CATEGORIES = [
  { label: 'Milk', img: '/images/products/milk.jpg', query: 'section=FRESH_MILK' },
  { label: 'Curd / Dahi', img: '/images/products/curd.jpg', query: 'search=Curd' },
  { label: 'Paneer', img: '/images/products/paneer.jpg', query: 'search=Paneer' },
  { label: 'Ghee', img: '/images/products/ghee.jpg', query: 'search=Ghee' },
  { label: 'Butter', img: '/images/products/butter.jpg', query: 'search=Butter' },
  { label: 'Lassi', img: '/images/products/lassi.jpg', query: 'search=Lassi' },
  { label: 'Sweets', img: '/images/products/gulab-jamun.jpg', query: 'section=SWEETS' },
];

export function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/catalog/categories?activeOnly=true'),
      api.get('/catalog/products?activeOnly=true&limit=50'),
    ])
      .then(([cRes, pRes]) => {
        setCategories(cRes.data.data || []);
        setProducts(pRes.data.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const bestSellers = products.filter((p) => p.isFeatured).slice(0, 5);
  const freshMilk = products.filter((p) => p.sectionTag === 'FRESH_MILK');
  const gheePaneer = products.filter((p) => p.sectionTag === 'GHEE_PANEER');
  const sweets = products.filter((p) => p.sectionTag === 'SWEETS');

  return (
    <div className="space-y-12 pb-14">
      {/* 1. Full-Bleed Background Video Hero Section (Professional & Mobile Responsive) */}
      <section className="relative isolate overflow-hidden border-b border-[#E5E7EB] bg-[#F5F7F2]">
        {/* Looping Background Dairy Video */}
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/images/hero-dairy.jpg"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover object-center"
        >
          <source src="/videos/hero-dairy.mp4" type="video/mp4" />
        </video>

        {/* Responsive Scrim Overlay so Hero Text stays sharp & readable across Mobile & Desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-[#FFFDF5]/95 via-[#FFFDF5]/85 to-[#FFFDF5]/70 lg:bg-gradient-to-r lg:from-[#FFFDF5]/95 lg:via-[#FFFDF5]/85 lg:to-[#FFFDF5]/25"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex min-h-[440px] flex-col justify-center py-12 sm:min-h-[480px] sm:py-16 lg:min-h-[520px] lg:max-w-2xl">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#166534]/20 bg-white/90 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#14532D] shadow-sm backdrop-blur-sm">
                PURE &bull; FRESH &bull; NATURAL
              </span>

              <div>
                <h1 className="font-serif text-4xl font-bold leading-[1.08] tracking-tight text-[#14532D] drop-shadow-sm sm:text-5xl lg:text-6xl">
                  Suddhanta
                  <br />
                  Dairy
                </h1>
                <p className="mt-2.5 text-xs font-bold tracking-wide text-[#166534] sm:text-sm">
                  सुधांता - जहां शुद्धता है पहचान
                </p>
              </div>

              <p className="max-w-md text-sm font-medium leading-relaxed text-[#1F2937] sm:text-base">
                Fresh and pure dairy products from our own dairy plant, for a healthier tomorrow.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#166534] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#14532D]"
                >
                  Shop Now <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#166534]/30 bg-white/95 px-6 py-3 text-sm font-semibold text-[#14532D] shadow-sm backdrop-blur-sm transition hover:bg-[#F0FDF4]"
                >
                  Our Products
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-semibold text-[#14532D]">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-white/80 px-2.5 py-1 backdrop-blur-sm">
                  <Leaf className="h-4 w-4 text-[#166534]" /> 100% Pure
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-white/80 px-2.5 py-1 backdrop-blur-sm">
                  <FlaskConical className="h-4 w-4 text-[#166534]" /> No Preservatives
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-white/80 px-2.5 py-1 backdrop-blur-sm">
                  <Award className="h-4 w-4 text-[#166534]" /> Quality Assured
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Quick Visual Category Strip (8 Cards matching reference) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {QUICK_CATEGORIES.map((cat) => (
            <Link
              key={cat.label}
              to={`/products?${cat.query}`}
              className="group flex flex-col items-center justify-between rounded-xl border border-[#E5E7EB] bg-white p-3 text-center shadow-sm transition hover:border-[#166534] hover:bg-[#F0FDF4]"
            >
              <div className="flex h-14 w-full items-center justify-center overflow-hidden rounded-lg bg-[#F8F9F7]">
                <img
                  src={cat.img}
                  alt={cat.label}
                  className="h-12 w-12 object-contain transition group-hover:scale-110"
                />
              </div>
              <span className="mt-2 text-xs font-semibold text-[#1F2937]">{cat.label}</span>
            </Link>
          ))}
          <Link
            to="/products"
            className="group flex flex-col items-center justify-center rounded-xl border border-[#E5E7EB] bg-white p-3 text-center shadow-sm transition hover:border-[#166534] hover:bg-[#F0FDF4]"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#166534]">
              <LayoutGrid className="h-6 w-6" />
            </div>
            <span className="mt-2 text-xs font-semibold text-[#14532D]">All Categories</span>
          </Link>
        </div>
      </section>

      {/* 3. Our Best Sellers (5-column grid matching reference) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#1F2937] sm:text-3xl">Our Best Sellers</h2>
            <div className="mt-1 flex items-center gap-3">
              <span className="h-0.5 w-10 bg-[#166534]" />
              <p className="text-xs text-[#64748B]">Most loved dairy products by our customers.</p>
            </div>
          </div>
          <Link to="/products" className="text-xs font-semibold text-[#166534] hover:underline">
            View All Products &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {bestSellers.map((p) => (
              <StoreProductCard key={p._id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Panoramic Banner: From Our Dairy Plant to Your Home */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] shadow-sm">
          <img
            src="/images/plant-banner.jpg"
            alt="From Our Dairy Plant to Your Home"
            className="h-64 w-full object-cover sm:h-72"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white/85 via-white/90 to-white/40 sm:via-white/85" />
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <h2 className="font-serif text-2xl font-bold leading-snug text-[#14532D] sm:text-3xl">
              From Our Dairy Plant
              <br />
              to Your Home
            </h2>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-6 sm:gap-10">
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#166534] shadow-sm">
                  <Factory className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-[#1F2937]">Our Own Plant</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#166534] shadow-sm">
                  <Leaf className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-[#1F2937]">Hygienic Process</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#166534] shadow-sm">
                  <Truck className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold text-[#1F2937]">Fresh Delivery</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Why Choose Suddhanta Dairy? (4-column strip matching reference) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <h2 className="font-serif text-2xl font-bold text-[#1F2937] sm:text-3xl">
          Why Choose Suddhanta Dairy?
        </h2>
        <div className="mt-6 grid grid-cols-2 divide-y divide-[#E5E7EB] rounded-2xl border border-[#E5E7EB] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="flex flex-col items-center p-6 text-center">
            <Leaf className="h-7 w-7 text-[#166534]" />
            <h3 className="mt-3 text-sm font-bold text-[#1F2937]">Pure &amp; Fresh</h3>
            <p className="mt-1 text-xs text-[#64748B]">Farm-fresh quality you can trust</p>
          </div>
          <div className="flex flex-col items-center p-6 text-center">
            <ShieldCheck className="h-7 w-7 text-[#166534]" />
            <h3 className="mt-3 text-sm font-bold text-[#1F2937]">Hygienic</h3>
            <p className="mt-1 text-xs text-[#64748B]">Processed with strict lab standards</p>
          </div>
          <div className="flex flex-col items-center p-6 text-center">
            <Sprout className="h-7 w-7 text-[#166534]" />
            <h3 className="mt-3 text-sm font-bold text-[#1F2937]">Natural Goodness</h3>
            <p className="mt-1 text-xs text-[#64748B]">Rich in nutrition and authentic taste</p>
          </div>
          <div className="flex flex-col items-center p-6 text-center">
            <Heart className="h-7 w-7 text-[#166534]" />
            <h3 className="mt-3 text-sm font-bold text-[#1F2937]">Healthy Living</h3>
            <p className="mt-1 text-xs text-[#64748B]">Better dairy for a healthier family</p>
          </div>
        </div>
      </section>

      {/* 6. Our Dairy Range Sections */}
      {freshMilk.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#1F2937] sm:text-2xl">Fresh Farm Milk</h2>
            <Link to="/products?section=FRESH_MILK" className="text-xs font-semibold text-[#166534] hover:underline">
              Explore Milk &rarr;
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {freshMilk.map((p) => (
              <StoreProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {gheePaneer.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#1F2937] sm:text-2xl">
              Pure Bilona Ghee, Butter &amp; Malai Paneer
            </h2>
            <Link to="/products?section=GHEE_PANEER" className="text-xs font-semibold text-[#166534] hover:underline">
              Explore All &rarr;
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {gheePaneer.map((p) => (
              <StoreProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {sweets.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#1F2937] sm:text-2xl">
              Traditional Dairy Sweets / Mithai
            </h2>
            <Link to="/products?section=SWEETS" className="text-xs font-semibold text-[#166534] hover:underline">
              Explore Sweets &rarr;
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {sweets.map((p) => (
              <StoreProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 7. Category Directory */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#1F2937] sm:text-2xl">Our Dairy Range</h2>
            <Link to="/products" className="text-xs font-semibold text-[#166534] hover:underline">
              View All Categories &rarr;
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <Link
                key={c._id}
                to={`/products?categoryId=${c._id}`}
                className="card flex items-center gap-3 p-3.5 transition hover:border-[#166534] hover:bg-[#F0FDF4]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#166534]" />
                <span className="text-xs font-semibold text-[#1F2937]">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 8. Testimonials & Official Plant Contact Card */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5">
            <div className="flex gap-1 text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
            </div>
            <p className="mt-3 text-sm text-[#1F2937]">
              “The A2 Cow Milk and Malai Paneer from Suddhanta are unmatched in freshness. Pure farm taste every morning!”
            </p>
            <p className="mt-3 text-xs font-bold text-[#64748B]">— Meera Kulkarni</p>
          </div>
          <div className="card p-5">
            <div className="flex gap-1 text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
            </div>
            <p className="mt-3 text-sm text-[#1F2937]">
              “Authentic Bilona Desi Ghee aroma just like homemade. Always arrives chilled and well-packed.”
            </p>
            <p className="mt-3 text-xs font-bold text-[#64748B]">— Aditya Patil</p>
          </div>
          <div className="card flex flex-col justify-between bg-[#F0FDF4] p-5">
            <div>
              <div className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-[#166534]" />
                <h3 className="font-bold text-[#14532D]">SUDDHANTA MILK &amp; FOODS</h3>
              </div>
              <p className="mt-1 text-xs font-medium text-[#64748B]">Ratnesh Gurjar (Founder &amp; CEO)</p>
              <p className="mt-2.5 flex items-center gap-2 text-xs text-[#1F2937]">
                <Phone className="h-4 w-4 shrink-0 text-[#166534]" /> +91 7693945313, 8435324237
              </p>
              <p className="mt-1.5 flex items-start gap-2 text-xs text-[#1F2937]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                <span>Sathkehda Road, Barkheda Ganagsa, Tehsil Garoth, Dist - Mandsaur, M.P. - 458880</span>
              </p>
            </div>
            <Link to="/contact" className="btn-primary mt-4 text-xs">
              Contact Suddhanta Dairy
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
