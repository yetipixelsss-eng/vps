'use client';

import { ArrowLeft, Clock } from 'lucide-react';
import { BuyerRfqDetail } from '@/types/vps';
import { StatusBadge } from './StatusBadge';

export function RfqDetailPanel({
  rfq,
  onBack,
}: {
  rfq: BuyerRfqDetail;
  onBack: () => void;
}) {
  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E3A8A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to RFQs
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-extrabold text-[#0F172A]">{rfq.rfq_number}</h2>
              <StatusBadge status={rfq.status} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Destination: <strong>{rfq.destination_country}</strong> · Contact: {rfq.contact_person}
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div>
              Submitted:{' '}
              <strong className="text-slate-700">
                {rfq.submitted_at ? new Date(rfq.submitted_at).toLocaleDateString() : 'Draft'}
              </strong>
            </div>
            {rfq.required_delivery_date && (
              <div>
                Target Delivery:{' '}
                <strong className="text-slate-700">
                  {String(rfq.required_delivery_date).slice(0, 10)}
                </strong>
              </div>
            )}
          </div>
        </div>

        <div className="mt-5">
          <h3 className="text-sm font-bold text-[#0F172A]">Requested Products</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">Qty</th>
                  <th className="px-3 py-2">Target Price</th>
                  <th className="px-3 py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rfq.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#1E3A8A]">
                      {item.vps_sku}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#0F172A]">{item.product_name}</div>
                      {item.material && (
                        <div className="text-[11px] text-slate-500">
                          {item.material} {item.finish ? `· ${item.finish}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-medium">{item.quantity}</td>
                    <td className="px-3 py-2.5">
                      {item.target_price ? `$${Number(item.target_price).toFixed(2)}` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{item.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {(rfq.customization_requirements || rfq.packaging_requirements || rfq.comments) && (
          <div className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
            <div>
              <div className="font-bold text-slate-700">Customization</div>
              <p className="mt-1 text-slate-600">{rfq.customization_requirements || '—'}</p>
            </div>
            <div>
              <div className="font-bold text-slate-700">Packaging</div>
              <p className="mt-1 text-slate-600">{rfq.packaging_requirements || '—'}</p>
            </div>
            <div>
              <div className="font-bold text-slate-700">Additional Comments</div>
              <p className="mt-1 text-slate-600">{rfq.comments || '—'}</p>
            </div>
          </div>
        )}

        <div className="mt-6">
          <h3 className="text-sm font-bold text-[#0F172A]">Status Timeline</h3>
          <ul className="mt-3 space-y-2">
            {rfq.statusHistory.map((h) => (
              <li key={h.id} className="flex items-center gap-2.5 text-xs text-slate-700">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                <StatusBadge status={h.to_status} />
                {h.from_status && (
                  <span className="text-slate-500">from {h.from_status}</span>
                )}
                <span className="text-slate-400">
                  · {new Date(h.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
