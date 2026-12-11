'use client';

import { ArrowLeft, Bookmark, Download, FilePlus2, Package } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRfqBasket } from '@/context/RfqBasketContext';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { PublicProduct } from '@/types/vps';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addProduct } = useRfqBasket();
  const { user, accessToken } = useAuth();

  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [qty, setQty] = useState(50);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<PublicProduct>(`/catalogue/products/${slug}`)
      .then((p) => {
        setProduct(p);
        setActiveImage(p.images?.[0]?.image_url ?? null);
        if (p.moq) setQty(p.moq);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Product not found'));
  }, [slug]);

  async function handleSaveShortlist() {
    if (!product || !accessToken) return;
    try {
      await apiFetch(`/buyers/me/saved-products/${product.id}`, {
        method: 'POST',
        token: accessToken,
      });
      setSavedMsg('Saved to your Buyer Portal shortlist');
    } catch (e) {
      setSavedMsg(e instanceof Error ? e.message : 'Could not save');
    }
  }

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <p className="text-lg font-bold text-slate-900">{error}</p>
        <Link href="/catalogue" className="mt-4 inline-block text-sm font-semibold text-[#1E3A8A] underline">
          Back to Catalogue
        </Link>
      </div>
    );
  }

  if (!product) {
    return <div className="mx-auto max-w-7xl px-4 py-16 text-sm text-slate-500">Loading product...</div>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/catalogue"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#1E3A8A]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Catalogue</span>
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        {/* Image Gallery */}
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {activeImage ? (
              <img src={activeImage} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                <Package className="h-14 w-14 stroke-1" />
                <span className="mt-2 text-xs font-semibold">{product.vps_sku}</span>
              </div>
            )}
          </div>
          {product.images?.length > 1 && (
            <div className="mt-3 flex gap-2.5 overflow-x-auto">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.image_url)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                    activeImage === img.image_url ? 'border-[#1E3A8A]' : 'border-slate-200'
                  }`}
                >
                  <img src={img.image_url} alt={img.alt_text || product.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Specifications & RFQ Actions */}
        <div className="lg:col-span-6">
          <div className="text-xs font-bold tracking-wider text-amber-700 uppercase">
            {product.category_name} · SKU: {product.vps_sku}
          </div>
          <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">{product.name}</h1>
          {product.short_description && (
            <p className="mt-3 text-base text-slate-600">{product.short_description}</p>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm">
            <div>
              <div className="text-xs text-slate-500">Material</div>
              <div className="font-semibold text-slate-900">{product.material || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Finish</div>
              <div className="font-semibold text-slate-900">{product.finish || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Colour</div>
              <div className="font-semibold text-slate-900">{product.colour || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">MOQ</div>
              <div className="font-semibold text-[#1E3A8A]">
                {product.moq ? `${product.moq} units` : 'On request'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Dimensions</div>
              <div className="font-semibold text-slate-900">
                {product.length || product.width || product.height
                  ? `${product.length ?? '-'} × ${product.width ?? '-'} × ${product.height ?? '-'} ${product.dimension_unit ?? 'cm'}`
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Weight</div>
              <div className="font-semibold text-slate-900">{product.weight || '—'}</div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2">
              <span className="mr-2 text-xs text-slate-500">Qty:</span>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value) || 1)}
                className="w-20 text-sm font-semibold focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => addProduct(product, qty)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white hover:bg-[#1E3A8A]"
            >
              <FilePlus2 className="h-4 w-4" />
              <span>Add to RFQ</span>
            </button>

            <a
              href={`${getApiBaseUrl()}/catalogue/products/${product.id}/spec-pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              <span>Spec PDF</span>
            </a>

            {user?.role === 'buyer' && (
              <button
                type="button"
                onClick={handleSaveShortlist}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Bookmark className="h-4 w-4 text-amber-600" />
                <span>Save</span>
              </button>
            )}
          </div>

          {savedMsg && <p className="mt-2 text-xs font-semibold text-emerald-700">{savedMsg}</p>}

          {product.full_description && (
            <div className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="text-base font-bold text-[#0F172A]">Full Description</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {product.full_description}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
