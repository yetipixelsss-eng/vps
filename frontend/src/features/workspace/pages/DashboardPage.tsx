import { useEffect, useState } from 'react'
import { apiRequest } from '../../../shared/api/client'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { SiteIconName } from '../../../shared/components/icons/SiteIcon'
import { resources, roles } from '../data/resources'
import type { DashboardMetrics, Resource, Role, WorkspaceProfile } from '../types'
import { workspaceIconFor } from '../workspaceIcons'

const metricsConfig: { key: keyof DashboardMetrics; label: string; icon: SiteIconName; color: string; roles: Role[] }[] = [
  { key: 'totalBuyers', label: 'Total buyers', icon: 'building', color: 'blue', roles: ['super_admin', 'admin', 'sales_manager'] },
  { key: 'newBuyers', label: 'New buyers', icon: 'account', color: 'sky', roles: ['super_admin', 'admin', 'sales_manager'] },
  { key: 'totalRfqs', label: 'Total RFQs', icon: 'task', color: 'blue', roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager', 'merchandiser'] },
  { key: 'pendingRfqs', label: 'Pending RFQs', icon: 'task', color: 'mist', roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager', 'merchandiser'] },
  { key: 'quotationsSent', label: 'Quotations sent', icon: 'quote', color: 'sky', roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager'] },
  { key: 'pendingQuotations', label: 'Awaiting response', icon: 'mail', color: 'mist', roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager'] },
  { key: 'approvedQuotations', label: 'Approved quotes', icon: 'add', color: 'blue', roles: ['super_admin', 'admin', 'sales_manager', 'procurement_manager'] },
  { key: 'activeOrders', label: 'Active orders', icon: 'layers', color: 'sky', roles: ['super_admin', 'admin', 'sales_manager', 'merchandiser', 'qc_staff', 'logistics_staff'] },
  { key: 'pendingProduction', label: 'In production queue', icon: 'layers', color: 'mist', roles: ['super_admin', 'admin', 'merchandiser', 'procurement_manager'] },
  { key: 'pendingInspection', label: 'Pending inspection', icon: 'compare', color: 'blue', roles: ['super_admin', 'admin', 'merchandiser', 'qc_staff'] },
  { key: 'shipmentsDispatched', label: 'Dispatched recently', icon: 'map', color: 'sky', roles: ['super_admin', 'admin', 'logistics_staff'] },
]

const dashboardCopy: Record<Role, { heading: string; summary: string }> = {
  super_admin: { heading: 'Platform overview', summary: 'Monitor access, activity, and the complete sourcing pipeline.' },
  admin: { heading: 'Operations overview', summary: 'Keep team access and sourcing operations moving.' },
  sales_manager: { heading: 'Commercial pipeline', summary: 'Follow buyer relationships, RFQs, quotations, and orders.' },
  merchandiser: { heading: 'Product operations', summary: 'Coordinate product development, production, and quality checks.' },
  procurement_manager: { heading: 'Procurement overview', summary: 'Track supplier coordination, RFQs, quotations, and production.' },
  qc_staff: { heading: 'Quality queue', summary: 'Focus on inspections and orders that need quality review.' },
  logistics_staff: { heading: 'Dispatch overview', summary: 'Track active orders and recently dispatched shipments.' },
  buyer: { heading: 'Your sourcing workspace', summary: 'Track saved products, quote requests, quotations, and orders.' },
  supplier: { heading: 'Your supplier workspace', summary: 'Review your supplier profile and products linked to VPS.' },
}

export default function DashboardPage(props: { profile: WorkspaceProfile; onNavigate: (page: string) => void }) {
  if (props.profile.role === 'buyer') return <BuyerDashboard {...props} />
  if (props.profile.role === 'supplier') return <SupplierDashboard {...props} />
  return <StaffDashboard {...props} />
}

function StaffDashboard({ profile, onNavigate }: { profile: WorkspaceProfile; onNavigate: (page: string) => void }) {
  const [result, setResult] = useState<{ key: string; metrics: DashboardMetrics } | null>(null)
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null)
  const [revision, setRevision] = useState(0)
  const [periodDays, setPeriodDays] = useState(30)
  const firstName = profile.full_name.trim().split(/\s+/)[0]
  const copy = dashboardCopy[profile.role]
  const visibleMetrics = metricsConfig.filter((item) => item.roles.includes(profile.role))
  const visibleResources = resources.filter((resource) => resource.roles.includes(profile.role))
  const canOpen = (page: string) => visibleResources.some((resource) => resource.id === page)
  const requestKey = `${periodDays}:${revision}`
  const loading = result?.key !== requestKey && failure?.key !== requestKey
  const metrics = result?.key === requestKey ? result.metrics : null
  const error = failure?.key === requestKey ? failure.message : ''

  useEffect(() => {
    let active = true
    const to = new Date()
    const from = new Date(to.getTime() - (periodDays - 1) * 86400_000)
    const query = new URLSearchParams({ from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) })
    apiRequest<DashboardMetrics>(`/operations/dashboard?${query}`)
      .then((nextMetrics) => {
        if (active) setResult({ key: requestKey, metrics: nextMetrics })
      })
      .catch((cause: unknown) => {
        if (active) setFailure({ key: requestKey, message: cause instanceof Error ? cause.message : 'Could not load dashboard data.' })
      })
    return () => { active = false }
  }, [periodDays, requestKey])

  return (
    <section className="content-area">
      <DashboardHeader
        kicker={`${roles[profile.role].toUpperCase()} DASHBOARD`}
        title={`Good to see you, ${firstName}`}
        summary={copy.summary}
        loading={loading}
        onRefresh={() => setRevision((value) => value + 1)}
      />

      <div className="period-banner">
        <div className="period-icon"><SiteIcon name="task" size={18} /></div>
        <div><strong>{copy.heading}</strong><span>{copy.summary}</span></div>
        <label className="period-range"><span className="period-pulse" /><select aria-label="Dashboard date range" value={periodDays} onChange={(event) => setPeriodDays(Number(event.target.value))}><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select><SiteIcon name="arrowRight" size={15} /></label>
      </div>

      {error && <div className="data-error" role="alert"><strong>Dashboard data is unavailable.</strong><span>{error}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Try again</button></div>}

      <div className="metrics-grid">
        {visibleMetrics.map((item) => (
          <MetricCard
            key={item.key}
            label={item.label}
            value={metrics?.[item.key] ?? '—'}
            icon={item.icon}
            color={item.color}
            loading={loading}
            footnote={item.key === 'newBuyers' || item.key === 'shipmentsDispatched' ? 'in selected period' : 'current pipeline'}
          />
        ))}
      </div>

      <div className="dashboard-lower">
        <section className="panel pipeline-panel">
          <div className="panel-heading"><div><div className="panel-kicker">ROLE PRIORITIES</div><h2>{copy.heading}</h2></div><span className="panel-more" aria-hidden="true">•••</span></div>
          {[
            { page: 'rfqs', title: 'RFQs to review', description: 'Submitted and awaiting the next action', metric: 'pendingRfqs' as const, icon: 'task' as const, marker: 'mark-rfq' },
            { page: 'quotations', title: 'Quotations awaiting reply', description: 'Keep buyer decisions and follow-ups on track', metric: 'pendingQuotations' as const, icon: 'quote' as const, marker: 'mark-quote' },
            { page: 'orders', title: 'Active orders', description: 'Production, inspection, and dispatch in progress', metric: 'activeOrders' as const, icon: 'layers' as const, marker: 'mark-order' },
          ].filter((item) => canOpen(item.page)).map((item) => (
            <div className="pipeline-row" key={item.page}>
              <div className={`pipeline-mark ${item.marker}`}><SiteIcon name={item.icon} size={16} /></div>
              <div className="pipeline-copy"><strong>{item.title}</strong><span>{item.description}</span></div>
              <span className="pipeline-count">{loading ? '—' : metrics?.[item.metric] ?? 0}</span>
              <button className="row-arrow" type="button" onClick={() => onNavigate(item.page)} aria-label={`Open ${item.title}`}><SiteIcon name="arrowRight" size={16} /></button>
            </div>
          ))}
          {!canOpen('rfqs') && !canOpen('quotations') && !canOpen('orders') && <p className="pipeline-footer">Your role priorities will appear here.</p>}
          <div className="pipeline-footer">Your role determines which records you can access.</div>
        </section>

        <QuickAccessPanel title="Your workspace" resources={visibleResources} onNavigate={onNavigate} />
      </div>
      <footer className="page-footer"><span>VPS WORKSPACE</span><span>Workspace access: <strong>{roles[profile.role]}</strong></span><span>Times shown in your local timezone</span></footer>
    </section>
  )
}

type PageSummary = { items?: unknown[]; total?: number }

function BuyerDashboard({ profile, onNavigate }: { profile: WorkspaceProfile; onNavigate: (page: string) => void }) {
  const [result, setResult] = useState<{ revision: number; totals: number[] } | null>(null)
  const [failure, setFailure] = useState<{ revision: number; message: string } | null>(null)
  const [revision, setRevision] = useState(0)
  const requestKey = revision
  const loading = result?.revision !== requestKey && failure?.revision !== requestKey
  const error = failure?.revision === requestKey ? failure.message : ''
  const totals = result?.revision === requestKey ? result.totals : [0, 0, 0, 0]
  const firstName = profile.full_name.trim().split(/\s+/)[0]
  const visibleResources = resources.filter((resource) => resource.roles.includes('buyer'))

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest<PageSummary>('/buyers/me/saved-products?page=1&limit=1'),
      apiRequest<PageSummary>('/rfqs/my?page=1&limit=1'),
      apiRequest<PageSummary>('/quotations/my?page=1&limit=1'),
      apiRequest<PageSummary>('/orders/my?page=1&limit=1'),
    ])
      .then((pages) => {
        if (active) setResult({
          revision: requestKey,
          totals: pages.map((page) => page.total ?? page.items?.length ?? 0),
        })
      })
      .catch((cause: unknown) => {
        if (active) setFailure({
          revision: requestKey,
          message: cause instanceof Error ? cause.message : 'Could not load buyer workspace data.',
        })
      })
    return () => { active = false }
  }, [requestKey])

  return (
    <section className="content-area">
      <DashboardHeader
        kicker="BUYER DASHBOARD"
        title={`Welcome, ${firstName}`}
        summary={dashboardCopy.buyer.summary}
        loading={loading}
        onRefresh={() => setRevision((value) => value + 1)}
      />
      {error && <div className="data-error" role="alert"><strong>Your workspace data is unavailable.</strong><span>{error}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Try again</button></div>}
      <div className="period-banner">
        <div className="period-icon"><SiteIcon name="building" size={18} /></div>
        <div><strong>{profile.company_name ?? 'Buyer account'}</strong><span>See the latest activity for your sourcing requests.</span></div>
        <button className="primary-button" type="button" onClick={() => onNavigate('buyer-catalogue')}>Browse catalogue <SiteIcon name="arrowRight" size={16} /></button>
      </div>
      <div className="metrics-grid">
        {[
          { label: 'Saved products', value: totals[0], icon: 'favourite' as const, color: 'blue', footnote: 'in your shortlist' },
          { label: 'My RFQs', value: totals[1], icon: 'task' as const, color: 'sky', footnote: 'sourcing requests' },
          { label: 'My quotations', value: totals[2], icon: 'quote' as const, color: 'mist', footnote: 'from VPS' },
          { label: 'My orders', value: totals[3], icon: 'layers' as const, color: 'blue', footnote: 'in progress or complete' },
        ].map((item) => (
          <MetricCard key={item.label} {...item} loading={loading} />
        ))}
      </div>
      <QuickAccessPanel title="Buyer portal" resources={visibleResources} onNavigate={onNavigate} />
      <footer className="page-footer"><span>VPS BUYER PORTAL</span><span>Only your company’s sourcing records are shown.</span><span>Times shown in your local timezone</span></footer>
    </section>
  )
}

