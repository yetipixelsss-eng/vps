'use client';

import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiFetch } from '@/lib/api';
import { AuthUser } from '@/types/vps';

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

function getSafeNextPath(nextParam: string | null): string | null {
  if (!nextParam) return null;
  if (nextParam.startsWith('/') && !nextParam.startsWith('//')) {
    return nextParam;
  }
  return null;
}

function LoginFormContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, hydrated, setSession, clearSession } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [requires2fa, setRequires2fa] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safeNext = getSafeNextPath(params.get('next'));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (requires2fa && !/^\d{6}$/.test(totpCode.trim())) {
      setError('Please enter your 6-digit authenticator verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(requires2fa && totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });

      setSession(res.user, res.accessToken, res.refreshToken);

      const defaultDest = res.user.role === 'buyer' ? '/portal' : '/crm';
      const destination =
        safeNext &&
        !(res.user.role === 'buyer' && safeNext.startsWith('/crm'))
          ? safeNext
          : defaultDest;
      router.push(destination);
    } catch (err) {
      const msg =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Unable to sign in. Please try again.';

      if (msg.toLowerCase().includes('2fa verification code required')) {
        setRequires2fa(true);
        setError('Two-factor authentication is enabled on this account. Enter your 6-digit TOTP code to continue.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
            WEB-12 · Account Access
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
            Sign In to Variant Products Sourcing
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Access your B2B Buyer Portal to track RFQs, quotes, orders, and shipments — or sign in
            with your VPS team credentials to open the internal CRM.
          </p>

          <div className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-700">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" />
              <div>
                <p className="font-semibold text-[#0F172A]">Role-Based Routing &amp; 2FA</p>
                <p className="mt-0.5 text-slate-600">
                  Buyers route to the Buyer Portal; VPS staff route to CRM. Administrators with TOTP
                  2FA enabled are prompted automatically for their 6-digit code.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A8A]" />
              <div>
                <p className="font-semibold text-[#0F172A]">Brute-Force Lockout Protection</p>
                <p className="mt-0.5 text-slate-600">
                  Accounts lock temporarily after 5 consecutive failed sign-in attempts to protect
                  procurement data.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 text-sm text-slate-600">
            New international buyer?{' '}
            <Link href="/register" className="font-semibold text-[#1E3A8A] underline">
              Register for a B2B account
            </Link>
          </div>
        </div>

        <div className="lg:col-span-3">
          {hydrated && user && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
              <div>
                Already signed in as <strong>{user.fullName}</strong> ({user.role})
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href={user.role === 'buyer' ? '/portal' : '/crm'}
                  className="rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                >
                  Open {user.role === 'buyer' ? 'Buyer Portal' : 'VPS CRM'}
                </Link>
                <button
                  type="button"
                  onClick={clearSession}
                  className="text-xs font-semibold text-emerald-900 underline"
                >
                  Sign out
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
          >
            <h2 className="text-xl font-bold text-[#0F172A]">
              {requires2fa ? 'Two-Factor Verification' : 'Account Credentials'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {requires2fa
                ? 'Enter the 6-digit code from your authenticator app to complete sign-in.'
                : 'Enter your verified business email and password.'}
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Business Email *
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="buyer@company.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1E3A8A] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password *
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm focus:border-[#1E3A8A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-500 hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {requires2fa ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-totp"
                      className="flex items-center gap-1.5 text-xs font-bold text-amber-950"
                    >
                      <KeyRound className="h-4 w-4 text-amber-700" />
                      6-Digit Authenticator Code (2FA) *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setRequires2fa(false);
                        setTotpCode('');
                      }}
                      className="text-xs font-medium text-amber-900 underline"
                    >
                      Cancel 2FA
                    </button>
                  </div>
                  <input
                    id="login-totp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    autoFocus
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="mt-2 w-full rounded-lg border border-amber-300 bg-white px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] focus:border-[#1E3A8A] focus:outline-none"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setRequires2fa(true)}
                    className="text-xs font-medium text-slate-600 hover:text-[#1E3A8A] hover:underline"
                  >
                    Have a 2FA authenticator code?
                  </button>
                  <Link
                    href="/verify-email"
                    className="text-xs font-medium text-slate-600 hover:text-[#1E3A8A] hover:underline"
                  >
                    Verify email token
                  </Link>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>{error}</p>
                  {error.toLowerCase().includes('verify your email') && (
                    <Link
                      href="/verify-email"
                      className="mt-1 inline-block text-xs font-semibold underline"
                    >
                      Go to email verification →
                    </Link>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 w-full rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#1E3A8A] disabled:opacity-60"
            >
              {submitting
                ? 'Signing in...'
                : requires2fa
                  ? 'Verify 2FA & Sign In'
                  : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading sign in...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
