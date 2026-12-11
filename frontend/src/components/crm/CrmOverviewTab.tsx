'use client';

import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface DashboardMetrics {
  period: { from: string; to: string };
  totalBuyers: number;
  newBuyers: number;
  totalRfqs: number;
  pendingRfqs: number;
  quotationsSent: number;
  pendingQuotations: number;
  approvedQuotations: number;
  activeOrders: number;
  pendingProduction: number;
  pendingInspection: number;
  shipmentsDispatched: number;
}

const KPI_CARDS: { key: keyof Omit<DashboardMetrics, 'period'>; label: string; highlight?: boolean }[] = [
  { key: 'totalBuyers', label: 'Total Buyers' },
  { key: 'newBuyers', label: 'New Buyers (Period)' },
  { key: 'totalRfqs', label: 'Total RFQs' },
  { key: 'pendingRfqs', label: 'Pending RFQs', highlight: true },
  { key: 'quotationsSent', label: 'Quotations Sent' },
  { key: 'pendingQuotations', label: 'Pending Quotations', highlight: true },
  { key: 'approvedQuotations', label: 'Approved Quotations' },
  { key: 'activeOrders', label: 'Active Orders' },
  { key: 'pendingProduction', label: 'Pending Production' },
  { key: 'pendingInspection', label: 'Pending Inspection', highlight: true },
  { key: 'shipmentsDispatched', label: 'Shipments Dispatched' },
];

export function CrmOverviewTab({ accessToken }: { accessToken: string }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      const query = qs.toString() ? `?${qs.toString()}` : '';
      const data = await apiFetch<DashboardMetrics>(`/operations/dashboard${query}`, {
        token: accessToken,
      });
      setMetrics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard KPIs');
    } finally {
      setLoading(false);
    }
  }, [accessToken, from, to]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A]">11-KPI Operations Dashboard</h2>
          <p className="text-xs text-slate-500">
            Live commercial, sourcing, production, QC, and export dispatch metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5 text-xs">
          <div>
            <label htmlFor="kpi-from" className="block font-semibold text-slate-600">
              From
            </label>
            <input
              id="kpi-from"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label htmlFor="kpi-to" className="block font-semibold text-slate-600">
              To
            </label>
            <input
              id="kpi-to"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <button
            type="button"
            onClick={loadMetrics}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading && !metrics ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Loading operations metrics...
        </div>
      ) : metrics ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {KPI_CARDS.map((card) => (
            <div
              key={card.key}
              className={`rounded-2xl border p-5 ${
                card.highlight
                  ? 'border-amber-200 bg-amber-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="text-xs font-semibold text-slate-500">{card.label}</div>
              <div className="mt-2 text-2xl font-extrabold text-[#0F172A]">
                {metrics[card.key]}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
