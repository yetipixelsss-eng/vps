'use client';

import { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { apiFetch } from '@/lib/api';

interface DevelopmentRecord {
  id: string;
  dev_code: string;
  title: string;
  material: string | null;
  status: string;
  sample_status: string | null;
  buyer_company_name: string | null;
}

interface InspectionRecord {
  id: string;
  order_number?: string;
  order_id: string;
  inspected_quantity: number;
  outcome: string;
  defects_found: string | null;
  created_at: string;
}

interface ShipmentRecord {
  id: string;
  order_number?: string;
  order_id: string;
  destination: string;
  carrier_name: string | null;
  tracking_number: string | null;
  status: string;
}

const DEV_STATUSES = [
  'New Requirement',
  'Research',
  'Supplier Identified',
  'Development Started',
  'Sample in Progress',
  'Sample Submitted',
  'Buyer Review',
  'Approved',
  'Rejected',
  'On Hold',
];

const INSPECTION_OUTCOMES = [
  'Pending',
  'Passed',
  'Passed with Observations',
  'Failed',
  'Reinspection Required',
];

const SHIPMENT_STATUSES = [
  'Pending',
  'Booked',
  'Dispatched',
  'In Transit',
  'Arrived',
  'Delivered',
];

export function CrmOperationsTab({
  accessToken,
  userRole,
}: {
  accessToken: string;
  userRole: string;
}) {
  const canViewDev = ['super_admin', 'admin', 'merchandiser'].includes(userRole);
  const canViewQc = ['super_admin', 'admin', 'qc_staff', 'merchandiser'].includes(userRole);
  const canEditQc = ['super_admin', 'admin', 'qc_staff'].includes(userRole);
  const canViewShip = ['super_admin', 'admin', 'logistics_staff', 'merchandiser'].includes(userRole);
  const canEditShip = ['super_admin', 'admin', 'logistics_staff'].includes(userRole);

  const [devList, setDevList] = useState<DevelopmentRecord[]>([]);
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [shipments, setShipments] = useState<ShipmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newDevTitle, setNewDevTitle] = useState('');
  const [newDevMaterial, setNewDevMaterial] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, i, s] = await Promise.all([
        canViewDev
          ? apiFetch<DevelopmentRecord[]>('/operations/development', { token: accessToken })
          : Promise.resolve([]),
        canViewQc
          ? apiFetch<InspectionRecord[]>('/operations/inspections', { token: accessToken })
          : Promise.resolve([]),
        canViewShip
          ? apiFetch<ShipmentRecord[]>('/operations/shipments', { token: accessToken })
          : Promise.resolve([]),
      ]);
      setDevList(d || []);
      setInspections(i || []);
      setShipments(s || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load operations data');
    } finally {
      setLoading(false);
    }
  }, [accessToken, canViewDev, canViewQc, canViewShip]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateDev(e: React.FormEvent) {
    e.preventDefault();
    if (!newDevTitle.trim()) return;
    setError(null);
    try {
      await apiFetch('/operations/development', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          title: newDevTitle.trim(),
          material: newDevMaterial.trim() || undefined,
        }),
      });
      setNewDevTitle('');
      setNewDevMaterial('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create development record');
    }
  }

  async function updateDevStatus(id: string, status: string) {
    try {
      await apiFetch(`/operations/development/${id}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update development');
    }
  }

  async function updateInspectionOutcome(id: string, outcome: string) {
    try {
      await apiFetch(`/operations/inspections/${id}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ outcome }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update inspection');
    }
  }

  async function updateShipmentStatus(id: string, status: string) {
    try {
      await apiFetch(`/operations/shipments/${id}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update shipment');
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Loading operations workflows...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {canViewDev && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#0F172A]">Merchandising &amp; Sampling</h2>
            <form onSubmit={handleCreateDev} className="flex flex-wrap gap-2 text-xs">
              <input
                required
                placeholder="New Development Title"
                value={newDevTitle}
                onChange={(e) => setNewDevTitle(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <input
                placeholder="Material"
                value={newDevMaterial}
                onChange={(e) => setNewDevMaterial(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#0F172A] px-3.5 py-1.5 font-bold text-white hover:bg-[#1E3A8A]"
              >
                + Add Development
              </button>
            </form>
          </div>

          {devList.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No development records yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Material</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {devList.map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2.5 font-mono font-bold text-[#0F172A]">{d.dev_code}</td>
                      <td className="px-3 py-2.5">{d.title}</td>
                      <td className="px-3 py-2.5 text-slate-500">{d.material || '—'}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={d.status} />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          aria-label={`Development status for ${d.dev_code}`}
                          value={d.status}
                          onChange={(e) => updateDevStatus(d.id, e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {DEV_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {canViewQc && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#0F172A]">Quality Control Inspections</h2>
          {inspections.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No QC inspection records logged yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2">Order</th>
                    <th className="px-3 py-2">Inspected Qty</th>
                    <th className="px-3 py-2">Defects</th>
                    <th className="px-3 py-2">Outcome</th>
                    {canEditQc && <th className="px-3 py-2">Update</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspections.map((ins) => (
                    <tr key={ins.id}>
                      <td className="px-3 py-2.5 font-mono font-bold">
                        {ins.order_number || ins.order_id}
                      </td>
                      <td className="px-3 py-2.5">{ins.inspected_quantity}</td>
                      <td className="px-3 py-2.5 text-slate-600">{ins.defects_found || 'None'}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={ins.outcome} />
                      </td>
                      {canEditQc && (
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Inspection outcome ${ins.id}`}
                            value={ins.outcome}
                            onChange={(e) => updateInspectionOutcome(ins.id, e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {INSPECTION_OUTCOMES.map((o) => (
                              <option key={o} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {canViewShip && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-[#0F172A]">Logistics &amp; Export Shipments</h2>
          {shipments.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">No export shipments recorded yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2">Order</th>
                    <th className="px-3 py-2">Destination</th>
                    <th className="px-3 py-2">Carrier / Tracking</th>
                    <th className="px-3 py-2">Status</th>
                    {canEditShip && <th className="px-3 py-2">Update</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shipments.map((sh) => (
                    <tr key={sh.id}>
                      <td className="px-3 py-2.5 font-mono font-bold">
                        {sh.order_number || sh.order_id}
                      </td>
                      <td className="px-3 py-2.5">{sh.destination}</td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {[sh.carrier_name, sh.tracking_number].filter(Boolean).join(' · ') || 'TBD'}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={sh.status} />
                      </td>
                      {canEditShip && (
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Shipment status ${sh.id}`}
                            value={sh.status}
                            onChange={(e) => updateShipmentStatus(sh.id, e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {SHIPMENT_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}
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
