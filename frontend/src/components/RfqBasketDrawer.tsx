'use client';

import { ArrowRight, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useRfqBasket } from '@/context/RfqBasketContext';

export function RfqBasketDrawer() {
  const { items, drawerOpen, setDrawerOpen, updateQuantity, removeProduct, clearBasket } =
    useRfqBasket();

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Selected RFQ Products ({items.length})
            </h2>
            <p className="text-xs text-slate-500">
              Adjust target quantities before submitting your Request for Quotation
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                Your RFQ selection list is empty.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Browse the product catalogue and click &ldquo;Add to RFQ&rdquo; on items you want quoted.
              </p>
              <Link
                href="/catalogue"
                onClick={() => setDrawerOpen(false)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white"
              >
                Explore Catalogue
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] font-bold text-slate-400">
                        {item.vpsSku}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-amber-700">{item.vpsSku}</div>
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {item.name}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <label className="text-xs text-slate-500">Qty:</label>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          updateQuantity(item.productId, Number(e.target.value) || 1)
                        }
                        className="w-24 rounded-md border border-slate-300 px-2 py-1 text-xs font-medium"
                      />
                      {item.moq && (
                        <span className="text-[11px] text-slate-400">MOQ {item.moq}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeProduct(item.productId)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-2.5">
            <Link
              href="/rfq"
              onClick={() => setDrawerOpen(false)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
            >
              <span>Proceed to Submit RFQ</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={clearBasket}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Clear RFQ List
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
