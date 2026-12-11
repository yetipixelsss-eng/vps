'use client';

import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { AdminTwoFactorCard } from '@/components/AdminTwoFactorCard';
import { useAuth } from '@/context/AuthContext';

export default function SecurityPage() {
  const { user, hydrated } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'admin';

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        Account Security
      </p>
      <h1 className="mt-1.5 text-3xl font-extrabold text-[#0F172A]">
        Authentication &amp; 2FA Settings
      </h1>

      {!hydrated ? (
        <p className="mt-6 text-sm text-slate-500">Loading security settings...</p>
      ) : !user ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-sm text-slate-600">
            Please sign in to view or update your account security settings.
          </p>
          <Link
            href="/login?next=/security"
            className="mt-4 inline-block rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A8A]"
          >
            Sign In
          </Link>
        </div>
      ) : isAdmin ? (
        <div className="mt-6 space-y-6">
          <AdminTwoFactorCard />
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5 text-[#0F172A]">
            <ShieldCheck className="h-5 w-5 text-[#1E3A8A]" />
            <h2 className="font-bold">Signed in as {user.fullName}</h2>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Role: <span className="font-mono font-semibold">{user.role}</span>. TOTP 2FA setup is
            available exclusively for Administrator and Super Admin accounts. Use{' '}
            <Link href="/forgot-password" className="font-semibold text-[#1E3A8A] underline">
              Reset Password
            </Link>{' '}
            to update your credentials.
          </p>
        </div>
      )}
    </div>
  );
}
