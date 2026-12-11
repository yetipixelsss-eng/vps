'use client';

import { CheckCircle2, KeyRound, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiFetch } from '@/lib/api';

interface Setup2faResponse {
  secret: string;
  otpauthUrl: string;
}

export function AdminTwoFactorCard() {
  const { user, accessToken } = useAuth();
  const [setupData, setSetupData] = useState<Setup2faResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [loadingSetup, setLoadingSetup] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [enabledMessage, setEnabledMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isAdminRole = user?.role === 'super_admin' || user?.role === 'admin';

  if (!user || !accessToken || !isAdminRole) {
    return null;
  }

  async function handleSetup() {
    setError(null);
    setEnabledMessage(null);
    setLoadingSetup(true);
    try {
      const res = await apiFetch<Setup2faResponse>('/auth/2fa/setup', {
        method: 'POST',
        token: accessToken,
      });
      setSetupData(res);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Failed to start 2FA setup.',
      );
    } finally {
      setLoadingSetup(false);
    }
  }

  async function handleEnable(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(totpCode.trim())) {
      setError('Enter the 6-digit TOTP code from your authenticator app.');
      return;
    }

    setEnabling(true);
    try {
      const res = await apiFetch<{ message: string }>('/auth/2fa/enable', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ totpCode: totpCode.trim() }),
      });
      setEnabledMessage(res.message || '2FA enabled successfully');
      setSetupData(null);
      setTotpCode('');
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Invalid TOTP verification code.',
      );
    } finally {
      setEnabling(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A]/10 text-[#1E3A8A]">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-[#0F172A]">
            Administrator Two-Factor Authentication (TOTP)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Generate a TOTP secret for Google Authenticator, 1Password, or Authy, then verify one
            6-digit code to enforce 2FA on future sign-ins.
          </p>
        </div>
      </div>

      {enabledMessage && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {enabledMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!setupData ? (
        <button
          type="button"
          onClick={handleSetup}
          disabled={loadingSetup}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1E3A8A] disabled:opacity-60"
        >
          <KeyRound className="h-4 w-4" />
          {loadingSetup ? 'Generating Secret...' : 'Generate 2FA Secret'}
        </button>
      ) : (
        <form onSubmit={handleEnable} className="mt-5 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div>
            <p className="text-xs font-bold text-slate-700">Step 1: Add Secret to Authenticator App</p>
            <div className="mt-2 rounded-lg border border-slate-300 bg-white p-3">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">Manual Key (Base32)</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] break-all">
                {setupData.secret}
              </div>
              <div className="mt-2 text-[11px] font-semibold text-slate-500 uppercase">otpauth URI</div>
              <div className="mt-0.5 font-mono text-xs text-slate-600 break-all">
                {setupData.otpauthUrl}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="enable-2fa-totp" className="block text-xs font-bold text-slate-700">
              Step 2: Confirm 6-Digit Code *
            </label>
            <div className="mt-1.5 flex flex-wrap gap-3">
              <input
                id="enable-2fa-totp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-40 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-center font-mono text-base tracking-[0.25em]"
              />
              <button
                type="submit"
                disabled={enabling}
                className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {enabling ? 'Enabling...' : 'Enable 2FA'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
