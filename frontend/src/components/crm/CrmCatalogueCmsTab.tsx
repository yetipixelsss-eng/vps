'use client';

import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { StatusBadge } from '@/components/portal/StatusBadge';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { Category, PaginatedResponse, PublicProduct } from '@/types/vps';

interface AdminCmsPageRow {
  id: string;
  slug: string;
  page_type: string;
  title: string;
  is_published: boolean;
  updated_at: string;
}

interface AdminIpComplaintRow {
  id: string;
  complaint_number: string;
  product_reference: string;
  complainant_name: string;
  complainant_email: string;
  status: 'Submitted' | 'Under Investigation' | 'Product Suspended' | 'Resolved' | 'Rejected';
  created_at: string;
}

const PRODUCT_STATUSES = ['Draft', 'Active', 'Inactive', 'Discontinued', 'Under Review'] as const;
const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Investigation',
  'Product Suspended',
  'Resolved',
  'Rejected',
] as const;

export function CrmCatalogueCmsTab({
  accessToken,
  userRole,
}: {
  accessToken: string;
  userRole: string;
}) {
  const canViewProducts = [
    'super_admin',
    'admin',
    'merchandiser',
    'procurement_manager',
    'sales_manager',
  ].includes(userRole);
  const canCreateProduct = [
    'super_admin',
    'admin',
    'merchandiser',
    'procurement_manager',
  ].includes(userRole);
  const isAdmin = ['super_admin', 'admin'].includes(userRole);

  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cmsPages, setCmsPages] = useState<AdminCmsPageRow[]>([]);
  const [complaints, setComplaints] = useState<AdminIpComplaintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newProd, setNewProd] = useState({
    vpsSku: '',
    name: '',
    categoryId: '',
    material: '',
    moq: '100',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodPage, cats, pages, ipList] = await Promise.all([
        canViewProducts
          ? apiFetch<PaginatedResponse<PublicProduct>>('/catalogue/admin/products?limit=50', {
              token: accessToken,
            })
          : Promise.resolve({ items: [], total: 0, page: 1, limit: 50 }),
        apiFetch<Category[]>('/catalogue/categories'),
        isAdmin
          ? apiFetch<AdminCmsPageRow[]>('/cms/admin/pages', { token: accessToken })
          : Promise.resolve([]),
        isAdmin
          ? apiFetch<AdminIpComplaintRow[]>('/cms/admin/ip-complaints', { token: accessToken })
          : Promise.resolve([]),
      ]);
      setProducts(prodPage.items || []);
      setCategories(cats || []);
      if (cats?.[0]?.id && !newProd.categoryId) {
        setNewProd((p) => ({ ...p, categoryId: cats[0].id }));
      }
      setCmsPages(pages || []);
      setComplaints(ipList || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load catalogue/CMS data');
    } finally {
      setLoading(false);
    }
  }, [accessToken, canViewProducts, isAdmin, newProd.categoryId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/catalogue/admin/products', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          vpsSku: newProd.vpsSku.trim(),
          name: newProd.name.trim(),
          categoryId: newProd.categoryId,
          material: newProd.material.trim() || undefined,
          moq: Number(newProd.moq) || 100,
          status: 'Draft',
        }),
      });
      setNewProd((p) => ({ ...p, vpsSku: '', name: '', material: '' }));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create product');
    }
  }

  async function handleProductStatus(id: string, status: string) {
    try {
      await apiFetch(`/catalogue/admin/products/${id}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update product status');
    }
  }

  async function handleExportProductsCsv() {
    try {
      const res = await fetch(`${getApiBaseUrl()}/catalogue/admin/products/export-csv`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error('CSV export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vps-products.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed');
    }
  }

  async function togglePublishCms(page: AdminCmsPageRow) {
    try {
      await apiFetch(`/cms/admin/pages/${page.id}/${page.is_published ? 'unpublish' : 'publish'}`, {
        method: 'POST',
        token: accessToken,
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle publish state');
    }
  }

  async function handleComplaintStatus(id: string, status: string) {
    try {
      await apiFetch(`/cms/admin/ip-complaints/${id}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({
          status,
          suspendProduct: status === 'Product Suspended',
        }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update IP complaint');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {canViewProducts && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#0F172A]">Catalogue Administration</h2>
            {canCreateProduct && (
              <button
                type="button"
                onClick={handleExportProductsCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#1E3A8A]"
              >
                <Download className="h-3.5 w-3.5" />
                Export Products CSV
              </button>
            )}
          </div>

          {canCreateProduct && categories.length > 0 && (
            <form
              onSubmit={handleCreateProduct}
              className="mt-4 grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-6"
            >
              <input
                required
                placeholder="VPS SKU *"
                value={newProd.vpsSku}
                onChange={(e) => setNewProd((p) => ({ ...p, vpsSku: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono"
              />
              <input
                required
                placeholder="Product Name *"
                value={newProd.name}
                onChange={(e) => setNewProd((p) => ({ ...p, name: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 sm:col-span-2"
              />
              <select
                aria-label="Product category"
                value={newProd.categoryId}
                onChange={(e) => setNewProd((p) => ({ ...p, categoryId: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                placeholder="Material"
                value={newProd.material}
                onChange={(e) => setNewProd((p) => ({ ...p, material: e.target.value }))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#0F172A] px-3 py-2 font-bold text-white hover:bg-[#1E3A8A]"
              >
                + Add Draft SKU
              </button>
            </form>
          )}

          {loading ? (
            <p className="mt-4 text-xs text-slate-500">Loading products...</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">MOQ</th>
                    <th className="px-3 py-2">Status</th>
                    {isAdmin && <th className="px-3 py-2">Update Status</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5 font-mono font-bold text-[#1E3A8A]">{p.vps_sku}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A]">{p.name}</td>
                      <td className="px-3 py-2.5">{p.moq || '—'}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={p.status} />
                      </td>
                      {isAdmin && (
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Product status for ${p.vps_sku}`}
                            value={p.status}
                            onChange={(e) => handleProductStatus(p.id, e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {PRODUCT_STATUSES.map((s) => (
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

      {isAdmin && (
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#0F172A]">CMS Pages &amp; Publishing</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2">Slug</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">State</th>
                    <th className="px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cmsPages.map((pg) => (
                    <tr key={pg.id}>
                      <td className="px-3 py-2.5 font-mono">{pg.slug}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A]">{pg.title}</td>
                      <td className="px-3 py-2.5">{pg.page_type}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={pg.is_published ? 'Active' : 'Draft'} />
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => togglePublishCms(pg)}
                          className="font-semibold text-[#1E3A8A] hover:underline"
                        >
                          {pg.is_published ? 'Unpublish' : 'Publish'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-[#0F172A]">IP / Takedown Complaints</h2>
            {complaints.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">No IP complaints logged.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 uppercase">
                      <th className="px-3 py-2">Ref #</th>
                      <th className="px-3 py-2">Product Ref</th>
                      <th className="px-3 py-2">Complainant</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Update</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {complaints.map((c) => (
                      <tr key={c.id}>
                        <td className="px-3 py-2.5 font-mono font-bold">{c.complaint_number}</td>
                        <td className="px-3 py-2.5">{c.product_reference}</td>
                        <td className="px-3 py-2.5">{c.complainant_name}</td>
                        <td className="px-3 py-2.5">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            aria-label={`Complaint status ${c.complaint_number}`}
                            value={c.status}
                            onChange={(e) => handleComplaintStatus(c.id, e.target.value)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {COMPLAINT_STATUSES.map((s) => (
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
        </>
      )}
    </div>
  );
}
