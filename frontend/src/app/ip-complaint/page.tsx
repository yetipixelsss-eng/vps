'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function IpComplaintPage() {
  const [form, setForm] = useState({
    productReference: '',
    complainantName: '',
    complainantEmail: '',
    complainantCompany: '',
    description: '',
  });
  const [result, setResult] = useState<{ complaint_number?: string; error?: string } | null>(
    null,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setResult(null);
    try {
      const res = await apiFetch<{ complaint_number: string }>('/cms/ip-complaints', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setResult({ complaint_number: res.complaint_number });
      setForm({
        productReference: '',
        complainantName: '',
        complainantEmail: '',
        complainantCompany: '',
        description: '',
      });
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : 'Submission failed' });
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        Copyright &amp; IP Governance
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        Submit an IP / Copyright Complaint
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        VPS respects lawful intellectual property rights. Submit disputed product URLs or
        SKUs below for investigation and listing review.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <input
          required
          placeholder="Disputed Product URL or VPS SKU *"
          value={form.productReference}
          onChange={(e) => setForm({ ...form, productReference: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            required
            placeholder="Complainant Full Name *"
            value={form.complainantName}
            onChange={(e) => setForm({ ...form, complainantName: e.target.value })}
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Complainant Email *"
            value={form.complainantEmail}
            onChange={(e) => setForm({ ...form, complainantEmail: e.target.value })}
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>
        <input
          placeholder="Company / Rights Holder Organization"
          value={form.complainantCompany}
          onChange={(e) => setForm({ ...form, complainantCompany: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <textarea
          required
          rows={4}
          placeholder="Describe the IP right, registration details, and basis of complaint *"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#0F172A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
        >
          Submit IP Complaint
        </button>

        {result?.complaint_number && (
          <p className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            Complaint recorded. Reference Number: {result.complaint_number}
          </p>
        )}
        {result?.error && <p className="text-sm text-red-600">{result.error}</p>}
      </form>
    </div>
  );
}
