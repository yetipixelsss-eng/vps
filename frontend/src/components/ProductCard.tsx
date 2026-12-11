'use client';

import { FilePlus2, GitCompare, Package } from 'lucide-react';
import Link from 'next/link';
import { useRfqBasket } from '@/context/RfqBasketContext';
import { PublicProduct } from '@/types/vps';

interface ProductCardProps {
  product: PublicProduct;
  selectedForCompare?: boolean;
  onToggleCompare?: (id: string) => void;
}

export function ProductCard({
  product,
  selectedForCompare = false,
  onToggleCompare,
}: ProductCardProps) {
  const { addProduct } = useRfqBasket();
  const primaryImage = product.images?.[0]?.image_url;

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-[#1E3A8A]/40 hover:shadow-md">
      <Link
        href={`/catalogue/${product.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100"
      >
        {primaryImage ? (
          <img
            src={primaryImage}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
            <Package className="h-10 w-10 stroke-1" />
            <span className="mt-1 text-xs font-medium">{product.vps_sku}</span>
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-md bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] shadow-xs">
          {product.category_name}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="text-xs font-semibold tracking-wide text-amber-700">
          {product.vps_sku}
        </div>
        <Link
          href={`/catalogue/${product.slug}`}
          className="mt-1 line-clamp-2 text-base font-bold text-[#0F172A] hover:text-[#1E3A8A]"
        >
          {product.name}
        </Link>
        {product.short_description && (
          <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
            {product.short_description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
          {product.material && (
            <span className="rounded bg-slate-100 px-2 py-0.5">{product.material}</span>
          )}
          {product.finish && (
            <span className="rounded bg-slate-100 px-2 py-0.5">{product.finish}</span>
          )}
          {product.moq && (
            <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-[#1E3A8A]">
              MOQ {product.moq}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-4">
          <button
            type="button"
            onClick={() => addProduct(product)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1E3A8A]"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Add to RFQ</span>
          </button>
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              title="Compare product"
              className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                selectedForCompare
                  ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <GitCompare className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
