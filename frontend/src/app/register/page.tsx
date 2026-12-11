'use client';

import { CheckCircle2, MailCheck, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { BUSINESS_TYPES } from '@/types/vps';

interface RegisterResponse {
  message: string;
  userId: string;
  companyId: string;
  devVerificationToken?: string;
}

export default function RegisterPage() {
  const [form, setForm] = useState({
    companyName: '',
    contactPerson: '',
    email: '',
    phone: '',
    country: '',
    website: '',
    businessType: 'Importer' as (typeof BUSINESS_TYPES)[number],
    productInterest: '',
    address: '',
    password: '',
    confirmPassword: '',
    termsAccepted: false,
    privacyAccepted: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState<RegisterResponse | null>(null);

  const [verifyToken, setVerifyToken] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (form.password.length < 8 || !/^(?=.*[A-Za-z])(?=.*\d).+$/.test(form.password)) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!form.termsAccepted || !form.privacyAccepted) {
      setError('You must accept both Terms & Conditions and the Privacy Policy.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<RegisterResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          companyName: form.companyName,
          contactPerson: form.contactPerson,
          email: form.email,
          phone: form.phone,
          country: form.country,
          website: form.website.trim() || undefined,
          businessType: form.businessType,
          productInterest: form.productInterest.trim() || undefined,
          address: form.address.trim() || undefined,
          password: form.password,
          termsAccepted: form.termsAccepted,
          privacyAccepted: form.privacyAccepted,
        }),
      });
      setRegistered(res);
      if (res.devVerificationToken) {
        setVerifyToken(res.devVerificationToken);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyToken.trim()) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await apiFetch<{ message: string; email: string }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token: verifyToken.trim() }),
      });
      setVerifiedEmail(res.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email verification failed');
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Left B2B Value Panel */}
        <div className="lg:col-span-5">
          <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
            Buyer Onboarding
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
            Register Your Buyer Company
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Create an international buyer account to submit multi-product RFQs, download
            standardized 12-column Quotation PDFs, approve quoted line items, and track
            order milestones.
          </p>

          <div className="mt-8 space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="text-sm font-bold text-[#0F172A]">What You Get in Buyer Portal</h2>
            {[
              'Multi-product RFQ submission & Custom Sourcing requests',
              'Side-by-side quotation review, PDF downloads & revisions',
              'Controlled order tracking & authorized export documents',
              'Dedicated company account ready for multi-user expansion',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-xs text-slate-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <p className="mt-6 text-xs text-slate-500">
            Already registered?{' '}
            <Link href="/login" className="font-semibold text-[#1E3A8A] underline">
              Sign in to Buyer Portal
            </Link>
          </p>
        </div>

        {/* Right Form / Verification Panel */}
        <div className="lg:col-span-7">
          {verifiedEmail ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              <h2 className="mt-4 text-2xl font-extrabold text-emerald-950">
                Email Verified Successfully
              </h2>
              <p className="mt-2 text-sm text-emerald-900">
                Your account (<strong>{verifiedEmail}</strong>) is verified and ready.
              </p>
              <Link
                href="/login"
                className="mt-6 inline-block rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white hover:bg-[#1E3A8A]"
              >
                Continue to Login
              </Link>
            </div>
          ) : registered ? (
            <form
              onSubmit={handleVerifyEmail}
              className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs"
            >
              <MailCheck className="h-10 w-10 text-[#1E3A8A]" />
              <h2 className="mt-3 text-xl font-extrabold text-[#0F172A]">
                Verify Your Business Email
              </h2>
              <p className="mt-2 text-sm text-slate-600">{registered.message}</p>

              {registered.devVerificationToken && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  <strong>Development Mode:</strong> Verification token pre-filled below so you
                  can verify immediately without configuring SMTP.
                </div>
              )}

              <div className="mt-5">
                <label
                  htmlFor="verify-token"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Verification Token *
                </label>
                <input
                  id="verify-token"
                  required
                  value={verifyToken}
                  onChange={(e) => setVerifyToken(e.target.value)}
                  placeholder="Paste email verification token"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono"
                />
              </div>

              {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={verifying}
                className="mt-5 rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
              >
                {verifying ? 'Verifying...' : 'Verify Email'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegister}
              className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-2 sm:p-8"
            >
              <div>
                <label htmlFor="companyName" className="text-xs font-semibold text-slate-700">
                  Company Name *
                </label>
                <input
                  id="companyName"
                  required
                  placeholder="e.g. Nordic Living GmbH"
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="contactPerson" className="text-xs font-semibold text-slate-700">
                  Contact Person *
                </label>
                <input
                  id="contactPerson"
                  required
                  placeholder="Full name"
                  value={form.contactPerson}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="email" className="text-xs font-semibold text-slate-700">
                  Business Email *
                </label>
                <input
                  id="email"
                  required
                  type="email"
                  placeholder="buyer@company.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="phone" className="text-xs font-semibold text-slate-700">
                  Phone Number *
                </label>
                <input
                  id="phone"
                  required
                  placeholder="+49 30 1234567"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="country" className="text-xs font-semibold text-slate-700">
                  Country *
                </label>
                <input
                  id="country"
                  required
                  placeholder="e.g. Germany, USA, UK"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="businessType" className="text-xs font-semibold text-slate-700">
                  Business Type *
                </label>
                <select
                  id="businessType"
                  value={form.businessType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      businessType: e.target.value as (typeof BUSINESS_TYPES)[number],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  {BUSINESS_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="website" className="text-xs font-semibold text-slate-700">
                  Website (Optional)
                </label>
                <input
                  id="website"
                  type="url"
                  placeholder="https://company.com"
                  value={form.website}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="productInterest" className="text-xs font-semibold text-slate-700">
                  Product Interest (Optional)
                </label>
                <input
                  id="productInterest"
                  placeholder="e.g. Home Décor, Lighting"
                  value={form.productInterest}
                  onChange={(e) => setForm({ ...form, productInterest: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="address" className="text-xs font-semibold text-slate-700">
                  Company Address (Optional)
                </label>
                <input
                  id="address"
                  placeholder="Street, City, Postal Code"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="password" className="text-xs font-semibold text-slate-700">
                  Password * (8+ chars, letters &amp; numbers)
                </label>
                <input
                  id="password"
                  required
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="confirmPassword" className="text-xs font-semibold text-slate-700">
                  Confirm Password *
                </label>
                <input
                  id="confirmPassword"
                  required
                  type="password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-2.5 pt-2 sm:col-span-2">
                <label className="flex items-start gap-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.termsAccepted}
                    onChange={(e) => setForm({ ...form, termsAccepted: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300"
                  />
                  <span>
                    I accept the{' '}
                    <Link
                      href="/legal/terms-and-conditions"
                      className="font-semibold text-[#1E3A8A] underline"
                    >
                      Terms and Conditions
                    </Link>
                    . *
                  </span>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.privacyAccepted}
                    onChange={(e) => setForm({ ...form, privacyAccepted: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300"
                  />
                  <span>
                    I consent to data processing under the{' '}
                    <Link
                      href="/legal/privacy-policy"
                      className="font-semibold text-[#1E3A8A] underline"
                    >
                      Privacy Policy
                    </Link>
                    . *
                  </span>
                </label>
              </div>

              {error && (
                <div className="rounded-lg bg-red-50 p-3 text-xs font-medium text-red-700 sm:col-span-2">
                  {error}
                </div>
              )}

              <div className="pt-2 sm:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{submitting ? 'Creating Account...' : 'Create Buyer Account'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
