'use client';

import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { PaginatedResponse } from '@/types/vps';

interface CrmBuyerRow {
  id: string;
  company_name: string;
  business_type: string;
  country: string;
  is_active: boolean;
  created_at: string;
}

interface CrmSupplierRow {
  id: string;
  supplier_code: string;
  company_name: string;
  contact_person: string;
  city: string | null;
  state: string | null;
  moq: number | null;
  lead_time_days: number | null;
  status: 'Active' | 'Inactive';
}

export function CrmDirectoryTab({
  accessToken,
  userRole,
}: {
  accessToken: string;
  userRole: string;
}) {
  const canViewBuyers = ['super_admin', 'admin', 'sales_manager'].includes(userRole);
  const canViewSuppliers = [
    'super_admin',
    'admin',
    'procurement_manager',
    'merchandiser',
  ].includes(userRole);

  const [buyers, setBuyers] = useState<CrmBuyerRow[]>([]);
  const [buyerSearch, setBuyerSearch] = useState('');
  const [suppliers, setSuppliers] = useState<CrmSupplierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newSupplier, setNewSupplier] = useState({
    companyName: '',
    contactPerson: '',
    city: '',
    state: '',
    phone: '',
  });

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bPage, sPage] = await Promise.all([
        canViewBuyers
          ? apiFetch<PaginatedResponse<CrmBuyerRow>>(
              `/buyers?limit=50${buyerSearch.trim() ? `&search=${encodeURIComponent(buyerSearch.trim())}` : ''}`,
              { token: accessToken },
            )
          : Promise.resolve({ items: [], total: 0, page: 1, limit: 50 }),
        canViewSuppliers
          ? apiFetch<PaginatedResponse<CrmSupplierRow>>('/suppliers?limit=50', {
              token: accessToken,
            })
          : Promise.resolve({ items: [], total: 0, page: 1, limit: 50 }),
      ]);
      setBuyers(bPage.items || []);
      setSuppliers(sPage.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load directory');
    } finally {
      setLoading(false);
    }
  }, [accessToken, buyerSearch, canViewBuyers, canViewSuppliers]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  async function handleExportBuyersCsv() {
    try {
      const res = await fetch(`${getApiBaseUrl()}/buyers/export-csv`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error('CSV export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vps-buyers.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed');
    }
  }

  async function handleCreateSupplier(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/suppliers', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          companyName: newSupplier.companyName.trim(),
          contactPerson: newSupplier.contactPerson.trim(),
          city: newSupplier.city.trim() || undefined,
          state: newSupplier.state.trim() || undefined,
          phone: newSupplier.phone.trim() || undefined,
        }),
      });
      setNewSupplier({ companyName: '', contactPerson: '', city: '', state: '', phone: '' });
      await loadDirectory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create supplier');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {canViewBuyers && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#0F172A]">Buyer Companies Database</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                placeholder="Search buyer or country..."
                value={buyerSearch}
                onChange={(e) => setBuyerSearch(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <button
                type="button"
                onClick={handleExportBuyersCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:border-[#1E3A8A]"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {loading ? (
            <p className="mt-4 text-xs text-slate-500">Loading buyers...</p>
          ) : buyers.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No buyers found.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2">Company</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Country</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {buyers.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A]">{b.company_name}</td>
                      <td className="px-3 py-2.5">{b.business_type}</td>
                      <td className="px-3 py-2.5">{b.country}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={b.is_active ? 'Active' : 'Inactive'} />
                      </td>
                      <td className="px-3 py-2.5 text-slate-500">
                        {new Date(b.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {canViewSuppliers && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#0F172A]">Internal Indian Supplier Directory</h2>
          <p className="mt-1 text-xs text-slate-500">
            Strictly confidential to VPS internal procurement &amp; merchandising teams.
          </p>

          <form
            onSubmit={handleCreateSupplier}
            className="mt-4 grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-6"
          >
            <input
              required
              placeholder="Factory / Company *"
              value={newSupplier.companyName}
              onChange={(e) => setNewSupplier((p) => ({ ...p, companyName: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 sm:col-span-2"
            />
            <input
              required
              placeholder="Contact Person *"
              value={newSupplier.contactPerson}
              onChange={(e) => setNewSupplier((p) => ({ ...p, contactPerson: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
            <input
              placeholder="City"
              value={newSupplier.city}
              onChange={(e) => setNewSupplier((p) => ({ ...p, city: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
            <input
              placeholder="State"
              value={newSupplier.state}
              onChange={(e) => setNewSupplier((p) => ({ ...p, state: e.target.value }))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#0F172A] px-3 py-2 font-bold text-white hover:bg-[#1E3A8A]"
            >
              + Add Supplier
            </button>
          </form>

          {loading ? (
            <p className="mt-4 text-xs text-slate-500">Loading suppliers...</p>
          ) : suppliers.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No suppliers registered.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Supplier Name</th>
                    <th className="px-3 py-2">Contact</th>
                    <th className="px-3 py-2">Location</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2.5 font-mono font-bold text-[#1E3A8A]">
                        {s.supplier_code}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A]">{s.company_name}</td>
                      <td className="px-3 py-2.5">{s.contact_person}</td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {[s.city, s.state].filter(Boolean).join(', ') || 'India'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={s.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
