'use client';

import { ArrowLeft, Download, FileCheck2 } from 'lucide-react';
import { useState } from 'react';
import { ApiError, apiFetch, getApiBaseUrl } from '@/lib/api';
import { BuyerQuotationDetail, QuotationLineItem } from '@/types/vps';
import { StatusBadge } from './StatusBadge';

type LineDecision = 'Approved' | 'Rejected' | 'Revision Requested';

interface DraftDecision {
  decision: LineDecision;
  confirmedQuantity: string;
  comment: string;
}

function buildInitialDrafts(items: QuotationLineItem[]): Record<string, DraftDecision> {
  const map: Record<string, DraftDecision> = {};
  for (const item of items) {
    map[item.id] = {
      decision:
        item.buyer_decision === 'Rejected' || item.buyer_decision === 'Revision Requested'
          ? item.buyer_decision
          : 'Approved',
      confirmedQuantity: String(item.buyer_confirmed_quantity ?? item.quoted_quantity),
      comment: item.buyer_comment || '',
    };
  }
  return map;
}

export function QuotationReviewPanel({
  quotation,
  accessToken,
  onBack,
  onResponded,
}: {
  quotation: BuyerQuotationDetail;
  accessToken: string;
  onBack: () => void;
  onResponded: (updatedStatus: string) => Promise<void> | void;
}) {
  const latestVersion = quotation.versions[0];
  const [drafts, setDrafts] = useState<Record<string, DraftDecision>>(() =>
    latestVersion ? buildInitialDrafts(latestVersion.items) : {},
  );
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isLocked = ['Withdrawn', 'Expired', 'Converted'].includes(quotation.status);

  function updateDraft(itemId: string, patch: Partial<DraftDecision>) {
    setDrafts((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], ...patch },
    }));
  }

  async function handleDownloadPdf() {
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/quotations/${quotation.id}/pdf`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error(`Failed to download PDF (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${quotation.quotation_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download quotation PDF');
    } finally {
      setDownloading(false);
    }
  }

  async function handleSubmitDecisions(e: React.FormEvent) {
    e.preventDefault();
    if (!latestVersion) return;

    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const decisions = latestVersion.items.map((item) => {
        const draft = drafts[item.id];
        const qty = Number(draft?.confirmedQuantity);
        return {
          itemId: item.id,
          decision: draft?.decision || 'Approved',
          ...(Number.isFinite(qty) && qty >= 1 ? { confirmedQuantity: Math.floor(qty) } : {}),
          ...(draft?.comment?.trim() ? { comment: draft.comment.trim() } : {}),
        };
      });

      const res = await apiFetch<{ message: string; status: string }>(
        `/quotations/${quotation.id}/respond`,
        {
          method: 'POST',
          token: accessToken,
          body: JSON.stringify({ decisions }),
        },
      );
      setFeedback(`Response recorded. Quotation status updated to "${res.status}".`);
      await onResponded(res.status);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Failed to submit quotation response.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E3A8A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Quotations
        </button>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[#1E3A8A] hover:text-[#1E3A8A] disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" />
          {downloading ? 'Downloading PDF...' : 'Download 12-Col PDF'}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-extrabold text-[#0F172A]">
                {quotation.quotation_number}
              </h2>
              <StatusBadge status={quotation.status} />
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                v{quotation.current_version}
              </span>
            </div>
            {quotation.rfq_number && (
              <p className="mt-1 text-xs text-slate-500">
                Linked RFQ: <span className="font-mono font-semibold">{quotation.rfq_number}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-3">
            <div>
              <span className="text-slate-500">Incoterms:</span>{' '}
              <strong className="text-slate-800">{latestVersion?.incoterms || quotation.incoterms || 'TBD'}</strong>
            </div>
            <div>
              <span className="text-slate-500">Payment:</span>{' '}
              <strong className="text-slate-800">
                {latestVersion?.payment_terms || quotation.payment_terms || 'TBD'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Valid Until:</span>{' '}
              <strong className="text-slate-800">
                {quotation.valid_until ? String(quotation.valid_until).slice(0, 10) : '—'}
              </strong>
            </div>
          </div>
        </div>

        {latestVersion ? (
          <form onSubmit={handleSubmitDecisions} className="mt-5 space-y-5">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                    <th className="px-3 py-2.5">SKU &amp; Product</th>
                    <th className="px-3 py-2.5">Specs</th>
                    <th className="px-3 py-2.5">Quoted Qty</th>
                    <th className="px-3 py-2.5">Unit Price</th>
                    <th className="px-3 py-2.5">Lead Time</th>
                    <th className="px-3 py-2.5">Decision</th>
                    <th className="px-3 py-2.5">Confirmed Qty</th>
                    <th className="px-3 py-2.5">Comment / Revision Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestVersion.items.map((item) => {
                    const draft = drafts[item.id] || {
                      decision: 'Approved' as LineDecision,
                      confirmedQuantity: String(item.quoted_quantity),
                      comment: '',
                    };
                    return (
                      <tr key={item.id} className="align-top">
                        <td className="px-3 py-3">
                          <div className="font-mono text-[11px] font-semibold text-[#1E3A8A]">
                            {item.vps_sku}
                          </div>
                          <div className="mt-0.5 font-semibold text-[#0F172A]">
                            {item.product_description}
                          </div>
                          {item.remarks && (
                            <div className="mt-0.5 text-[11px] text-slate-500">{item.remarks}</div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <div>{item.material || '—'}</div>
                          {item.dimensions && <div className="text-[11px]">{item.dimensions}</div>}
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-800">
                          {item.quoted_quantity}
                          {item.moq && (
                            <div className="text-[11px] text-slate-500">MOQ {item.moq}</div>
                          )}
                        </td>
                        <td className="px-3 py-3 font-semibold text-[#0F172A]">
                          {item.currency} {Number(item.unit_price).toFixed(2)}
                        </td>
                        <td className="px-3 py-3 text-slate-600">{item.lead_time || '—'}</td>
                        <td className="px-3 py-3">
                          <select
                            aria-label={`Decision for ${item.vps_sku}`}
                            disabled={isLocked}
                            value={draft.decision}
                            onChange={(e) =>
                              updateDraft(item.id, { decision: e.target.value as LineDecision })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                          >
                            <option value="Approved">Approved</option>
                            <option value="Revision Requested">Revision Requested</option>
                            <option value="Rejected">Rejected</option>
                          </select>
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="number"
                            min={1}
                            disabled={isLocked || draft.decision === 'Rejected'}
                            aria-label={`Confirmed quantity for ${item.vps_sku}`}
                            value={draft.confirmedQuantity}
                            onChange={(e) =>
                              updateDraft(item.id, { confirmedQuantity: e.target.value })
                            }
                            className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="text"
                            disabled={isLocked}
                            aria-label={`Comment for ${item.vps_sku}`}
                            value={draft.comment}
                            onChange={(e) => updateDraft(item.id, { comment: e.target.value })}
                            placeholder="Optional remarks..."
                            className="w-44 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {feedback && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                {feedback}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            {!isLocked && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <p className="text-xs text-slate-500">
                  Submitting decisions updates VPS commercial team — orders are confirmed by VPS
                  after final commercial &amp; supplier review.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-[#0F172A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1E3A8A] disabled:opacity-60"
                >
                  {submitting ? 'Submitting Response...' : 'Submit Line-Item Response'}
                </button>
              </div>
            )}
          </form>
        ) : (
          <p className="mt-4 text-sm text-slate-500">No line items attached to this quotation.</p>
        )}
      </div>
    </div>
  );
}
