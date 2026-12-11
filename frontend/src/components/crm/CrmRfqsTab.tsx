'use client';

import { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { apiFetch } from '@/lib/api';
import { PaginatedResponse } from '@/types/vps';

export interface CrmRfqRow {
  id: string;
  rfq_number: string;
  buyer_company_id: string;
  buyer_company_name: string;
  buyer_country: string;
  contact_person: string;
  destination_country: string;
  status: string;
  item_count: string | number;
  assigned_to_name: string | null;
  created_at: string;
}

export interface CrmCustomSourcingRow {
  id: string;
  request_number: string;
  buyer_company_id: string;
  buyer_company_name: string;
  product_description: string;
  destination_country: string;
  estimated_quantity: number | null;
  status: string;
  created_at: string;
}

const RFQ_STATUSES = [
  'Draft',
  'Submitted',
  'Under Review',
  'Supplier Enquiry',
  'Quotation Preparation',
  'Quotation Sent',
  'Revision Requested',
  'Approved',
  'Rejected',
  'Converted',
  'Closed',
];

const CSR_STATUSES = [
  'Submitted',
  'Under Review',
  'Sourcing in Progress',
  'Supplier Identified',
  'Sample / Development',
  'Quotation Preparation',
  'Quotation Sent',
  'Closed',
];

export function CrmRfqsTab({
  accessToken,
  onCreateQuotationFromRfq,
}: {
  accessToken: string;
  onCreateQuotationFromRfq?: (rfq: CrmRfqRow) => void;
}) {
  const [rfqs, setRfqs] = useState<CrmRfqRow[]>([]);
  const [customRequests, setCustomRequests] = useState<CrmCustomSourcingRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}&limit=50` : '?limit=50';
      const [rfqPage, csrPage] = await Promise.all([
        apiFetch<PaginatedResponse<CrmRfqRow>>(`/rfqs${qs}`, { token: accessToken }),
        apiFetch<PaginatedResponse<CrmCustomSourcingRow>>('/rfqs/custom-sourcing?limit=50', {
          token: accessToken,
        }),
      ]);
      setRfqs(rfqPage.items || []);
      setCustomRequests(csrPage.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load RFQs');
    } finally {
      setLoading(false);
    }
  }, [accessToken, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleRfqStatusChange(rfqId: string, status: string) {
    try {
      await apiFetch(`/rfqs/${rfqId}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update RFQ status');
    }
  }

  async function handleCsrStatusChange(id: string, status: string) {
    try {
      await apiFetch(`/rfqs/custom-sourcing/${id}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update custom sourcing status');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F172A]">Buyer RFQs Pipeline</h2>
          <select
            aria-label="Filter RFQs by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="">All Statuses</option>
            {RFQ_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading RFQs...</p>
        ) : rfqs.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No RFQs matching filter.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="px-3 py-2.5">RFQ #</th>
                  <th className="px-3 py-2.5">Buyer Company</th>
                  <th className="px-3 py-2.5">Dest.</th>
                  <th className="px-3 py-2.5">Items</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Update Status</th>
                  <th className="px-3 py-2.5">Quotation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rfqs.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">{r.rfq_number}</td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-800">{r.buyer_company_name}</div>
                      <div className="text-[11px] text-slate-500">{r.contact_person}</div>
                    </td>
                    <td className="px-3 py-3">{r.destination_country}</td>
                    <td className="px-3 py-3">{r.item_count}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Status for ${r.rfq_number}`}
                        value={r.status}
                        onChange={(e) => handleRfqStatusChange(r.id, e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {RFQ_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      {onCreateQuotationFromRfq && (
                        <button
                          type="button"
                          onClick={() => onCreateQuotationFromRfq(r)}
                          className="font-semibold text-[#1E3A8A] hover:underline"
                        >
                          Prepare Quote
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-[#0F172A]">Off-Catalogue Custom Sourcing Requests</h2>
        {customRequests.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No custom sourcing requests submitted.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {customRequests.map((csr) => (
              <div
                key={csr.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#0F172A]">{csr.request_number}</span>
                    <StatusBadge status={csr.status} />
                    <span className="text-slate-500">· {csr.buyer_company_name}</span>
                  </div>
                  <p className="mt-1 font-medium text-slate-800">{csr.product_description}</p>
                  <p className="mt-0.5 text-slate-500">
                    {csr.destination_country}
                    {csr.estimated_quantity ? ` · Est. Qty ${csr.estimated_quantity}` : ''}
                  </p>
                </div>
                <select
                  aria-label={`Custom sourcing status for ${csr.request_number}`}
                  value={csr.status}
                  onChange={(e) => handleCsrStatusChange(csr.id, e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {CSR_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