type SupplierPortalProfile = {
  supplier_code: string
  company_name: string
  country: string
  product_categories: string[]
  status: string
}

function SupplierDashboard({ profile, onNavigate }: { profile: WorkspaceProfile; onNavigate: (page: string) => void }) {
  const [result, setResult] = useState<{ revision: number; profile: SupplierPortalProfile; productTotal: number } | null>(null)
  const [failure, setFailure] = useState<{ revision: number; message: string } | null>(null)
  const [revision, setRevision] = useState(0)
  const requestKey = revision
  const loading = result?.revision !== requestKey && failure?.revision !== requestKey
  const error = failure?.revision === requestKey ? failure.message : ''
  const firstName = profile.full_name.trim().split(/\s+/)[0]
  const visibleResources = resources.filter((resource) => resource.roles.includes('supplier'))

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest<SupplierPortalProfile>('/suppliers/me/profile'),
      apiRequest<PageSummary>('/suppliers/me/products?page=1&limit=1'),
    ])
      .then(([supplier, products]) => {
        if (active) setResult({
          revision: requestKey,
          profile: supplier,
          productTotal: products.total ?? products.items?.length ?? 0,
        })
      })
      .catch((cause: unknown) => {
        if (active) setFailure({
          revision: requestKey,
          message: cause instanceof Error ? cause.message : 'Could not load supplier workspace data.',
        })
      })
    return () => { active = false }
  }, [requestKey])

  return (
    <section className="content-area">
      <DashboardHeader
        kicker="SUPPLIER DASHBOARD"
        title={`Welcome, ${firstName}`}
        summary={dashboardCopy.supplier.summary}
        loading={loading}
        onRefresh={() => setRevision((value) => value + 1)}
      />
      {error && <div className="data-error" role="alert"><strong>Your supplier data is unavailable.</strong><span>{error}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Try again</button></div>}
      <div className="metrics-grid">
        <MetricCard label="Linked products" value={result?.productTotal ?? 0} icon="shapes" color="blue" loading={loading} footnote="associated with your supplier account" />
        <MetricCard label="Supplier status" value={result?.profile.status ?? '—'} icon="building" color="sky" loading={loading} footnote={result?.profile.supplier_code ?? 'supplier account'} />
      </div>
      <section className="panel supplier-summary">
        <div className="panel-heading"><div><div className="panel-kicker">SUPPLIER PROFILE</div><h2>{result?.profile.company_name ?? profile.company_name ?? 'Your company'}</h2></div><span>{result?.profile.country ?? ''}</span></div>
        <p>{result?.profile.product_categories.join(', ') || 'Product categories have not been added yet.'}</p>
      </section>
      <QuickAccessPanel title="Supplier portal" resources={visibleResources} onNavigate={onNavigate} />
      <footer className="page-footer"><span>VPS SUPPLIER PORTAL</span><span>Only products linked to your supplier account are shown.</span><span>Times shown in your local timezone</span></footer>
    </section>
  )
}

