import type { FormEvent } from 'react'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import { siteNavigation } from '../data/navigation'
import type { SiteMenuItem } from '../types'
import { SiteLink } from './SiteLink'

type SiteHeaderProps = {
  path: string
  authenticated: boolean
  canSaveProducts: boolean
  search: string
  headerMenu: SiteMenuItem[] | null
  onNavigate: (path: string) => void
  onOpenWorkspace: () => void
  onSearchChange: (value: string) => void
  onSearchSubmit: () => void
}

export default function SiteHeader({
  path,
  authenticated,
  canSaveProducts,
  search,
  headerMenu,
  onNavigate,
  onOpenWorkspace,
  onSearchChange,
  onSearchSubmit,
}: SiteHeaderProps) {
  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSearchSubmit()
  }

  const buyerPath = (destination: string) => {
    if (!authenticated) return `/login/?next=${encodeURIComponent(destination)}`
    if (destination === '/shortlist/' && !canSaveProducts) return '/workspace'
    return destination
  }
  const navigation: SiteMenuItem[] = headerMenu ?? siteNavigation.map(([href, label]) => ({ href, label }))
  const hasCustomSourcing = navigation.some((item) => item.href === '/custom-sourcing/')

  return (
    <header className="site-header">
      <div className="site-topbar">
        <div className="site-wrap site-topbar-inner">
          <span><SiteIcon name="globe" size={16} /> Sourcing from India for wholesale buyers</span>
          <SiteLink to="/contact/" onNavigate={onNavigate}><SiteIcon name="mail" size={16} /> Contact VPS</SiteLink>
          {authenticated
            ? <button type="button" onClick={onOpenWorkspace}><SiteIcon name="account" size={16} /> Open workspace</button>
            : <SiteLink to="/login/" onNavigate={onNavigate}><SiteIcon name="account" size={16} /> Login / Register</SiteLink>}
        </div>
      </div>
      <div className="site-wrap site-masthead">
        <button className="site-mobile-menu" type="button" aria-label="Open catalogue" onClick={() => onNavigate('/catalogue/')}>
          <SiteIcon name="menu" />
        </button>
        <SiteLink to="/" onNavigate={onNavigate} className="site-logo-link">
          <img className="site-logo" src="/vps-assets/logo.png" alt="Variant Products Sourcing Inc." />
        </SiteLink>
        <form className="site-search" onSubmit={submitSearch}>
          <input
            aria-label="Search products, materials, or SKU"
            placeholder="Search products…"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <button type="submit" aria-label="Search"><SiteIcon name="search" size={20} /></button>
        </form>
        <SiteLink to={buyerPath('/shortlist/')} onNavigate={onNavigate} className="site-header-action">
          <span><SiteIcon name="favourite" size={21} /></span> Shortlist
        </SiteLink>
        <SiteLink to={buyerPath('/rfq/')} onNavigate={onNavigate} className="site-header-action">
          <span><SiteIcon name="task" size={21} /></span> RFQ List
        </SiteLink>
        <SiteLink to={buyerPath('/rfq/')} onNavigate={onNavigate} className="site-header-quote" aria-label="Request a Quote">
          <span className="site-header-quote-label">Request a Quote</span>
          <span className="site-header-quote-short" aria-hidden="true">Quote</span>
          <SiteIcon name="quote" size={18} />
        </SiteLink>
      </div>
      <nav className="site-nav">
        <div className="site-wrap site-nav-inner">
          <SiteLink to="/catalogue/" onNavigate={onNavigate} className="site-category-link">
            <SiteIcon name="menu" /> <span>Browse Categories</span>
          </SiteLink>
          {navigation.map((item) => (
            <SiteLink
              key={item.href}
              to={item.href}
              onNavigate={onNavigate}
              className={item.isCta ? 'site-custom-link' : path === item.href ? 'is-active' : ''}
            >
              {item.isCta && <SiteIcon name="quote" />}
              {item.label}
            </SiteLink>
          ))}
          {!hasCustomSourcing && (
            <SiteLink to={buyerPath('/custom-sourcing/')} onNavigate={onNavigate} className="site-custom-link">
              <SiteIcon name="pen" /> <span>Custom Sourcing</span>
            </SiteLink>
          )}
        </div>
      </nav>
    </header>
  )
}
