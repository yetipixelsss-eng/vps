import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { SiteIconName } from '../../../shared/components/icons/SiteIcon'
import { roles } from '../data/resources'
import type { Resource } from '../types'
import type { WorkspaceProfile } from '../types'
import { workspaceIconFor } from '../workspaceIcons'

type NavigationItem = { id: string; label: string; icon: SiteIconName }
type NavigationGroup = { label: string; items: NavigationItem[] }

function createGroups(profile: WorkspaceProfile, resources: Resource[]): NavigationGroup[] {
  if (profile.role === 'buyer') {
    return [{
      label: 'BUYER PORTAL',
      items: [
        { id: 'overview', label: 'Overview', icon: 'grid' },
        ...resources.map(({ id, label }) => ({ id, label, icon: workspaceIconFor(id) })),
      ],
    }]
  }

  if (profile.role === 'supplier') {
    return [{
      label: 'SUPPLIER PORTAL',
      items: [
        { id: 'overview', label: 'Overview', icon: 'grid' },
        ...resources.map(({ id, label }) => ({ id, label, icon: workspaceIconFor(id) })),
      ],
    }]
  }

  return [
    { label: 'WORKSPACE', items: [{ id: 'overview', label: 'Overview', icon: 'grid' }] },
    { label: 'RELATIONSHIPS', items: resources.filter(({ id }) => ['buyers', 'suppliers'].includes(id)).map(({ id, label }) => ({ id, label, icon: workspaceIconFor(id) })) },
    { label: 'COMMERCIAL', items: resources.filter(({ id }) => ['rfqs', 'custom-sourcing', 'quotations', 'orders'].includes(id)).map(({ id, label }) => ({ id, label, icon: workspaceIconFor(id) })) },
    { label: 'OPERATIONS', items: resources.filter(({ id }) => ['products', 'categories', 'development', 'inspections', 'shipments'].includes(id)).map(({ id, label }) => ({ id, label, icon: workspaceIconFor(id) })) },
    { label: 'ADMINISTRATION', items: resources.filter(({ id }) => ['users', 'roles', 'audit-logs', 'contacts', 'cms-pages', 'cms-menus', 'redirects', 'ip-complaints', 'system-settings'].includes(id)).map(({ id, label }) => ({ id, label, icon: workspaceIconFor(id) })) },
    { label: 'ACCOUNT', items: resources.filter(({ id }) => id === 'security').map(({ id, label }) => ({ id, label, icon: workspaceIconFor(id) })) },
  ]
}

export default function WorkspaceSidebar({
  profile,
  activePage,
  resources,
  onNavigate,
  onLogout,
  logoutBusy,
  onVisitWebsite,
}: {
  profile: WorkspaceProfile
  activePage: string
  resources: Resource[]
  onNavigate: (page: string) => void
  onLogout: () => void
  logoutBusy: boolean
  onVisitWebsite: () => void
}) {
  const groups = createGroups(profile, resources)

  return (
    <aside className="sidebar">
      <button className="workspace-brand" type="button" onClick={onVisitWebsite} aria-label="Visit the VPS public website">
        <img src="/vps-assets/logo.png" alt="Variant Products Sourcing Inc." />
        <span className="workspace-brand-mark" aria-hidden="true">V</span>
      </button>
      <div className="workspace-switch">
        <div className="workspace-icon"><SiteIcon name={profile.role === 'buyer' ? 'building' : 'grid'} size={18} /></div>
        <div className="workspace-text"><strong>{profile.company_name ?? (profile.role === 'buyer' ? 'Buyer portal' : profile.role === 'supplier' ? 'Supplier portal' : 'VPS Operations')}</strong><span>{profile.role === 'buyer' ? 'Buyer workspace' : profile.role === 'supplier' ? 'Supplier workspace' : 'Internal workspace'}</span></div>
      </div>
      <nav className="side-nav" aria-label="Workspace navigation">
        {groups.map((group) => group.items.length > 0 && (
          <div className="nav-group" key={group.label}>
            <div className="nav-group-label">{group.label}</div>
            {group.items.map((item) => (
              <button className={`nav-item ${activePage === item.id ? 'active' : ''}`} type="button" key={item.id} onClick={() => onNavigate(item.id)} aria-label={item.label} title={item.label} aria-current={activePage === item.id ? 'page' : undefined}>
                <SiteIcon name={item.icon} size={19} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button className="help-card" type="button" onClick={onVisitWebsite}>
          <span className="help-icon"><SiteIcon name="mail" size={16} /></span>
          <span className="help-copy"><strong>Need a hand?</strong><span>Visit the VPS website.</span></span>
          <SiteIcon name="arrowRight" size={16} />
        </button>
        <div className="user-card">
          <div className="user-avatar">{profile.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}</div>
          <div className="user-details"><strong>{profile.full_name}</strong><span>{roles[profile.role]}</span></div>
          <button className="logout-button" type="button" onClick={onLogout} disabled={logoutBusy} title="Sign out" aria-label="Sign out">{logoutBusy ? <span className="button-spinner" /> : <SiteIcon name="arrowRight" size={18} />}</button>
        </div>
      </div>
    </aside>
  )
}
