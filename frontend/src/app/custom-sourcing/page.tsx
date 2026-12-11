'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function CustomSourcingPage() {
  const { user, accessToken } = useAuth();
  const [form, setForm] = useState({
    productDescription: '',
    materialPreference: '',
    dimensions: '',
    finishPreference: '',
    estimatedQuantity: '',
    targetPrice: '',
    destinationCountry: '',
    additionalRequirements: '',
  });
  const [files, setFiles] = useState<
    Array<{ url: string; originalName: string; mimeType?: string }>
  >([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ request_number?: string; error?: string } | null>(
    null,
  );

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !accessToken) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const uploaded = await apiFetch<{
        url: string;
        originalName: string;
        mimeType: string;
      }>('/storage/upload?folder=custom-sourcing', {
        method: 'POST',
        body: fd,
        token: accessToken,
      });
      setFiles((prev) => [...prev, uploaded]);
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : 'Upload failed' });
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setResult(null);
    try {
      const res = await apiFetch<{ request_number: string }>('/rfqs/custom-sourcing', {
        method: 'POST',
        token: accessToken,
        headers: { 'Idempotency-Key': `csr-${Date.now()}-${Math.random()}` },
        body: JSON.stringify({
          productDescription: form.productDescription,
          materialPreference: form.materialPreference || undefined,
          dimensions: form.dimensions || undefined,
          finishPreference: form.finishPreference || undefined,
          estimatedQuantity: form.estimatedQuantity
            ? Number(form.estimatedQuantity)
            : undefined,
          targetPrice: form.targetPrice ? Number(form.targetPrice) : undefined,
          destinationCountry: form.destinationCountry,
          additionalRequirements: form.additionalRequirements || undefined,
          referenceFiles: files,
        }),
      });
      setResult({ request_number: res.request_number });
      setForm({
        productDescription: '',
        materialPreference: '',
        dimensions: '',
        finishPreference: '',
        estimatedQuantity: '',
        targetPrice: '',
        destinationCountry: '',
        additionalRequirements: '',
      });
      setFiles([]);
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : 'Submission failed' });
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        Custom Sourcing Request
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        Source Off-Catalogue or Custom-Developed Products
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Submit product specifications, drawings, or reference photos. VPS will match your
        brief with qualified Indian manufacturers.
      </p>

      {!user || user.role !== 'buyer' ? (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <p className="text-sm font-bold text-[#0F172A]">
            Sign in with a verified Buyer account to submit a tracked Custom Sourcing
            Request.
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Buyer Login
            </Link>
            <Link
              href="/register"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700"
            >
              Register Buyer Company
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-2"
        >
          <textarea
            required
            rows={3}
            placeholder="Product description & intended use *"
            value={form.productDescription}
            onChange={(e) =>
              setForm({ ...form, productDescription: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
          />
          <input
            placeholder="Material preference"
            value={form.materialPreference}
            onChange={(e) =>
              setForm({ ...form, materialPreference: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            placeholder="Dimensions (e.g. 40 x 40 x 55 cm)"
            value={form.dimensions}
            onChange={(e) => setForm({ ...form, dimensions: e.target.value })}
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            placeholder="Finish preference"
            value={form.finishPreference}
            onChange={(e) =>
              setForm({ ...form, finishPreference: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            required
            placeholder="Destination Country *"
            value={form.destinationCountry}
            onChange={(e) =>
              setForm({ ...form, destinationCountry: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="number"
            min={1}
            placeholder="Estimated Quantity"
            value={form.estimatedQuantity}
            onChange={(e) =>
              setForm({ ...form, estimatedQuantity: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            placeholder="Target Unit Price (USD)"
            value={form.targetPrice}
            onChange={(e) => setForm({ ...form, targetPrice: e.target.value })}
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Packaging, compliance, or additional requirements"
            value={form.additionalRequirements}
            onChange={(e) =>
              setForm({ ...form, additionalRequirements: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
          />

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Upload Reference Images / Drawings / Spec Docs (PDF, JPG, PNG, XLSX, DOCX)
            </label>
            <input
              type="file"
              onChange={handleFileUpload}
              className="mt-1.5 text-xs text-slate-600"
            />
            {uploading && <p className="mt-1 text-xs text-slate-500">Uploading...</p>}
            {files.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-emerald-700">
                {files.map((f, i) => (
                  <li key={i}>Attached: {f.originalName}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="rounded-lg bg-[#0F172A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
            >
              Submit Custom Sourcing Request
            </button>
            {result?.request_number && (
              <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
                Submitted! Request Number: {result.request_number}. Track it in your{' '}
                <Link href="/portal" className="underline">
                  Buyer Portal
                </Link>
                .
              </p>
            )}
            {result?.error && <p className="mt-2 text-sm text-red-600">{result.error}</p>}
          </div>
        </form>
      )}
    </div>
  );
}
