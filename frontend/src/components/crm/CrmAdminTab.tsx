'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminTwoFactorCard } from '@/components/AdminTwoFactorCard';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { apiFetch } from '@/lib/api';

interface StaffUserRow {
  id: string;
  full_name: string;
  email: string;
  role_code: string;
  is_active: boolean;
  is_approved: boolean;
  two_factor_enabled: boolean;
}

interface AuditLogRow {
  id: string;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  created_at: string;
}

const ALL_ROLES = [
  'super_admin',
  'admin',
  'sales_manager',
  'merchandiser',
  'procurement_manager',
  'qc_staff',
  'logistics_staff',
  'buyer',
];

export function CrmAdminTab({ accessToken }: { accessToken: string }) {
  const [users, setUsers] = useState<StaffUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    role: 'sales_manager',
    password: '',
  });

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, aRes] = await Promise.all([
        apiFetch<StaffUserRow[]>('/users', { token: accessToken }),
        apiFetch<AuditLogRow[]>('/users/audit-logs?limit=25', { token: accessToken }),
      ]);
      setUsers(uRes || []);
      setAuditLogs(aRes || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/users', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify(newUser),
      });
      setFeedback(`Staff account ${newUser.email} created.`);
      setNewUser({ fullName: '', email: '', role: 'sales_manager', password: '' });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create staff user');
    }
  }

  async function handleRoleChange(userId: string, role: string) {
    setError(null);
    try {
      await apiFetch(`/users/${userId}/role`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ role }),
      });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role');
    }
  }

  async function handleToggleActive(u: StaffUserRow) {
    setError(null);
    try {
      await apiFetch(`/users/${u.id}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ isActive: !u.is_active }),
      });
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      <AdminTwoFactorCard />

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-[#0F172A]">Platform Users &amp; RBAC Roles</h2>

        <form onSubmit={handleCreateUser} className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-5">
          <input
            required
            placeholder="Full Name"
            value={newUser.fullName}
            onChange={(e) => setNewUser((p) => ({ ...p, fullName: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={newUser.email}
            onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <select
            aria-label="New user role"
            value={newUser.role}
            onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          >
            {ALL_ROLES.filter((r) => r !== 'buyer').map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            required
            type="password"
            minLength={8}
            placeholder="Temp Password (8+)"
            value={newUser.password}
            onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#0F172A] px-4 py-2 font-bold text-white hover:bg-[#1E3A8A]"
          >
            + Add Staff
          </button>
        </form>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading users...</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">2FA</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#0F172A]">{u.full_name}</div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role_code}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                      >
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5">
                      {u.two_factor_enabled ? 'Enabled' : 'Off'}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={u.is_active ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className="font-semibold text-[#1E3A8A] hover:underline"
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-bold text-[#0F172A]">Recent Security &amp; Audit Logs</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Role</th>
                <th className="px-3 py-2">Entity</th>
                <th className="px-3 py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-3 py-2 font-mono font-semibold text-[#0F172A]">{log.action}</td>
                  <td className="px-3 py-2 text-slate-600">{log.actor_role || 'system'}</td>
                  <td className="px-3 py-2 text-slate-600">{log.entity_type}</td>
                  <td className="px-3 py-2 text-slate-400">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
