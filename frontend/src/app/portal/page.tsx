'use client';

import {
  Bookmark,
  Building2,
  ClipboardList,
  Compass,
  FileSpreadsheet,
  LayoutDashboard,
  PackageCheck,
  Plus,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { OrderTrackingPanel } from '@/components/portal/OrderTrackingPanel';
import { QuotationReviewPanel } from '@/components/portal/QuotationReviewPanel';
import { RfqDetailPanel } from '@/components/portal/RfqDetailPanel';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useRfqBasket } from '@/context/RfqBasketContext';
import { ApiError, apiFetch } from '@/lib/api';
import {
  BUSINESS_TYPES,
  BuyerOrderDetail,
  BuyerOrderSummary,
  BuyerProfile,
  BuyerQuotationDetail,
  BuyerQuotationSummary,
  BuyerRfqDetail,
  BuyerRfqSummary,
  CustomSourcingRequest,
  PaginatedResponse,
  PublicProduct,
  SavedProduct,
} from '@/types/vps';

type PortalTab =
  | 'overview'
  | 'rfqs'
  | 'custom-sourcing'
  | 'quotations'
  | 'orders'
  | 'saved'
  | 'profile';

const TABS: { id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'rfqs', label: 'RFQs', icon: ClipboardList },
  { id: 'custom-sourcing', label: 'Custom Sourcing', icon: Compass },
  { id: 'quotations', label: 'Quotations', icon: FileSpreadsheet },
  { id: 'orders', label: 'Orders', icon: PackageCheck },
  { id: 'saved', label: 'Saved Products', icon: Bookmark },
  { id: 'profile', label: 'Company Profile', icon: Building2 },
];

function BuyerPortalContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, accessToken, hydrated } = useAuth();
  const { addProduct, setDrawerOpen } = useRfqBasket();

  const initialTab = (params.get('tab') as PortalTab) || 'overview';
  const [activeTab, setActiveTab] = useState<PortalTab>(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'overview',
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<BuyerProfile | null>(null);
  const [rfqs, setRfqs] = useState<BuyerRfqSummary[]>([]);
  const [customSourcing, setCustomSourcing] = useState<CustomSourcingRequest[]>([]);
  const [quotations, setQuotations] = useState<BuyerQuotationSummary[]>([]);
  const [orders, setOrders] = useState<BuyerOrderSummary[]>([]);
  const [savedProducts, setSavedProducts] = useState<SavedProduct[]>([]);

  const [selectedRfq, setSelectedRfq] = useState<BuyerRfqDetail | null>(null);
  const [selectedQuotation, setSelectedQuotation] = useState<BuyerQuotationDetail | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<BuyerOrderDetail | null>(null);

  const [profileForm, setProfileForm] = useState({
    companyName: '',
    businessType: 'Importer' as (typeof BUSINESS_TYPES)[number],
    country: '',
    website: '',
    address: '',
    productInterest: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  const loadPortalData = useCallback(async () => {
    if (!accessToken || user?.role !== 'buyer') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [prof, rfqPage, csrList, quotList, ordList, savedList] = await Promise.all([
        apiFetch<BuyerProfile>('/buyers/me/profile', { token: accessToken }),
        apiFetch<PaginatedResponse<BuyerRfqSummary>>('/rfqs/my?limit=50', { token: accessToken }),
        apiFetch<CustomSourcingRequest[]>('/rfqs/custom-sourcing/my', { token: accessToken }),
        apiFetch<BuyerQuotationSummary[]>('/quotations/my', { token: accessToken }),
        apiFetch<BuyerOrderSummary[]>('/orders/my', { token: accessToken }),
        apiFetch<SavedProduct[]>('/buyers/me/saved-products', { token: accessToken }),
      ]);

      setProfile(prof);
      setProfileForm({
        companyName: prof.company_name || '',
        businessType: (BUSINESS_TYPES.includes(prof.business_type as (typeof BUSINESS_TYPES)[number])
          ? prof.business_type
          : 'Other') as (typeof BUSINESS_TYPES)[number],
        country: prof.country || '',
        website: prof.website || '',
        address: prof.address || '',
        productInterest: prof.product_interest || '',
      });
      setRfqs(rfqPage.items || []);
      setCustomSourcing(csrList || []);
      setQuotations(quotList || []);
      setOrders(ordList || []);
      setSavedProducts(savedList || []);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Failed to load Buyer Portal data.',
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, user?.role]);

  useEffect(() => {
    if (hydrated) {
      loadPortalData();
    }
  }, [hydrated, loadPortalData]);

  function selectTab(tab: PortalTab) {
    setActiveTab(tab);
    setSelectedRfq(null);
    setSelectedQuotation(null);
    setSelectedOrder(null);
    router.replace(`/portal?tab=${tab}`);
  }

  async function openRfqDetail(id: string) {
    if (!accessToken) return;
    setError(null);
    try {
      const detail = await apiFetch<BuyerRfqDetail>(`/rfqs/my/${id}`, { token: accessToken });
      setSelectedRfq(detail);
      setActiveTab('rfqs');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load RFQ detail');
    }
  }

  async function openQuotationDetail(id: string) {
    if (!accessToken) return;
    setError(null);
    try {
      const detail = await apiFetch<BuyerQuotationDetail>(`/quotations/my/${id}`, {
        token: accessToken,
      });
      setSelectedQuotation(detail);
      setActiveTab('quotations');
      setQuotations((prev) =>
        prev.map((q) => (q.id === id ? { ...q, status: detail.status } : q)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load quotation');
    }
  }

  async function openOrderDetail(id: string) {
    if (!accessToken) return;
    setError(null);
    try {
      const detail = await apiFetch<BuyerOrderDetail>(`/orders/my/${id}`, { token: accessToken });
      setSelectedOrder(detail);
      setActiveTab('orders');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order tracking');
    }
  }

  async function handleRemoveSaved(productId: string) {
    if (!accessToken) return;
    try {
      await apiFetch(`/buyers/me/saved-products/${productId}`, {
        method: 'DELETE',
        token: accessToken,
      });
      setSavedProducts((prev) => prev.filter((p) => p.id !== productId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove saved product');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setSavingProfile(true);
    setProfileSavedMsg(null);
    setError(null);
    try {
      const updated = await apiFetch<BuyerProfile>('/buyers/me/profile', {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({
          companyName: profileForm.companyName.trim(),
          businessType: profileForm.businessType,
          country: profileForm.country.trim(),
          website: profileForm.website.trim() || undefined,
          address: profileForm.address.trim() || undefined,
          productInterest: profileForm.productInterest.trim() || undefined,
        }),
      });
      setProfile(updated);
      setProfileSavedMsg('Company profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update company profile');
    } finally {
      setSavingProfile(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
        Loading Buyer Portal...
      </div>
    );
  }

  if (!user || !accessToken) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <h1 className="text-2xl font-extrabold text-[#0F172A]">Buyer Portal Access Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with your verified B2B buyer account to view your RFQs, quotations, confirmed
            orders, and saved shortlist.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/login?next=/portal"
              className="rounded-xl bg-[#0F172A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A8A]"
            >
              Sign In to Buyer Portal
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-slate-300 px-6 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Register New Buyer
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== 'buyer') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
          <h1 className="text-xl font-extrabold text-amber-950">Buyer Role Required</h1>
          <p className="mt-2 text-sm text-amber-900">
            You are signed in as <strong>{user.fullName}</strong> ({user.role}). Internal VPS
            accounts manage operations in the CRM workspace.
          </p>
          <Link
            href="/crm"
            className="mt-5 inline-block rounded-xl bg-[#0F172A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A8A]"
          >
            Go to VPS CRM
          </Link>
        </div>
      </div>
    );
  }

  const pendingQuotationsCount = quotations.filter((q) =>
    ['Sent', 'Viewed'].includes(q.status),
  ).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
            MOD-03 · B2B Buyer Portal
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
            {profile?.company_name || user.fullName}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Signed in as {user.fullName} ({user.email})
            {profile ? ` · ${profile.business_type} · ${profile.country}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/rfq"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A]"
          >
            <Plus className="h-3.5 w-3.5" />
            New RFQ
          </Link>
          <Link
            href="/custom-sourcing"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:border-[#1E3A8A]"
          >
            Custom Sourcing
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav aria-label="Buyer Portal sections" className="mt-5 flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-[#0F172A] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-[#1E3A8A] hover:text-[#1E3A8A]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading your procurement workspace...
        </div>
      ) : (
        <div className="mt-6">
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <button
                  type="button"
                  onClick={() => selectTab('rfqs')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#1E3A8A]"
                >
                  <div className="text-xs font-semibold text-slate-500">Total RFQs</div>
                  <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">{rfqs.length}</div>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('custom-sourcing')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#1E3A8A]"
                >
                  <div className="text-xs font-semibold text-slate-500">Custom Sourcing</div>
                  <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
                    {customSourcing.length}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('quotations')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#1E3A8A]"
                >
                  <div className="text-xs font-semibold text-slate-500">Quotations</div>
                  <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
                    {quotations.length}
                  </div>
                  {pendingQuotationsCount > 0 && (
                    <div className="mt-1 text-[11px] font-semibold text-amber-700">
                      {pendingQuotationsCount} awaiting review
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('orders')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#1E3A8A]"
                >
                  <div className="text-xs font-semibold text-slate-500">Confirmed Orders</div>
                  <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">{orders.length}</div>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('saved')}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left transition hover:border-[#1E3A8A]"
                >
                  <div className="text-xs font-semibold text-slate-500">Saved Shortlist</div>
                  <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
                    {savedProducts.length}
                  </div>
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0F172A]">Recent Quotations</h2>
                    <button
                      type="button"
                      onClick={() => selectTab('quotations')}
                      className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                    >
                      View all →
                    </button>
                  </div>
                  {quotations.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      No quotations issued yet. Submit an RFQ to receive factory pricing.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-100">
                      {quotations.slice(0, 4).map((q) => (
                        <li key={q.id} className="flex items-center justify-between py-2.5 text-xs">
                          <div>
                            <div className="font-mono font-bold text-[#0F172A]">
                              {q.quotation_number} (v{q.current_version})
                            </div>
                            <div className="text-slate-500">
                              {q.incoterms || 'Terms TBD'} · {q.currency}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <StatusBadge status={q.status} />
                            <button
                              type="button"
                              onClick={() => openQuotationDetail(q.id)}
                              className="font-semibold text-[#1E3A8A] hover:underline"
                            >
                              Review
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#0F172A]">Recent RFQs</h2>
                    <button
                      type="button"
                      onClick={() => selectTab('rfqs')}
                      className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                    >
                      View all →
                    </button>
                  </div>
                  {rfqs.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">No RFQs submitted yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-100">
                      {rfqs.slice(0, 4).map((r) => (
                        <li key={r.id} className="flex items-center justify-between py-2.5 text-xs">
                          <div>
                            <div className="font-mono font-bold text-[#0F172A]">{r.rfq_number}</div>
                            <div className="text-slate-500">
                              {r.destination_country} · {r.item_count} item(s)
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <StatusBadge status={r.status} />
                            <button
                              type="button"
                              onClick={() => openRfqDetail(r.id)}
                              className="font-semibold text-[#1E3A8A] hover:underline"
                            >
                              Inspect
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* RFQS */}
          {activeTab === 'rfqs' &&
            (selectedRfq ? (
              <RfqDetailPanel rfq={selectedRfq} onBack={() => setSelectedRfq(null)} />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-[#0F172A]">Submitted Product RFQs</h2>
                {rfqs.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No RFQs yet. Add products from the{' '}
                    <Link href="/catalogue" className="font-semibold text-[#1E3A8A] underline">
                      Product Catalogue
                    </Link>
                    .
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                          <th className="px-3 py-2.5">RFQ Number</th>
                          <th className="px-3 py-2.5">Destination</th>
                          <th className="px-3 py-2.5">Items</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Submitted</th>
                          <th className="px-3 py-2.5">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rfqs.map((rfq) => (
                          <tr key={rfq.id}>
                            <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">
                              {rfq.rfq_number}
                            </td>
                            <td className="px-3 py-3">{rfq.destination_country}</td>
                            <td className="px-3 py-3">{rfq.item_count}</td>
                            <td className="px-3 py-3">
                              <StatusBadge status={rfq.status} />
                            </td>
                            <td className="px-3 py-3 text-slate-500">
                              {new Date(rfq.created_at).toLocaleDateString()}
                            </td>
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => openRfqDetail(rfq.id)}
                                className="font-semibold text-[#1E3A8A] hover:underline"
                              >
                                View Detail
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}

          {/* CUSTOM SOURCING */}
          {activeTab === 'custom-sourcing' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#0F172A]">Custom Sourcing Requests</h2>
                <Link
                  href="/custom-sourcing"
                  className="rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1E3A8A]"
                >
                  + New Custom Request
                </Link>
              </div>
              {customSourcing.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No off-catalogue requests submitted.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {customSourcing.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 p-4 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#0F172A]">
                            {req.request_number}
                          </span>
                          <StatusBadge status={req.status} />
                        </div>
                        <p className="mt-1.5 text-sm font-medium text-slate-800">
                          {req.product_description}
                        </p>
                        <p className="mt-1 text-slate-500">
                          Destination: {req.destination_country}
                          {req.estimated_quantity ? ` · Est. Qty: ${req.estimated_quantity}` : ''}
                          {req.target_price ? ` · Target: $${Number(req.target_price).toFixed(2)}` : ''}
                        </p>
                      </div>
                      <span className="text-slate-400">
                        {new Date(req.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* QUOTATIONS */}
          {activeTab === 'quotations' &&
            (selectedQuotation ? (
              <QuotationReviewPanel
                quotation={selectedQuotation}
                accessToken={accessToken}
                onBack={() => setSelectedQuotation(null)}
                onResponded={async () => {
                  const fresh = await apiFetch<BuyerQuotationDetail>(
                    `/quotations/my/${selectedQuotation.id}`,
                    { token: accessToken },
                  );
                  setSelectedQuotation(fresh);
                  await loadPortalData();
                }}
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-[#0F172A]">Quotations Issued to You</h2>
                {quotations.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No quotations available yet.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                          <th className="px-3 py-2.5">Quotation #</th>
                          <th className="px-3 py-2.5">RFQ #</th>
                          <th className="px-3 py-2.5">Ver</th>
                          <th className="px-3 py-2.5">Terms</th>
                          <th className="px-3 py-2.5">Valid Until</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {quotations.map((q) => (
                          <tr key={q.id}>
                            <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">
                              {q.quotation_number}
                            </td>
                            <td className="px-3 py-3 font-mono text-slate-600">
                              {q.rfq_number || '—'}
                            </td>
                            <td className="px-3 py-3">v{q.current_version}</td>
                            <td className="px-3 py-3 text-slate-600">
                              {q.incoterms || '—'} · {q.payment_terms || '—'}
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              {q.valid_until ? String(q.valid_until).slice(0, 10) : '—'}
                            </td>
                            <td className="px-3 py-3">
                              <StatusBadge status={q.status} />
                            </td>
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => openQuotationDetail(q.id)}
                                className="font-semibold text-[#1E3A8A] hover:underline"
                              >
                                Review &amp; Respond
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}

          {/* ORDERS */}
          {activeTab === 'orders' &&
            (selectedOrder ? (
              <OrderTrackingPanel order={selectedOrder} onBack={() => setSelectedOrder(null)} />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-[#0F172A]">Confirmed Orders &amp; Tracking</h2>
                {orders.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    No confirmed orders yet. Approved quotations are converted into orders after
                    commercial review with your VPS account manager.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                          <th className="px-3 py-2.5">Order #</th>
                          <th className="px-3 py-2.5">PO Reference</th>
                          <th className="px-3 py-2.5">Quotation</th>
                          <th className="px-3 py-2.5">Destination</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders.map((ord) => (
                          <tr key={ord.id}>
                            <td className="px-3 py-3 font-mono font-bold text-[#0F172A]">
                              {ord.order_number}
                            </td>
                            <td className="px-3 py-3">{ord.buyer_po_reference || '—'}</td>
                            <td className="px-3 py-3 font-mono text-slate-600">
                              {ord.quotation_number}
                            </td>
                            <td className="px-3 py-3">{ord.delivery_destination || '—'}</td>
                            <td className="px-3 py-3">
                              <StatusBadge status={ord.status} />
                            </td>
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() => openOrderDetail(ord.id)}
                                className="font-semibold text-[#1E3A8A] hover:underline"
                              >
                                Track Milestones
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}

          {/* SAVED PRODUCTS */}
          {activeTab === 'saved' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#0F172A]">Saved Product Shortlist</h2>
                <Link href="/catalogue" className="text-xs font-semibold text-[#1E3A8A] underline">
                  Browse Catalogue
                </Link>
              </div>
              {savedProducts.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No saved products yet. Bookmark items on any product detail page to build your
                  shortlist.
                </p>
              ) : (
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {savedProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 p-4"
                    >
                      <div>
                        <div className="font-mono text-[11px] font-semibold text-[#1E3A8A]">
                          {prod.vps_sku}
                        </div>
                        <Link
                          href={`/catalogue/${prod.slug}`}
                          className="mt-1 block text-sm font-bold text-[#0F172A] hover:text-[#1E3A8A]"
                        >
                          {prod.name}
                        </Link>
                        <p className="mt-1 text-xs text-slate-600">
                          {[prod.material, prod.finish].filter(Boolean).join(' · ') ||
                            prod.short_description ||
                            'Specification available on product page'}
                        </p>
                        {prod.moq && (
                          <p className="mt-1 text-[11px] font-medium text-slate-500">
                            MOQ: {prod.moq} units
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            const productPayload = {
                              id: prod.id,
                              vps_sku: prod.vps_sku,
                              slug: prod.slug,
                              name: prod.name,
                              category_id: '',
                              subcategory_id: null,
                              category_name: '',
                              subcategory_name: null,
                              short_description: prod.short_description,
                              full_description: null,
                              material: prod.material,
                              finish: prod.finish,
                              colour: prod.colour,
                              length: null,
                              width: null,
                              height: null,
                              dimension_unit: null,
                              weight: null,
                              moq: prod.moq,
                              status: 'Active',
                              is_featured: false,
                              spec_pdf_url: null,
                              seo_title: null,
                              seo_description: null,
                              images: prod.primary_image
                                ? [
                                    {
                                      id: 'primary',
                                      image_url: prod.primary_image,
                                      alt_text: prod.name,
                                      sort_order: 0,
                                      is_primary: true,
                                    },
                                  ]
                                : [],
                            } satisfies PublicProduct;
                            addProduct(productPayload, prod.moq || 100);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
                        >
                          <ShoppingBasket className="h-3.5 w-3.5" />
                          Add to RFQ
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSaved(prod.id)}
                          aria-label={`Remove ${prod.name}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* COMPANY PROFILE */}
          {activeTab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-lg font-bold text-[#0F172A]">Company Profile</h2>
              <p className="mt-1 text-xs text-slate-500">
                Keep your B2B buyer company information current for quotations and shipping
                documentation.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="profile-company"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Company Name *
                  </label>
                  <input
                    id="profile-company"
                    required
                    value={profileForm.companyName}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, companyName: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-type"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Business Type *
                  </label>
                  <select
                    id="profile-type"
                    value={profileForm.businessType}
                    onChange={(e) =>
                      setProfileForm((p) => ({
                        ...p,
                        businessType: e.target.value as (typeof BUSINESS_TYPES)[number],
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                  >
                    {BUSINESS_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="profile-country"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Country *
                  </label>
                  <input
                    id="profile-country"
                    required
                    value={profileForm.country}
                    onChange={(e) => setProfileForm((p) => ({ ...p, country: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-website"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Website
                  </label>
                  <input
                    id="profile-website"
                    value={profileForm.website}
                    onChange={(e) => setProfileForm((p) => ({ ...p, website: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-interest"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Product Categories of Interest
                  </label>
                  <input
                    id="profile-interest"
                    value={profileForm.productInterest}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, productInterest: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="profile-address"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Business / Delivery Address
                  </label>
                  <input
                    id="profile-address"
                    value={profileForm.address}
                    onChange={(e) => setProfileForm((p) => ({ ...p, address: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {profileSavedMsg && (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900">
                  {profileSavedMsg}
                </div>
              )}

              <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4">
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[#1E3A8A] hover:underline"
                >
                  Change / Reset Password
                </Link>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-xl bg-[#0F172A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#1E3A8A] disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Company Profile'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export default function BuyerPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading Buyer Portal...
        </div>
      }
    >
      <BuyerPortalContent />
    </Suspense>
  );
}
