'use client';

import { FileText, Menu, ShieldCheck, User, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRfqBasket } from '@/context/RfqBasketContext';

const NAV_LINKS = [
  { label: 'About Us', href: '/about' },
  { label: 'Sourcing Services', href: '/services' },
  { label: 'Product Catalogue', href: '/catalogue' },
  { label: 'Our Process', href: '/process' },
  { label: 'Manufacturing Network', href: '/manufacturing-network' },
  { label: 'Contact', href: '/contact' },
];

export function Navbar() {
  const { items, setDrawerOpen } = useRfqBasket();
  const { user, clearSession } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const portalHref =
    user?.role === 'buyer'
      ? '/portal'
      : user
        ? '/crm'
        : '/login';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F172A] text-sm font-bold tracking-wider text-white">
            VPS
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold text-[#0F172A] sm:text-base">
              Variant Products Sourcing
            </div>
            <div className="text-[11px] font-medium tracking-wide text-amber-700 uppercase">
              India Sourcing &amp; Procurement
            </div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-slate-600 transition hover:text-[#1E3A8A]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-3 lg:flex">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 transition hover:border-[#1E3A8A] hover:bg-white"
          >
            <FileText className="h-4 w-4 text-[#1E3A8A]" />
            <span>RFQ List</span>
            {items.length > 0 && (
              <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1.5 text-xs font-bold text-white">
                {items.length}
              </span>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={portalHref}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3A8A]/20 bg-[#1E3A8A]/5 px-3 py-2 text-sm font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A]/10"
              >
                {user.role === 'buyer' ? (
                  <User className="h-4 w-4" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                <span>{user.role === 'buyer' ? 'Buyer Portal' : 'VPS CRM'}</span>
              </Link>
              <button
                type="button"
                onClick={clearSession}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="text-sm font-semibold text-slate-700 hover:text-[#1E3A8A]"
            >
              Login / Register
            </Link>
          )}

          <Link
            href="/rfq"
            className="rounded-lg bg-[#0F172A] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E3A8A]"
          >
            Request a Quote
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="relative rounded-lg border border-slate-300 p-2 text-slate-700"
            aria-label="Open RFQ List"
          >
            <FileText className="h-5 w-5" />
            {items.length > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1 text-[11px] font-bold text-white">
                {items.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg border border-slate-300 p-2 text-slate-700"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col space-y-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium text-slate-700 hover:text-[#1E3A8A]"
              >
                {link.label}
              </Link>
            ))}
            <hr className="border-slate-200" />
            <Link
              href={portalHref}
              onClick={() => setMobileOpen(false)}
              className="text-sm font-semibold text-[#1E3A8A]"
            >
              {user ? (user.role === 'buyer' ? 'Buyer Portal' : 'VPS CRM') : 'Login / Register'}
            </Link>
            <Link
              href="/rfq"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg bg-[#0F172A] px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Request a Quote
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
