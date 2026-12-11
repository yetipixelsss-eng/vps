'use client';

import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { apiFetch } from '@/lib/api';

function VerifyEmailContent() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [loading, setLoading] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ email: string }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token: token.trim() }),
      });
      setVerifiedEmail(res.email);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      {verifiedEmail ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-3 text-2xl font-extrabold text-emerald-950">Email Verified</h1>
          <p className="mt-2 text-sm text-emerald-900">
            <strong>{verifiedEmail}</strong> is verified.
          </p>
          <Link
            href="/login"
            className="mt-6 inline-block rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white"
          >
            Go to Login
          </Link>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs"
        >
          <h1 className="text-2xl font-extrabold text-[#0F172A]">Verify Email Address</h1>
          <p className="mt-2 text-sm text-slate-600">
            Paste your email verification token below to activate your account.
          </p>
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Verification token"
            className="mt-4 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm"
          />
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white hover:bg-[#1E3A8A]"
          >
            {loading ? 'Verifying...' : 'Verify Email'}
          </button>
        </form>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg p-12 text-sm">Loading...</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
