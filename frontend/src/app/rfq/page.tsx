'use client';

import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRfqBasket } from '@/context/RfqBasketContext';
import { apiFetch } from '@/lib/api';

export default function RfqSubmissionPage() {
  const { user, accessToken } = useAuth();
  const {
    items,
    updateQuantity,
    updateTargetPrice,
    removeProduct,
    clearBasket,
  } = useRfqBasket();

  const [form, setForm] = useState({
    destinationCountry: '',
    requiredDeliveryDate: '',
    customizationRequirements: '',
    packagingRequirements: '',
    comments: '',
  });
  const [files, setFiles] = useState<
    Array<{ url: string; originalName: string; mimeType?: string }>
  >([]);
  const [idemKey] = useState(() => `rfq-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ rfq_number?: string; error?: string } | null>(
    null,
  );

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !accessToken) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await apiFetch<{
        url: string;
        originalName: string;
        mimeType: string;
      }>('/storage/upload?folder=rfq-attachments', {
        method: 'POST',
        body: fd,
        token: accessToken,
      });
      setFiles((prev) => [...prev, uploaded]);
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : 'File upload failed' });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken || items.length === 0) return;
    setSubmitting(true);
    setResult(null);

    try {
      const res = await apiFetch<{ rfq_number: string }>('/rfqs', {
        method: 'POST',
        token: accessToken,
        headers: { 'Idempotency-Key': idemKey },
        body: JSON.stringify({
          destinationCountry: form.destinationCountry,
          requiredDeliveryDate: form.requiredDeliveryDate || undefined,
          customizationRequirements: form.customizationRequirements || undefined,
          packagingRequirements: form.packagingRequirements || undefined,
          comments: form.comments || undefined,
          referenceFiles: files,
          items: items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            targetPrice: i.targetPrice,
          })),
        }),
      });
      setResult({ rfq_number: res.rfq_number });
      clearBasket();
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : 'RFQ submission failed' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        Request for Quotation
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        Submit Multi-Product RFQ
      </h1>

      {result?.rfq_number && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <h2 className="text-lg font-bold text-emerald-900">
            RFQ Submitted Successfully — {result.rfq_number}
          </h2>
          <p className="mt-1 text-sm text-emerald-800">
            Your enquiry has been logged in VPS CRM. Track status and quotations inside your
            Buyer Portal.
          </p>
          <Link
            href="/portal"
            className="mt-4 inline-block rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Go to Buyer Portal
          </Link>
        </div>
      )}

      {!user || user.role !== 'buyer' ? (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <p className="text-sm font-bold text-[#0F172A]">
            Please sign in with a verified Buyer account to submit an RFQ.
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Your selected products ({items.length}) remain safely saved in your RFQ List.
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Login as Buyer
            </Link>
            <Link
              href="/register"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700"
            >
              Register Company
            </Link>
          </div>
        </div>
      ) : items.length === 0 && !result?.rfq_number ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
          <p className="text-base font-semibold text-slate-700">
            No products selected in your RFQ List yet.
          </p>
          <Link
            href="/catalogue"
            className="mt-4 inline-block rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Browse Product Catalogue
          </Link>
        </div>
      ) : items.length > 0 ? (
        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          {/* Selected Items */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#0F172A]">
              Selected Products ({items.length})
            </h2>
            <div className="mt-4 divide-y divide-slate-200">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                >
                  <div>
                    <div className="text-xs font-bold text-amber-700">{item.vpsSku}</div>
                    <div className="text-sm font-semibold text-slate-900">{item.name}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500">Quantity *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={item.quantity}
                        onChange={(e) =>
                          updateQuantity(item.productId, Number(e.target.value) || 1)
                        }
                        className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500">Target Price</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="Optional"
                        value={item.targetPrice ?? ''}
                        onChange={(e) =>
                          updateTargetPrice(
                            item.productId,
                            e.target.value ? Number(e.target.value) : undefined,
                          )
                        }
                        className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeProduct(item.productId)}
                      className="mt-4 rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Commercial Details */}
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Destination Country *
              </label>
              <input
                required
                placeholder="e.g. Germany, United States, UK"
                value={form.destinationCountry}
                onChange={(e) =>
                  setForm({ ...form, destinationCountry: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Required Delivery Date (Optional)
              </label>
              <input
                type="date"
                value={form.requiredDeliveryDate}
                onChange={(e) =>
                  setForm({ ...form, requiredDeliveryDate: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <input
              placeholder="Customization requirements (size, logo, finish)"
              value={form.customizationRequirements}
              onChange={(e) =>
                setForm({ ...form, customizationRequirements: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Packaging requirements (master carton, retail box)"
              value={form.packagingRequirements}
              onChange={(e) =>
                setForm({ ...form, packagingRequirements: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <textarea
              rows={3}
              placeholder="Additional comments"
              value={form.comments}
              onChange={(e) => setForm({ ...form, comments: e.target.value })}
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
            />
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Reference File Upload (PDF, JPG, PNG, XLSX, DOCX)
              </label>
              <input
                type="file"
                onChange={handleFileUpload}
                className="mt-1 text-xs text-slate-600"
              />
              {files.length > 0 && (
                <p className="mt-1 text-xs text-emerald-700">
                  Attached: {files.map((f) => f.originalName).join(', ')}
                </p>
              )}
            </div>
          </div>

          {result?.error && <p className="text-sm text-red-600">{result.error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#0F172A] px-8 py-3.5 text-sm font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
          >
            {submitting ? 'Submitting RFQ...' : 'Submit RFQ'}
          </button>
        </form>
      ) : null}
    </div>
  );
}
