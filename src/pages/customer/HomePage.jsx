import { ArrowRight, CheckCircle2, Droplets, Factory, FlaskConical, LayoutGrid, MapPin, Phone, ShieldCheck, Truck, } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StoreProductCard } from '../../components/customer/StoreProductCard';
import { api } from '../../services/api';
const QUICK_CATEGORIES = [
    {
        label: 'Fresh Milk',
        img: '/images/products/milk.jpg',
        query: 'section=FRESH_MILK',
        bg: 'from-[#166534] to-[#134E2A]',
    },
    {
        label: 'Curd & Dahi',
        img: '/images/products/curd.jpg',
        query: 'search=Curd',
        bg: 'from-[#0F766E] to-[#115E59]',
    },
    {
        label: 'Malai Paneer',
        img: '/images/products/paneer.jpg',
        query: 'search=Paneer',
        bg: 'from-[#15803D] to-[#14532D]',
    },
    {
        label: 'Bilona Ghee',
        img: '/images/products/ghee.jpg',
        query: 'search=Ghee',
        bg: 'from-[#D99B16] to-[#B45309]',
    },
    {
        label: 'Farm Butter',
        img: '/images/products/butter.jpg',
        query: 'search=Butter',
        bg: 'from-[#16A34A] to-[#15803D]',
    },
    {
        label: 'Lassi & Chhach',
        img: '/images/products/lassi.jpg',
        query: 'search=Lassi',
        bg: 'from-[#0D9488] to-[#0F766E]',
    },
    {
        label: 'Mithai',
        img: '/images/products/gulab-jamun.jpg',
        query: 'section=SWEETS',
        bg: 'from-[#CA8A04] to-[#A16207]',
    },
];
export function HomePage() {
    const [categories, setCategories] = useState([]);
    const [products, setProducts] = useState([]);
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
            .catch(() => {
            setCategories([]);
            setProducts([]);
        })
            .finally(() => setLoading(false));
    }, []);
    const bestSellers = products.filter((p) => p.isFeatured).slice(0, 10);
    const freshMilk = products.filter((p) => p.sectionTag === 'FRESH_MILK');
    const gheePaneer = products.filter((p) => p.sectionTag === 'GHEE_PANEER');
    const sweets = products.filter((p) => p.sectionTag === 'SWEETS');
    return (<div className="space-y-7 pb-10 pt-3 sm:space-y-10 sm:pt-5">
      {/* 1. Reference-Inspired Lush Dairy Farm + Milk Splash Hero Banner */}
      <section className="mx-auto max-w-7xl px-3 sm:px-6">
        <div className="relative isolate overflow-hidden rounded-3xl border border-[#E5E7EB] bg-[#134E2A] shadow-md">
          <img src="/images/hero-dairy-splash.jpg" alt="Fresh Suddhanta Dairy Milk, Ghee, Paneer and Curd" className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover object-center"/>

          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#0F3D21]/95 via-[#134E2A]/75 to-transparent sm:via-[#134E2A]/65"/>

          <div className="flex min-h-[210px] flex-col justify-center px-5 py-6 text-white sm:min-h-[320px] sm:px-10 sm:py-10">
            <div className="max-w-lg space-y-2.5 sm:space-y-3.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F5B82E] backdrop-blur-sm sm:text-xs">
                <Truck className="h-3.5 w-3.5"/>
                Morning Farm-to-Home Delivery
              </div>

              <h1 className="font-serif text-2xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
                Taste of Pure{' '}
                <span className="text-[#F5B82E]">Suddhanta Dairy!</span>
              </h1>

              <p className="max-w-md text-xs leading-relaxed text-emerald-50/95 sm:text-sm">
                Natural, lab-tested farm milk, malai paneer, bilona desi ghee &amp; sweets delivered fresh from our own plant.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link to="/products" className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-extrabold text-[#134E2A] shadow-md transition hover:bg-[#FAF8F2] active:scale-95 sm:px-6 sm:text-sm">
                  Shop Catalog <ArrowRight className="h-4 w-4"/>
                </Link>
                <Link to="/shops" className="inline-flex items-center gap-1.5 rounded-full border border-[#F5B82E]/70 bg-[#134E2A]/60 px-4 py-2.5 text-xs font-bold text-[#F5B82E] backdrop-blur-sm transition hover:bg-[#134E2A] sm:text-sm">
                  Our Outlets
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Popular Categories (Vibrant Gradient Rounded-Square Tiles like Reference) */}
      <section className="mx-auto max-w-7xl px-3 sm:px-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#111827] sm:text-2xl">
            Popular Categories
          </h2>
          <Link to="/products" className="text-xs font-bold text-[#134E2A] hover:underline">
            See All &rarr;
          </Link>
        </div>

        <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-8 lg:overflow-visible">
          {QUICK_CATEGORIES.map((cat) => (<Link key={cat.label} to={`/products?${cat.query}`} className={`group flex w-[96px] shrink-0 flex-col items-center justify-between rounded-2xl bg-gradient-to-br ${cat.bg} p-2.5 text-center text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md lg:w-auto`}>
              <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-white/95 p-1 shadow-inner sm:h-16 sm:w-16">
                <img src={cat.img} alt={cat.label} className="h-full w-full object-contain transition duration-200 group-hover:scale-110"/>
              </div>
              <span className="mt-2 line-clamp-1 text-[11px] font-bold text-white sm:text-xs">
                {cat.label}
              </span>
            </Link>))}
          <Link to="/products" className="group flex w-[96px] shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#134E2A]/30 bg-white p-2.5 text-center text-[#134E2A] shadow-sm transition hover:border-[#134E2A] hover:bg-[#F0FDF4] lg:w-auto">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#F0FDF4] sm:h-16 sm:w-16">
              <LayoutGrid className="h-6 w-6"/>
            </div>
            <span className="mt-2 text-[11px] font-bold sm:text-xs">View All</span>
          </Link>
        </div>
      </section>

      {/* 3. Bestsellers (2-col Mobile App Grid, 5-col Desktop Grid) */}
      <section className="mx-auto max-w-7xl px-3 sm:px-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#111827] sm:text-2xl">
              Trending Bestsellers
            </h2>
            <p className="text-[11px] text-[#64748B] sm:text-xs">
              Most loved daily dairy essentials
            </p>
          </div>
          <Link to="/products" className="text-xs font-bold text-[#134E2A] hover:underline">
            See All &rarr;
          </Link>
        </div>

        {loading ? (<div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (<div key={i} className="h-60 animate-pulse rounded-2xl bg-slate-200/70"/>))}
          </div>) : bestSellers.length === 0 ? (<div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 text-center text-xs text-[#64748B] sm:text-sm">
            Products load nahi ho paaye. Kripya backend server check karein ya{' '}
            <Link to="/products" className="font-semibold text-[#134E2A] underline">
              Catalog page
            </Link>{' '}
            dekhein.
          </div>) : (<div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
            {bestSellers.map((p) => (<StoreProductCard key={p._id} product={p}/>))}
          </div>)}
      </section>

      {/* 4. Fresh Farm Milk */}
      {freshMilk.length > 0 && (<section className="mx-auto max-w-7xl px-3 sm:px-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#111827] sm:text-2xl">
              Fresh Farm Milk
            </h2>
            <Link to="/products?section=FRESH_MILK" className="text-xs font-bold text-[#134E2A] hover:underline">
              See All &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {freshMilk.map((p) => (<StoreProductCard key={p._id} product={p}/>))}
          </div>
        </section>)}

      {/* 5. Pure Bilona Ghee, Butter & Malai Paneer */}
      {gheePaneer.length > 0 && (<section className="mx-auto max-w-7xl px-3 sm:px-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#111827] sm:text-2xl">
              Bilona Ghee, Butter &amp; Paneer
            </h2>
            <Link to="/products?section=GHEE_PANEER" className="text-xs font-bold text-[#134E2A] hover:underline">
              See All &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {gheePaneer.map((p) => (<StoreProductCard key={p._id} product={p}/>))}
          </div>
        </section>)}

      {/* 6. Traditional Mithai */}
      {sweets.length > 0 && (<section className="mx-auto max-w-7xl px-3 sm:px-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#111827] sm:text-2xl">
              Traditional Mithai &amp; Sweets
            </h2>
            <Link to="/products?section=SWEETS" className="text-xs font-bold text-[#134E2A] hover:underline">
              See All &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {sweets.map((p) => (<StoreProductCard key={p._id} product={p}/>))}
          </div>
        </section>)}

      {/* 7. Category Pills Directory */}
      {categories.length > 0 && (<section className="mx-auto max-w-7xl px-3 sm:px-6">
          <h2 className="mb-3 text-base font-extrabold text-[#111827] sm:text-xl">
            Browse All Categories
          </h2>
          <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (<Link key={c._id} to={`/products?categoryId=${c._id}`} className="flex shrink-0 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1F2937] shadow-sm transition hover:border-[#134E2A] hover:bg-[#F0FDF4]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#134E2A]"/>
                <span className="whitespace-nowrap sm:whitespace-normal">{c.name}</span>
              </Link>))}
          </div>
        </section>)}

      {/* 8. Compact Quality & Plant Info Strip */}
      <section className="mx-auto max-w-7xl px-3 sm:px-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#134E2A]">
              <FlaskConical className="h-5 w-5"/>
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#111827] sm:text-sm">Lab Tested Purity</h3>
              <p className="text-[11px] text-[#64748B]">Zero adulteration, checked every batch</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0FDF4] text-[#134E2A]">
              <Factory className="h-5 w-5"/>
            </div>
            <div>
              <h3 className="text-xs font-bold text-[#111827] sm:text-sm">Own Dairy Plant</h3>
              <p className="text-[11px] text-[#64748B]">Sathkehda Road, Garoth (Mandsaur)</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#134E2A]/20 bg-[#F0FDF4] p-4">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Droplets className="h-4 w-4 shrink-0 text-[#134E2A]"/>
                <h3 className="truncate text-xs font-bold text-[#134E2A] sm:text-sm">Need Bulk / Daily Milk?</h3>
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#374151]">
                <Phone className="h-3 w-3 text-[#134E2A]"/> +91 7693945313
              </p>
              <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-[#64748B]">
                <MapPin className="h-3 w-3 shrink-0 text-[#134E2A]"/> Garoth, M.P. 458880
              </p>
            </div>
            <Link to="/contact" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#134E2A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0F3D21]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F5B82E]"/> Contact
            </Link>
          </div>
        </div>
      </section>
    </div>);
}