function DashboardHeader({
  kicker,
  title,
  summary,
  loading,
  onRefresh,
}: {
  kicker: string
  title: string
  summary: string
  loading: boolean
  onRefresh: () => void
}) {
  return (
    <div className="welcome-row">
      <div>
        <div className="date-label">{kicker}</div>
        <h1>{title}<span className="wave"><SiteIcon name="globe" size={20} /></span></h1>
        <p className="page-subtitle">{summary}</p>
      </div>
      <button className="secondary-button refresh-button" type="button" onClick={onRefresh} disabled={loading}><span className={loading ? 'rotate' : ''}><SiteIcon name="refresh" size={16} /></span> Refresh data</button>
    </div>
  )
}

function MetricCard({
  label,
  value,
  icon,
  color,
  loading,
  footnote,
}: {
  label: string
  value: number | string
  icon: SiteIconName
  color: string
  loading: boolean
  footnote: string
}) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${color}`}><SiteIcon name={icon} size={18} /></div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{loading ? <span className="skeleton-value" /> : value}</div>
      <div className="metric-footnote">{footnote}</div>
    </article>
  )
}

function QuickAccessPanel({
  title,
  resources: items,
  onNavigate,
}: {
  title: string
  resources: Resource[]
  onNavigate: (page: string) => void
}) {
  return (
    <section className="panel quick-panel">
      <div className="panel-heading"><div><div className="panel-kicker">QUICK ACCESS</div><h2>{title}</h2></div><span className="quick-count">{items.length} areas</span></div>
      <div className="quick-grid">
        {items.slice(0, 6).map((item) => (
          <button className="quick-link" type="button" key={item.id} onClick={() => onNavigate(item.id)}>
            <span className="quick-link-icon"><SiteIcon name={workspaceIconFor(item.id)} size={17} /></span><span><strong>{item.label}</strong><small>{item.description}</small></span><SiteIcon name="arrowRight" size={15} />
          </button>
        ))}
      </div>
    </section>
  )
}
