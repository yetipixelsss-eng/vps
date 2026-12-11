'use client';

import { GitCompare, Search, SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ProductCard } from '@/components/ProductCard';
import { apiFetch } from '@/lib/api';
import { Category, PaginatedResponse, PublicProduct } from '@/types/vps';

function CatalogueContent() {
  const searchParams = useSearchParams();
  const initialCategoryId = searchParams.get('categoryId') || '';

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [material, setMaterial] = useState('');
  const [finish, setFinish] = useState('');
  const [colour, setColour] = useState('');
  const [sort, setSort] = useState<'newest' | 'name_asc' | 'name_desc' | 'moq_asc'>('newest');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    apiFetch<Category[]>('/catalogue/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '24', sort });
    if (search.trim()) params.set('search', search.trim());
    if (categoryId) params.set('categoryId', categoryId);
    if (material.trim()) params.set('material', material.trim());
    if (finish.trim()) params.set('finish', finish.trim());
    if (colour.trim()) params.set('colour', colour.trim());

    apiFetch<PaginatedResponse<PublicProduct>>(`/catalogue/products?${params.toString()}`)
      .then((res) => {
        setProducts(res.items);
        setTotal(res.total);
      })
      .catch(() => {
        setProducts([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [search, categoryId, material, finish, colour, sort]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 5 ? [...prev, id] : prev,
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
            B2B Sourcing Catalogue
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-[#0F172A]">
            Product Catalogue ({total})
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select one or multiple products to build your Request for Quotation (RFQ).
          </p>
        </div>

        {compareIds.length >= 2 && (
          <Link
            href={`/catalogue/compare?ids=${compareIds.join(',')}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
          >
            <GitCompare className="h-4 w-4" />
            <span>Compare Selected ({compareIds.length})</span>
          </Link>
        )}
      </div>

      {/* Filters Bar */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute top-3 left-3 h-4 w-4 text-slate-400" />
          <input
            placeholder="Search SKU, name, material..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm"
          />
        </div>

        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          placeholder="Material (e.g. Brass)"
          value={material}
          onChange={(e) => setMaterial(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />

        <input
          placeholder="Finish / Colour"
          value={finish}
          onChange={(e) => setFinish(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as any)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="newest">Sort: Featured / Newest</option>
          <option value="name_asc">Name: A → Z</option>
          <option value="name_desc">Name: Z → A</option>
          <option value="moq_asc">Lowest MOQ</option>
        </select>
      </div>

      {(search || categoryId || material || finish || colour) && (
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-600">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Active filters applied</span>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategoryId('');
              setMaterial('');
              setFinish('');
              setColour('');
            }}
            className="inline-flex items-center gap-1 rounded bg-slate-200 px-2 py-0.5 font-semibold text-slate-800"
          >
            <X className="h-3 w-3" /> Reset
          </button>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
          <p className="text-base font-bold text-slate-800">No matching active products found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing filters or submit a Custom Sourcing request for bespoke products.
          </p>
          <Link
            href="/custom-sourcing"
            className="mt-4 inline-block rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Submit Custom Sourcing Request
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              selectedForCompare={compareIds.includes(product.id)}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      )}

      <p className="mt-10 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
        <strong>Catalogue Disclaimer:</strong> Products are displayed for B2B discovery and
        sourcing reference. Availability, pricing, and lead times are confirmed through formal
        VPS quotations.{' '}
        <Link href="/legal/product-catalogue-disclaimer" className="underline">
          Read full disclaimer
        </Link>
        .
      </p>
    </div>
  );
}

export default function CataloguePage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-10 text-sm">Loading catalogue...</div>}>
      <CatalogueContent />
    </Suspense>
  );
}
