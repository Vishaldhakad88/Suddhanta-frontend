import { ChevronRight, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StoreProductCard } from '../../components/customer/StoreProductCard';
import { api } from '../../services/api';
export function ProductsPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [allProducts, setAllProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState(searchParams.get('search') || '');
    const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') || '');
    const [section, setSection] = useState(searchParams.get('section') || '');
    const [maxPrice, setMaxPrice] = useState(5000);
    const [sortBy, setSortBy] = useState('popular');
    const [layout, setLayout] = useState('grid');
    const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const pageSize = 12;
    const priceCap = useMemo(() => Math.max(1000, ...allProducts.map((p) => Number(p.defaultSellingPrice || 0))), [allProducts]);
    useEffect(() => {
        setSearch(searchParams.get('search') || '');
        setCategoryId(searchParams.get('categoryId') || '');
        setSection(searchParams.get('section') || '');
        setPage(1);
    }, [searchParams]);
    useEffect(() => {
        setLoading(true);
        Promise.all([
            api.get('/catalog/categories?activeOnly=true'),
            api.get('/catalog/products?activeOnly=true&limit=200'),
        ])
            .then(([cRes, pRes]) => {
            const list = pRes.data.data || [];
            setCategories(cRes.data.data || []);
            setAllProducts(list);
            const highest = Math.max(1000, ...list.map((p) => Number(p.defaultSellingPrice || 0)));
            setMaxPrice(highest);
        })
            .catch(() => {
            setCategories([]);
            setAllProducts([]);
        })
            .finally(() => setLoading(false));
    }, []);
    const filteredProducts = useMemo(() => {
        let list = [...allProducts];
        if (categoryId) {
            list = list.filter((p) => (typeof p.categoryId === 'string' ? p.categoryId : p.categoryId?._id) === categoryId);
        }
        if (section) {
            list = list.filter((p) => p.sectionTag === section);
        }
        if (search.trim()) {
            const s = search.toLowerCase().trim();
            list = list.filter((p) => p.name.toLowerCase().includes(s) ||
                p.description.toLowerCase().includes(s) ||
                p.sku.toLowerCase().includes(s));
        }
        list = list.filter((p) => p.defaultSellingPrice <= maxPrice);
        if (sortBy === 'price_asc') {
            list.sort((a, b) => a.defaultSellingPrice - b.defaultSellingPrice);
        }
        else if (sortBy === 'price_desc') {
            list.sort((a, b) => b.defaultSellingPrice - a.defaultSellingPrice);
        }
        else {
            list.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
        }
        return list;
    }, [allProducts, categoryId, section, search, maxPrice, sortBy]);
    const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
    const pagedProducts = filteredProducts.slice((page - 1) * pageSize, page * pageSize);
    const selectCategory = (id) => {
        setCategoryId(id);
        setSection('');
        setPage(1);
        setSearchParams(id ? { categoryId: id } : {});
    };
    return (<div className="pb-10">
      {/* Compact E-commerce Header */}
      <div className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            <Link to="/" className="hover:text-[#166534]">Home</Link>
            <ChevronRight className="h-3.5 w-3.5"/>
            <span className="font-semibold text-[#1F2937]">Shop</span>
          </div>
          <div className="mt-1 flex items-end justify-between gap-3">
            <div>
              <h1 className="font-serif text-xl font-bold text-[#14532D] sm:text-3xl">
                Fresh Dairy Products
              </h1>
              <p className="text-xs text-[#64748B] sm:text-sm">
                {filteredProducts.length} pure &amp; lab-tested items available
              </p>
            </div>
          </div>

          {/* Mobile Horizontal Category Chips */}
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
            <button type="button" onClick={() => selectCategory('')} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${!categoryId && !section
            ? 'bg-[#166534] text-white'
            : 'border border-[#E5E7EB] bg-[#F7F8F6] text-[#1F2937]'}`}>
              All ({allProducts.length})
            </button>
            {categories.map((c) => (<button key={c._id} type="button" onClick={() => selectCategory(c._id)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${categoryId === c._id
                ? 'bg-[#166534] text-white'
                : 'border border-[#E5E7EB] bg-[#F7F8F6] text-[#1F2937]'}`}>
                {c.name}
              </button>))}
          </div>
        </div>
      </div>

      {/* Main Catalog Area */}
      <div className="mx-auto mt-4 grid max-w-7xl gap-6 px-3 sm:mt-6 sm:px-6 lg:grid-cols-12">
        {/* Desktop Left Filters Sidebar */}
        <aside className="hidden space-y-5 lg:col-span-3 lg:block">
          <div className="card p-4">
            <div className="mb-3 flex items-center gap-2 border-b border-[#E5E7EB] pb-2.5">
              <SlidersHorizontal className="h-4 w-4 text-[#166534]"/>
              <h2 className="text-sm font-bold text-[#1F2937]">Categories</h2>
            </div>
            <div className="space-y-1 text-sm">
              <button onClick={() => selectCategory('')} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${!categoryId && !section
            ? 'border border-[#166534]/30 bg-[#F0FDF4] font-semibold text-[#14532D]'
            : 'text-[#1F2937] hover:bg-slate-50'}`}>
                <span>All Products</span>
                <span className="text-xs text-[#64748B]">({allProducts.length})</span>
              </button>
              {categories.map((c) => {
            const count = allProducts.filter((p) => (typeof p.categoryId === 'string' ? p.categoryId : p.categoryId?._id) === c._id).length;
            return (<button key={c._id} onClick={() => selectCategory(c._id)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${categoryId === c._id
                    ? 'border border-[#166534]/30 bg-[#F0FDF4] font-semibold text-[#14532D]'
                    : 'text-[#1F2937] hover:bg-slate-50'}`}>
                    <span>{c.name}</span>
                    <span className="text-xs text-[#64748B]">({count})</span>
                  </button>);
        })}
            </div>
          </div>

          <div className="card p-4">
            <h2 className="mb-3 text-sm font-bold text-[#1F2937]">Price Range</h2>
            <input type="range" min={50} max={priceCap} step={10} value={Math.min(maxPrice, priceCap)} onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
        }} className="w-full accent-[#166534]"/>
            <div className="mt-2 flex justify-between text-xs font-semibold text-[#1F2937]">
              <span>₹0</span>
              <span>Up to ₹{maxPrice}</span>
            </div>
          </div>

          <div className="card p-4">
            <h2 className="mb-2 text-sm font-bold text-[#1F2937]">Quick Filter</h2>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]"/>
              <input value={search} onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
        }} placeholder="Milk, Paneer, Ghee..." className="input-field pl-9"/>
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="space-y-4 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
            <button type="button" onClick={() => setMobileFilterOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F7F8F6] px-3 py-1.5 text-xs font-semibold text-[#1F2937] lg:hidden">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#166534]"/>
              Filters
            </button>

            <span className="hidden text-xs font-semibold text-[#64748B] lg:inline">
              Showing {pagedProducts.length} of {filteredProducts.length} products
            </span>

            <div className="flex items-center gap-2">
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-[#E5E7EB] bg-[#F7F8F6] px-2.5 py-1.5 text-xs font-semibold text-[#1F2937] focus:border-[#166534] focus:outline-none">
                <option value="popular">Sort: Popular</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              <div className="flex overflow-hidden rounded-lg border border-[#E5E7EB]">
                <button type="button" onClick={() => setLayout('grid')} aria-label="Grid View" className={`p-1.5 ${layout === 'grid' ? 'bg-[#166534] text-white' : 'bg-white text-[#64748B]'}`}>
                  <LayoutGrid className="h-4 w-4"/>
                </button>
                <button type="button" onClick={() => setLayout('list')} aria-label="List View" className={`p-1.5 ${layout === 'list' ? 'bg-[#166534] text-white' : 'bg-white text-[#64748B]'}`}>
                  <List className="h-4 w-4"/>
                </button>
              </div>
            </div>
          </div>

          {loading ? (<div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (<div key={i} className="h-60 animate-pulse rounded-2xl bg-slate-200/70"/>))}
            </div>) : pagedProducts.length === 0 ? (<div className="card p-10 text-center text-sm text-[#64748B]">
              No products matched your current filter.
            </div>) : layout === 'list' ? (<div className="space-y-3">
              {pagedProducts.map((p) => (<StoreProductCard key={p._id} product={p} layout="list"/>))}
            </div>) : (<div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {pagedProducts.map((p) => (<StoreProductCard key={p._id} product={p}/>))}
            </div>)}

          {totalPages > 1 && (<div className="flex items-center justify-center gap-2 pt-3">
              {Array.from({ length: totalPages }).map((_, idx) => (<button key={idx} onClick={() => setPage(idx + 1)} className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${page === idx + 1
                    ? 'bg-[#166534] text-white'
                    : 'border border-[#E5E7EB] bg-white text-[#1F2937] hover:bg-[#F0FDF4]'}`}>
                  {idx + 1}
                </button>))}
            </div>)}
        </div>
      </div>

      {/* Mobile Filter Bottom Sheet */}
      {mobileFilterOpen && (<div className="fixed inset-0 z-50 flex items-end bg-slate-900/20 backdrop-blur-[2px] lg:hidden">
          <div className="w-full rounded-t-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111827]">Filter Products</h3>
              <button type="button" onClick={() => setMobileFilterOpen(false)} className="rounded-full bg-[#F7F8F6] p-1.5 text-[#64748B]">
                <X className="h-4 w-4"/>
              </button>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#64748B]">
                  Search
                </label>
                <input value={search} onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
            }} placeholder="Milk, Paneer, Ghee..." className="input-field"/>
              </div>

              <div>
                <div className="mb-1.5 flex justify-between text-xs font-bold text-[#1F2937]">
                  <span>Max Price</span>
                  <span className="text-[#166534]">Up to ₹{maxPrice}</span>
                </div>
                <input type="range" min={50} max={priceCap} step={10} value={Math.min(maxPrice, priceCap)} onChange={(e) => {
                setMaxPrice(Number(e.target.value));
                setPage(1);
            }} className="w-full accent-[#166534]"/>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => {
                setSearch('');
                setMaxPrice(priceCap);
                selectCategory('');
                setMobileFilterOpen(false);
            }} className="btn-secondary flex-1 text-xs">
                  Reset
                </button>
                <button type="button" onClick={() => setMobileFilterOpen(false)} className="btn-primary flex-1 text-xs">
                  Apply ({filteredProducts.length})
                </button>
              </div>
            </div>
          </div>
        </div>)}
    </div>);
}
