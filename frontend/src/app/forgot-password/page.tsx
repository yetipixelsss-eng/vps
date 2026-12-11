'use client';

import { ArrowLeft, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api';

interface ForgotPasswordResponse {
  message: string;
  devResetToken?: string;
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<ForgotPasswordResponse>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setResult(res);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Failed to request password reset.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-14">
      <Link
        href="/login"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E3A8A]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Login
      </Link>

      {result ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <MailCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#0F172A]">Check Your Email</h1>
              <p className="text-xs text-slate-600">{result.message}</p>
            </div>
          </div>

          {result.devResetToken && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
              <p className="font-bold">Development Reset Token</p>
              <p className="mt-1 font-mono break-all">{result.devResetToken}</p>
              <Link
                href={`/reset-password?token=${encodeURIComponent(result.devResetToken)}`}
                className="mt-3 inline-block rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A]"
              >
                Continue to Reset Password →
              </Link>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs">
            <Link href="/reset-password" className="font-semibold text-[#1E3A8A] hover:underline">
              Have a reset token? Enter it here
            </Link>
            <Link href="/login" className="font-semibold text-slate-600 hover:underline">
              Return to Login
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs"
        >
          <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
            WEB-12 · Password Recovery
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
            Reset Your Password
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Enter your account email address and we will generate a password reset token valid for
            1 hour.
          </p>

          <div className="mt-5">
            <label
              htmlFor="forgot-email"
              className="block text-xs font-semibold text-slate-700"
            >
              Business Email *
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="buyer@company.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1E3A8A] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 w-full rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1E3A8A] disabled:opacity-60"
          >
            {submitting ? 'Sending Reset Request...' : 'Request Password Reset'}
          </button>
        </form>
      )}
    </div>
  );
}
