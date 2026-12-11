'use client';

import { ArrowLeft, CheckCircle2, ExternalLink, FileText } from 'lucide-react';
import { BuyerOrderDetail } from '@/types/vps';
import { StatusBadge } from './StatusBadge';

export function OrderTrackingPanel({
  order,
  onBack,
}: {
  order: BuyerOrderDetail;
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
        Back to Orders
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-extrabold text-[#0F172A]">{order.order_number}</h2>
              <StatusBadge status={order.status} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              PO Ref: <strong>{order.buyer_po_reference || '—'}</strong> · Quotation:{' '}
              <span className="font-mono">{order.quotation_number}</span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
            <div>
              <span className="text-slate-500">Destination:</span>{' '}
              <strong className="text-slate-800">{order.delivery_destination || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-500">Incoterms:</span>{' '}
              <strong className="text-slate-800">{order.incoterms || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-500">Payment:</span>{' '}
              <strong className="text-slate-800">{order.payment_terms || '—'}</strong>
            </div>
            <div>
              <span className="text-slate-500">Target Deadline:</span>{' '}
              <strong className="text-slate-800">
                {order.production_deadline ? String(order.production_deadline).slice(0, 10) : '—'}
              </strong>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <h3 className="text-sm font-bold text-[#0F172A]">Confirmed Line Items</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="px-3 py-2">SKU</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Confirmed Qty</th>
                  <th className="px-3 py-2">Unit Price</th>
                  <th className="px-3 py-2">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#1E3A8A]">
                      {item.vps_sku}
                    </td>
                    <td className="px-3 py-2.5 text-slate-800">{item.product_description}</td>
                    <td className="px-3 py-2.5 font-medium">{item.confirmed_quantity}</td>
                    <td className="px-3 py-2.5">
                      {item.currency} {Number(item.confirmed_unit_price).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#0F172A]">
                      {item.currency}{' '}
                      {(item.confirmed_quantity * Number(item.confirmed_unit_price)).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Production &amp; Export Milestones</h3>
            {order.milestones.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No buyer-visible milestones posted yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {order.milestones.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#0F172A]">{m.title}</span>
                        <StatusBadge status={m.status} />
                      </div>
                      {m.notes && <p className="mt-1 text-slate-600">{m.notes}</p>}
                      <p className="mt-1 text-[11px] text-slate-400">
                        {new Date(m.created_at).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#0F172A]">Export &amp; Inspection Documents</h3>
            {order.documents.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No buyer-authorized documents uploaded yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {order.documents.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-4 w-4 text-[#1E3A8A]" />
                      <div>
                        <div className="font-semibold text-[#0F172A]">{doc.title}</div>
                        <div className="text-[11px] text-slate-500">{doc.document_type}</div>
                      </div>
                    </div>
                    <a
                      href={doc.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] hover:underline"
                    >
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
