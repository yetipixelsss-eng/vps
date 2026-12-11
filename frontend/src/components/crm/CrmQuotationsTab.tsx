'use client';

import { Download, Plus, Send, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { PaginatedResponse } from '@/types/vps';

export interface CrmQuotationRow {
  id: string;
  quotation_number: string;
  buyer_company_id: string;
  buyer_company_name: string;
  rfq_id: string | null;
  rfq_number: string | null;
  current_version: number;
  status: string;
  currency: string;
  incoterms: string | null;
  payment_terms: string | null;
  valid_until: string | null;
  created_at: string;
}

export function CrmQuotationsTab({
  accessToken,
  userRole,
  prefillRfq,
  onClearPrefill,
  onOrderConfirmed,
}: {
  accessToken: string;
  userRole: string;
  prefillRfq?: { id: string; buyer_company_id: string; buyer_company_name: string } | null;
  onClearPrefill?: () => void;
  onOrderConfirmed?: () => void;
}) {
  const [quotations, setQuotations] = useState<CrmQuotationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(Boolean(prefillRfq));
  const [createForm, setCreateForm] = useState({
    buyerCompanyId: prefillRfq?.buyer_company_id || '',
    rfqId: prefillRfq?.id || '',
    incoterms: 'FOB Mundra',
    paymentTerms: '30% Advance, 70% against BL',
    vpsSku: 'VPS-HD-001',
    productDescription: 'Hand-Hammered Brass Vase',
    quotedQuantity: '250',
    unitPrice: '16.50',
    leadTime: '35-45 days',
  });

  const [confirmTarget, setConfirmTarget] = useState<CrmQuotationRow | null>(null);
  const [confirmForm, setConfirmForm] = useState({
    buyerPoReference: '',
    deliveryDestination: '',
    incoterms: 'FOB Mundra',
    paymentTerms: '30% Advance, 70% against BL',
    commercialTermsConfirmed: false,
    supplierAvailabilityConfirmed: false,
  });

  const canConfirmOrder = ['super_admin', 'admin', 'sales_manager'].includes(userRole);

  useEffect(() => {
    if (prefillRfq) {
      setShowCreate(true);
      setCreateForm((p) => ({
        ...p,
        buyerCompanyId: prefillRfq.buyer_company_id,
        rfqId: prefillRfq.id,
      }));
    }
  }, [prefillRfq]);

  const loadQuotations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await apiFetch<PaginatedResponse<CrmQuotationRow>>('/quotations?limit=50', {
        token: accessToken,
      });
      setQuotations(page.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quotations');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadQuotations();
  }, [loadQuotations]);

  async function handleCreateQuotation(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const created = await apiFetch<{ quotation_number: string }>('/quotations', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          buyerCompanyId: createForm.buyerCompanyId.trim(),
          ...(createForm.rfqId.trim() ? { rfqId: createForm.rfqId.trim() } : {}),
          incoterms: createForm.incoterms.trim(),
          paymentTerms: createForm.paymentTerms.trim(),
          items: [
            {
              vpsSku: createForm.vpsSku.trim(),
              productDescription: createForm.productDescription.trim(),
              quotedQuantity: Number(createForm.quotedQuantity),
              unitPrice: Number(createForm.unitPrice),
              leadTime: createForm.leadTime.trim() || undefined,
            },
          ],
        }),
      });
      setFeedback(`Quotation ${created.quotation_number} created as Draft.`);
      setShowCreate(false);
      onClearPrefill?.();
      await loadQuotations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create quotation');
    }
  }

  async function handleSend(id: string) {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/quotations/${id}/send`, { method: 'POST', token: accessToken });
      setFeedback('Quotation sent to buyer.');
      await loadQuotations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send quotation');
    }
  }

  async function handleWithdraw(id: string) {
    setError(null);
    try {
      await apiFetch(`/quotations/${id}/withdraw`, { method: 'POST', token: accessToken });
      await loadQuotations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to withdraw quotation');
    }
  }

  async function handleDownloadPdf(q: CrmQuotationRow) {
    try {
      const res = await fetch(`${getApiBaseUrl()}/quotations/${q.id}/pdf`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error(`PDF download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${q.quotation_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download PDF');
    }
  }

  async function handleConfirmOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmTarget) return;
    setError(null);
    setFeedback(null);
    try {
      const order = await apiFetch<{ order_number: string }>('/orders/confirm-from-quotation', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          quotationId: confirmTarget.id,
          buyerPoReference: confirmForm.buyerPoReference.trim(),
          deliveryDestination: confirmForm.deliveryDestination.trim(),
          incoterms: confirmForm.incoterms.trim(),
          paymentTerms: confirmForm.paymentTerms.trim(),
          commercialTermsConfirmed: confirmForm.commercialTermsConfirmed,
          supplierAvailabilityConfirmed: confirmForm.supplierAvailabilityConfirmed,
        }),
      });
      setFeedback(`Order ${order.order_number} confirmed under Commercial Control Gate.`);
      setConfirmTarget(null);
      await loadQuotations();
      onOrderConfirmed?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to confirm order');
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

      {confirmTarget && (
        <form
          onSubmit={handleConfirmOrder}
          className="rounded-2xl border border-amber-300 bg-amber-50/60 p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-700" />
              <h3 className="text-base font-bold text-[#0F172A]">
                Confirm Order from {confirmTarget.quotation_number} (Commercial Control Gate)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setConfirmTarget(null)}
              className="text-xs font-semibold text-slate-600 underline"
            >
              Cancel
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
            <div>
              <label htmlFor="ord-po" className="block font-semibold text-slate-700">
                Buyer PO Reference *
              </label>
              <input
                id="ord-po"
                required
                value={confirmForm.buyerPoReference}
                onChange={(e) => setConfirmForm((p) => ({ ...p, buyerPoReference: e.target.value }))}
                placeholder="PO-NL-2026-01"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ord-dest" className="block font-semibold text-slate-700">
                Delivery Destination *
              </label>
              <input
                id="ord-dest"
                required
                value={confirmForm.deliveryDestination}
                onChange={(e) =>
                  setConfirmForm((p) => ({ ...p, deliveryDestination: e.target.value }))
                }
                placeholder="Hamburg Port, Germany"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ord-incoterms" className="block font-semibold text-slate-700">
                Incoterms *
              </label>
              <input
                id="ord-incoterms"
                required
                value={confirmForm.incoterms}
                onChange={(e) => setConfirmForm((p) => ({ ...p, incoterms: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="ord-pay" className="block font-semibold text-slate-700">
                Payment Terms *
              </label>
              <input
                id="ord-pay"
                required
                value={confirmForm.paymentTerms}
                onChange={(e) => setConfirmForm((p) => ({ ...p, paymentTerms: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2 text-xs text-slate-800">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={confirmForm.commercialTermsConfirmed}
                onChange={(e) =>
                  setConfirmForm((p) => ({ ...p, commercialTermsConfirmed: e.target.checked }))
                }
              />
              Commercial terms &amp; buyer PO verified (BRD §9.6)
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={confirmForm.supplierAvailabilityConfirmed}
                onChange={(e) =>
                  setConfirmForm((p) => ({ ...p, supplierAvailabilityConfirmed: e.target.checked }))
                }
              />
              Factory capacity &amp; supplier availability confirmed
            </label>
          </div>

          <button
            type="submit"
            className="mt-4 rounded-xl bg-[#0F172A] px-5 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A]"
          >
            Confirm &amp; Create Order
          </button>
        </form>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateQuotation}
          className="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0F172A]">Create Draft Quotation</h3>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                onClearPrefill?.();
              }}
              className="text-xs font-semibold text-slate-500 underline"
            >
              Close
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
            <div>
              <label htmlFor="q-buyer-id" className="block font-semibold text-slate-700">
                Buyer Company UUID *
              </label>
              <input
                id="q-buyer-id"
                required
                value={createForm.buyerCompanyId}
                onChange={(e) => setCreateForm((p) => ({ ...p, buyerCompanyId: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label htmlFor="q-rfq-id" className="block font-semibold text-slate-700">
                RFQ UUID (optional)
              </label>
              <input
                id="q-rfq-id"
                value={createForm.rfqId}
                onChange={(e) => setCreateForm((p) => ({ ...p, rfqId: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label htmlFor="q-incoterms" className="block font-semibold text-slate-700">
                Incoterms
              </label>
              <input
                id="q-incoterms"
                value={createForm.incoterms}
                onChange={(e) => setCreateForm((p) => ({ ...p, incoterms: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="q-sku" className="block font-semibold text-slate-700">
                Line SKU *
              </label>
              <input
                id="q-sku"
                required
                value={createForm.vpsSku}
                onChange={(e) => setCreateForm((p) => ({ ...p, vpsSku: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label htmlFor="q-desc" className="block font-semibold text-slate-700">
                Description *
              </label>
              <input
                id="q-desc"
                required
                value={createForm.productDescription}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, productDescription: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="q-qty" className="block font-semibold text-slate-700">
                  Qty *
                </label>
                <input
                  id="q-qty"
                  type="number"
                  min={1}
                  required
                  value={createForm.quotedQuantity}
                  onChange={(e) => setCreateForm((p) => ({ ...p, quotedQuantity: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
              <div>
                <label htmlFor="q-price" className="block font-semibold text-slate-700">
                  Unit USD *
                </label>
                <input
                  id="q-price"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  value={createForm.unitPrice}
                  onChange={(e) => setCreateForm((p) => ({ ...p, unitPrice: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2"
                />
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="mt-4 rounded-xl bg-[#0F172A] px-5 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A]"
          >
            Save Draft Quotation
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#0F172A]">Quotations Management</h2>
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Quotation
          </button>
        </div>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading quotations...</p>
        ) : quotations.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No quotations created yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="px-3 py-2.5">Quotation #</th>
                  <th className="px-3 py-2.5">Buyer</th>
                  <th className="px-3 py-2.5">Ver</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quotations.map((q) => (
                  <tr key={q.id}>
                    <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">
                      {q.quotation_number}
                    </td>
                    <td className="px-3 py-3">{q.buyer_company_name}</td>
                    <td className="px-3 py-3">v{q.current_version}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={q.status} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-3">
                        {q.status === 'Draft' && canConfirmOrder && (
                          <button
                            type="button"
                            onClick={() => handleSend(q.id)}
                            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                          >
                            <Send className="h-3 w-3" /> Send
                          </button>
                        )}
                        {['Accepted', 'Partially Accepted'].includes(q.status) && canConfirmOrder && (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmTarget(q);
                              setConfirmForm((p) => ({
                                ...p,
                                incoterms: q.incoterms || p.incoterms,
                                paymentTerms: q.payment_terms || p.paymentTerms,
                              }));
                            }}
                            className="font-bold text-[#1E3A8A] hover:underline"
                          >
                            Confirm Order
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(q)}
                          className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#1E3A8A]"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </button>
                        {!['Withdrawn', 'Converted'].includes(q.status) && canConfirmOrder && (
                          <button
                            type="button"
                            onClick={() => handleWithdraw(q.id)}
                            className="text-red-600 hover:underline"
                          >
                            Withdraw
                          </button>
                        )}
                      </div>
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
