import { ChevronRight, LayoutGrid, List, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { StoreProductCard } from '../../components/customer/StoreProductCard';
import { api } from '../../services/api';
import { Category, Product } from '../../types';

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') || '');
  const [section, setSection] = useState(searchParams.get('section') || '');
  const [maxPrice, setMaxPrice] = useState(1000);
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc'>('popular');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const pageSize = 8;

  useEffect(() => {
    setSearch(searchParams.get('search') || '');
    setCategoryId(searchParams.get('categoryId') || '');
    setSection(searchParams.get('section') || '');
  }, [searchParams]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get('/catalog/categories?activeOnly=true'),
      api.get('/catalog/products?activeOnly=true&limit=200'),
    ])
      .then(([cRes, pRes]) => {
        setCategories(cRes.data.data || []);
        setAllProducts(pRes.data.data || []);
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
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(s) ||
          p.description.toLowerCase().includes(s) ||
          p.sku.toLowerCase().includes(s)
      );
    }
    list = list.filter((p) => p.defaultSellingPrice <= maxPrice);

    if (sortBy === 'price_asc') {
      list.sort((a, b) => a.defaultSellingPrice - b.defaultSellingPrice);
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => b.defaultSellingPrice - a.defaultSellingPrice);
    } else {
      list.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    }
    return list;
  }, [allProducts, categoryId, section, search, maxPrice, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const pagedProducts = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  const selectCategory = (id: string) => {
    setCategoryId(id);
    setSection('');
    setPage(1);
    setSearchParams(id ? { categoryId: id } : {});
  };

  return (
    <div className="pb-14">
      {/* Top Breadcrumb Hero Banner matching reference screenshot */}
      <div className="relative overflow-hidden border-b border-[#E5E7EB] bg-[#F5F7F2]">
        <div className="mx-auto grid max-w-7xl items-center px-4 py-8 sm:px-6 lg:grid-cols-12">
          <div className="relative z-10 space-y-2 lg:col-span-6">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
              <Link to="/" className="hover:text-[#166534]">Home</Link>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-semibold text-[#1F2937]">Products</span>
            </div>
            <h1 className="font-serif text-3xl font-bold text-[#14532D] sm:text-4xl">Our Products</h1>
            <p className="max-w-md text-sm text-[#64748B]">
              A wide range of fresh and pure dairy products made with care at our own dairy plant.
            </p>
          </div>
          <div className="mt-4 lg:col-span-6 lg:mt-0">
            <img
              src="/images/hero-dairy.jpg"
              alt="Suddhanta Dairy Products"
              className="h-44 w-full rounded-xl border border-[#E5E7EB] object-cover sm:h-52"
            />
          </div>
        </div>
      </div>

      {/* Sidebar + Catalog Grid */}
      <div className="mx-auto mt-8 grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-12">
        {/* Left Filters Sidebar */}
        <aside className="space-y-5 lg:col-span-3">
          {/* Categories Card */}
          <div className="card p-4">
            <div className="mb-3 flex items-center gap-2 border-b border-[#E5E7EB] pb-2.5">
              <SlidersHorizontal className="h-4 w-4 text-[#166534]" />
              <h2 className="font-serif text-base font-bold text-[#1F2937]">Categories</h2>
            </div>
            <div className="space-y-1 text-sm">
              <button
                onClick={() => selectCategory('')}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                  !categoryId && !section
                    ? 'border border-[#166534]/30 bg-[#F0FDF4] font-semibold text-[#14532D]'
                    : 'text-[#1F2937] hover:bg-slate-50'
                }`}
              >
                <span>All Products</span>
                <span className="text-xs text-[#64748B]">({allProducts.length})</span>
              </button>
              {categories.map((c) => {
                const count = allProducts.filter(
                  (p) => (typeof p.categoryId === 'string' ? p.categoryId : p.categoryId?._id) === c._id
                ).length;
                return (
                  <button
                    key={c._id}
                    onClick={() => selectCategory(c._id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition ${
                      categoryId === c._id
                        ? 'border border-[#166534]/30 bg-[#F0FDF4] font-semibold text-[#14532D]'
                        : 'text-[#1F2937] hover:bg-slate-50'
                    }`}
                  >
                    <span>{c.name}</span>
                    <span className="text-xs text-[#64748B]">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price Range Card */}
          <div className="card p-4">
            <h2 className="mb-3 font-serif text-base font-bold text-[#1F2937]">Price Range</h2>
            <input
              type="range"
              min={50}
              max={1000}
              step={10}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(Number(e.target.value));
                setPage(1);
              }}
              className="w-full accent-[#166534]"
            />
            <div className="mt-2 flex justify-between text-xs font-semibold text-[#1F2937]">
              <span>₹0</span>
              <span>Up to ₹{maxPrice}</span>
            </div>
          </div>

          {/* Search Box in Sidebar */}
          <div className="card p-4">
            <h2 className="mb-2 font-serif text-base font-bold text-[#1F2937]">Quick Search</h2>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Milk, Paneer, Ghee..."
                className="input-field pl-9"
              />
            </div>
          </div>
        </aside>

        {/* Right Product Grid */}
        <div className="space-y-5 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-bold text-[#1F2937]">
              All Products ({filteredProducts.length})
            </h2>

            <div className="flex items-center gap-2.5">
              <label className="text-xs font-medium text-[#64748B]">Sort by:</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'popular' | 'price_asc' | 'price_desc')}
                className="input-field w-auto py-1.5 text-xs"
              >
                <option value="popular">Popularity</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              <div className="flex overflow-hidden rounded-lg border border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setLayout('grid')}
                  className={`p-2 ${layout === 'grid' ? 'bg-[#166534] text-white' : 'bg-white text-[#64748B]'}`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('list')}
                  className={`p-2 ${layout === 'list' ? 'bg-[#166534] text-white' : 'bg-white text-[#64748B]'}`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-72 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : pagedProducts.length === 0 ? (
            <div className="card p-12 text-center text-sm text-[#64748B]">
              No products matched your current filter.
            </div>
          ) : layout === 'list' ? (
            <div className="space-y-3">
              {pagedProducts.map((p) => (
                <StoreProductCard key={p._id} product={p} layout="list" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {pagedProducts.map((p) => (
                <StoreProductCard key={p._id} product={p} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              {Array.from({ length: totalPages }).map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setPage(idx + 1)}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                    page === idx + 1
                      ? 'bg-[#166534] text-white'
                      : 'border border-[#E5E7EB] bg-white text-[#1F2937] hover:bg-[#F0FDF4]'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
