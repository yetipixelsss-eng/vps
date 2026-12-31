import type { ReactNode } from 'react'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Resource } from '../types'
import type { WorkspaceProfile } from '../types'
import WorkspaceSidebar from './WorkspaceSidebar'

export default function WorkspaceShell({
  profile,
  activePage,
  pageLabel,
  resources,
  onNavigate,
  onLogout,
  logoutBusy,
  onVisitWebsite,
  children,
}: {
  profile: WorkspaceProfile
  activePage: string
  pageLabel: string
  resources: Resource[]
  onNavigate: (page: string) => void
  onLogout: () => void
  logoutBusy: boolean
  onVisitWebsite: () => void
  children: ReactNode
}) {
  return (
    <div className="app-shell">
      <WorkspaceSidebar
        profile={profile}
        activePage={activePage}
        resources={resources}
        onNavigate={onNavigate}
        onLogout={onLogout}
        logoutBusy={logoutBusy}
        onVisitWebsite={onVisitWebsite}
      />
      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumbs"><span>VPS Workspace</span><span className="crumb-separator">/</span><strong>{pageLabel}</strong></div>
          <div className="topbar-actions">
            <button className="secondary-button" type="button" onClick={onVisitWebsite} aria-label="Visit the VPS public website" title="Visit the VPS public website"><SiteIcon name="home" size={17} /> Visit website</button>
            <span className="secure-status"><span className="status-dot" />Connected</span>
            <button className="avatar-button" type="button" title={profile.full_name} aria-label={`Signed in as ${profile.full_name}`}>{profile.full_name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}</button>
          </div>
        </header>
        {children}
      </main>
    </div>
  )
}
