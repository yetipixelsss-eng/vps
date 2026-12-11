'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function ContactPage() {
  const [form, setForm] = useState({
    fullName: '',
    companyName: '',
    email: '',
    phone: '',
    country: '',
    subject: '',
    message: '',
  });
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    try {
      await apiFetch('/cms/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setStatus({
        ok: true,
        msg: 'Your enquiry has been logged. Our sourcing team will contact you shortly.',
      });
      setForm({
        fullName: '',
        companyName: '',
        email: '',
        phone: '',
        country: '',
        subject: '',
        message: '',
      });
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Submission failed',
      });
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">Contact Us</p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        Connect With Variant Products Sourcing Inc.
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Sourcing Origin: India · International Buyer Desk: contact@vps-sourcing.com
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-2"
      >
        <input
          required
          placeholder="Full Name *"
          value={form.fullName}
          onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          placeholder="Company Name"
          value={form.companyName}
          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          required
          type="email"
          placeholder="Business Email *"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          placeholder="Phone Number"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          placeholder="Destination Country"
          value={form.country}
          onChange={(e) => setForm({ ...form, country: e.target.value })}
          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <input
          placeholder="Subject"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
        <textarea
          required
          rows={4}
          placeholder="Message *"
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
        />
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="rounded-lg bg-[#0F172A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
          >
            Submit Enquiry
          </button>
          {status && (
            <p
              className={`mt-3 text-sm font-medium ${
                status.ok ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {status.msg}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
