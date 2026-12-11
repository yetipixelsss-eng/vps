'use client';

import {
  Building2,
  ClipboardList,
  FileSpreadsheet,
  Globe,
  LayoutDashboard,
  PackageCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { CrmAdminTab } from '@/components/crm/CrmAdminTab';
import { CrmCatalogueCmsTab } from '@/components/crm/CrmCatalogueCmsTab';
import { CrmDirectoryTab } from '@/components/crm/CrmDirectoryTab';
import { CrmOperationsTab } from '@/components/crm/CrmOperationsTab';
import { CrmOrdersTab } from '@/components/crm/CrmOrdersTab';
import { CrmOverviewTab } from '@/components/crm/CrmOverviewTab';
import { CrmQuotationsTab } from '@/components/crm/CrmQuotationsTab';
import { CrmRfqsTab, CrmRfqRow } from '@/components/crm/CrmRfqsTab';
import { useAuth } from '@/context/AuthContext';

type CrmTabId =
  | 'overview'
  | 'rfqs'
  | 'quotations'
  | 'orders'
  | 'operations'
  | 'directory'
  | 'catalogue-cms'
  | 'admin';

interface CrmTabDef {
  id: CrmTabId;
  label: string;
  roles: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const CRM_TABS: CrmTabDef[] = [
  {
    id: 'overview',
    label: '11-KPI Dashboard',
    roles: [
      'super_admin',
      'admin',
      'sales_manager',
      'merchandiser',
      'procurement_manager',
      'qc_staff',
      'logistics_staff',
    ],
    icon: LayoutDashboard,
  },
  {
    id: 'rfqs',
    label: 'RFQs & Sourcing',
    roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager', 'merchandiser'],
    icon: ClipboardList,
  },
  {
    id: 'quotations',
    label: 'Quotations & Control Gate',
    roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager'],
    icon: FileSpreadsheet,
  },
  {
    id: 'orders',
    label: 'Orders',
    roles: [
      'super_admin',
      'admin',
      'sales_manager',
      'merchandiser',
      'qc_staff',
      'logistics_staff',
    ],
    icon: PackageCheck,
  },
  {
    id: 'operations',
    label: 'Sampling / QC / Logistics',
    roles: ['super_admin', 'admin', 'merchandiser', 'qc_staff', 'logistics_staff'],
    icon: Truck,
  },
  {
    id: 'directory',
    label: 'Buyers & Suppliers',
    roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager', 'merchandiser'],
    icon: Building2,
  },
  {
    id: 'catalogue-cms',
    label: 'Catalogue & CMS',
    roles: ['super_admin', 'admin', 'merchandiser', 'procurement_manager', 'sales_manager'],
    icon: Globe,
  },
  {
    id: 'admin',
    label: 'Users, Audit & 2FA',
    roles: ['super_admin', 'admin'],
    icon: ShieldCheck,
  },
];

function CrmWorkspaceContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, accessToken, hydrated } = useAuth();

  const allowedTabs = useMemo(
    () => (user ? CRM_TABS.filter((t) => t.roles.includes(user.role)) : []),
    [user],
  );

  const requestedTab = params.get('tab') as CrmTabId | null;
  const [selectedTab, setSelectedTab] = useState<CrmTabId | null>(requestedTab);
  const [prefillRfq, setPrefillRfq] = useState<CrmRfqRow | null>(null);

  const activeTab: CrmTabId =
    allowedTabs.find((t) => t.id === selectedTab)?.id || allowedTabs[0]?.id || 'overview';

  function handleSelectTab(tab: CrmTabId) {
    setSelectedTab(tab);
    router.replace(`/crm?tab=${tab}`);
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
        Loading VPS CRM...
      </div>
    );
  }

  if (!user || !accessToken) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <h1 className="text-2xl font-extrabold text-[#0F172A]">VPS CRM Access Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with your VPS internal team credentials to access CRM operations, quotations,
            orders, and administration.
          </p>
          <Link
            href="/login?next=/crm"
            className="mt-6 inline-block rounded-xl bg-[#0F172A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A8A]"
          >
            Sign In to CRM
          </Link>
        </div>
      </div>
    );
  }

  if (user.role === 'buyer' || allowedTabs.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8">
          <h1 className="text-xl font-extrabold text-amber-950">Internal VPS Team Access Only</h1>
          <p className="mt-2 text-sm text-amber-900">
            Signed in as <strong>{user.fullName}</strong> ({user.role}). B2B buyers manage RFQs,
            quotations, and orders inside the Buyer Portal.
          </p>
          <Link
            href="/portal"
            className="mt-5 inline-block rounded-xl bg-[#0F172A] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1E3A8A]"
          >
            Open Buyer Portal
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
            MOD-05 / MOD-06 · Internal VPS CRM
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
            Operations &amp; Sourcing Control Tower
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Signed in as <strong>{user.fullName}</strong> ({user.role})
          </p>
        </div>
      </div>

      <nav aria-label="CRM sections" className="mt-5 flex flex-wrap gap-2">
        {allowedTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                isActive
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

      <div className="mt-6">
        {activeTab === 'overview' && <CrmOverviewTab accessToken={accessToken} />}
        {activeTab === 'rfqs' && (
          <CrmRfqsTab
            accessToken={accessToken}
            onCreateQuotationFromRfq={(rfq) => {
              setPrefillRfq(rfq);
              handleSelectTab('quotations');
            }}
          />
        )}
        {activeTab === 'quotations' && (
          <CrmQuotationsTab
            accessToken={accessToken}
            userRole={user.role}
            prefillRfq={prefillRfq}
            onClearPrefill={() => setPrefillRfq(null)}
            onOrderConfirmed={() => handleSelectTab('orders')}
          />
        )}
        {activeTab === 'orders' && <CrmOrdersTab accessToken={accessToken} />}
        {activeTab === 'operations' && (
          <CrmOperationsTab accessToken={accessToken} userRole={user.role} />
        )}
        {activeTab === 'directory' && (
          <CrmDirectoryTab accessToken={accessToken} userRole={user.role} />
        )}
        {activeTab === 'catalogue-cms' && (
          <CrmCatalogueCmsTab accessToken={accessToken} userRole={user.role} />
        )}
        {activeTab === 'admin' && <CrmAdminTab accessToken={accessToken} />}
      </div>
    </div>
  );
}

export default function CrmPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-500">
          Loading VPS CRM...
        </div>
      }
    >
      <CrmWorkspaceContent />
    </Suspense>
  );
}
