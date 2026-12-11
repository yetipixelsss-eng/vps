'use client';

import { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { apiFetch } from '@/lib/api';
import { PaginatedResponse } from '@/types/vps';

export interface CrmOrderRow {
  id: string;
  order_number: string;
  buyer_company_name: string;
  quotation_number: string;
  buyer_po_reference: string | null;
  delivery_destination: string | null;
  status: string;
  created_at: string;
}

const ORDER_STATUSES = [
  'Pending Confirmation',
  'Confirmed',
  'Supplier Assigned',
  'Production Pending',
  'Production Started',
  'Production In Progress',
  'Production Completed',
  'Quality Inspection',
  'Inspection Passed',
  'Rework Required',
  'Packaging',
  'Ready for Dispatch',
  'Dispatched',
  'Delivered',
  'Closed',
];

export function CrmOrdersTab({ accessToken }: { accessToken: string }) {
  const [orders, setOrders] = useState<CrmOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [docOrderId, setDocOrderId] = useState<string | null>(null);
  const [docForm, setDocForm] = useState({
    documentType: 'Commercial Invoice',
    title: '',
    fileUrl: '',
    isBuyerVisible: true,
  });

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await apiFetch<PaginatedResponse<CrmOrderRow>>('/orders?limit=50', {
        token: accessToken,
      });
      setOrders(page.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleStatusUpdate(orderId: string, status: string) {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/orders/${orderId}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      setFeedback(`Order status updated to "${status}".`);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status');
    }
  }

  async function handleAttachDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!docOrderId) return;
    setError(null);
    try {
      await apiFetch(`/orders/${docOrderId}/documents`, {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify(docForm),
      });
      setFeedback('Document attached to order.');
      setDocOrderId(null);
      setDocForm({ documentType: 'Commercial Invoice', title: '', fileUrl: '', isBuyerVisible: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to attach document');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      {docOrderId && (
        <form onSubmit={handleAttachDoc} className="rounded-2xl border border-slate-200 bg-white p-6 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A]">Attach Order Document</h3>
            <button type="button" onClick={() => setDocOrderId(null)} className="underline text-slate-500">
              Cancel
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <select
              value={docForm.documentType}
              onChange={(e) => setDocForm((p) => ({ ...p, documentType: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value="Commercial Invoice">Commercial Invoice</option>
              <option value="Packing List">Packing List</option>
              <option value="Bill of Lading">Bill of Lading</option>
              <option value="Inspection Certificate">Inspection Certificate</option>
              <option value="Certificate of Origin">Certificate of Origin</option>
            </select>
            <input
              required
              placeholder="Document Title"
              value={docForm.title}
              onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
            <input
              required
              placeholder="File URL (https://...)"
              value={docForm.fileUrl}
              onChange={(e) => setDocForm((p) => ({ ...p, fileUrl: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <label className="mt-3 flex items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={docForm.isBuyerVisible}
              onChange={(e) => setDocForm((p) => ({ ...p, isBuyerVisible: e.target.checked }))}
            />
            Visible to buyer in Buyer Portal
          </label>
          <button
            type="submit"
            className="mt-4 rounded-lg bg-[#0F172A] px-4 py-2 font-bold text-white hover:bg-[#1E3A8A]"
          >
            Attach Document
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-[#0F172A]">Orders &amp; Production Execution</h2>
        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No confirmed orders yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="px-3 py-2.5">Order #</th>
                  <th className="px-3 py-2.5">Buyer</th>
                  <th className="px-3 py-2.5">PO Ref</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Advance Milestone</th>
                  <th className="px-3 py-2.5">Documents</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">{o.order_number}</td>
                    <td className="px-3 py-3">{o.buyer_company_name}</td>
                    <td className="px-3 py-3">{o.buyer_po_reference || '—'}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Order status for ${o.order_number}`}
                        value={o.status}
                        onChange={(e) => handleStatusUpdate(o.id, e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => setDocOrderId(o.id)}
                        className="font-semibold text-[#1E3A8A] hover:underline"
                      >
                        Attach Doc
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
