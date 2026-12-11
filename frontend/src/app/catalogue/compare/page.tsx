'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useRfqBasket } from '@/context/RfqBasketContext';
import { apiFetch } from '@/lib/api';
import { PublicProduct } from '@/types/vps';

function CompareContent() {
  const params = useSearchParams();
  const ids = params.get('ids') || '';
  const { addProduct } = useRfqBasket();
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ids) return;
    apiFetch<PublicProduct[]>(`/catalogue/products/compare?ids=${encodeURIComponent(ids)}`)
      .then(setProducts)
      .catch((e) => setError(e instanceof Error ? e.message : 'Comparison unavailable'));
  }, [ids]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#0F172A]">Product Comparison</h1>
        <Link href="/catalogue" className="text-sm font-semibold text-[#1E3A8A] underline">
          Back to Catalogue
        </Link>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {products.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-slate-50">
                <th className="border-b border-slate-200 p-4 font-semibold text-slate-600">
                  Attribute
                </th>
                {products.map((p) => (
                  <th key={p.id} className="border-b border-slate-200 p-4 font-bold text-[#0F172A]">
                    <div className="text-xs text-amber-700">{p.vps_sku}</div>
                    <div>{p.name}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[
                ['Category', (p: PublicProduct) => p.category_name],
                ['Material', (p: PublicProduct) => p.material || '—'],
                ['Finish', (p: PublicProduct) => p.finish || '—'],
                ['Colour', (p: PublicProduct) => p.colour || '—'],
                [
                  'Dimensions',
                  (p: PublicProduct) =>
                    p.length || p.width || p.height
                      ? `${p.length ?? '-'}×${p.width ?? '-'}×${p.height ?? '-'} ${p.dimension_unit ?? 'cm'}`
                      : '—',
                ],
                ['MOQ', (p: PublicProduct) => (p.moq ? `${p.moq} units` : '—')],
              ].map(([label, getter]) => (
                <tr key={label as string}>
                  <td className="bg-slate-50/50 p-4 font-medium text-slate-600">
                    {label as string}
                  </td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 text-slate-800">
                      {(getter as (x: PublicProduct) => string)(p)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="bg-slate-50/50 p-4 font-medium text-slate-600">Action</td>
                {products.map((p) => (
                  <td key={p.id} className="p-4">
                    <button
                      type="button"
                      onClick={() => addProduct(p)}
                      className="rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                    >
                      Add to RFQ
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-10 text-sm">Loading comparison...</div>}>
      <CompareContent />
    </Suspense>
  );
}
