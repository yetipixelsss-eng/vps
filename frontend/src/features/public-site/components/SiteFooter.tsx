import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Category, SiteFooterMenu } from '../types'
import { siteNavigation } from '../data/navigation'
import { SiteLink } from './SiteLink'

export default function SiteFooter({
  categories,
  authenticated,
  canSaveProducts,
  year,
  footerMenu,
  onNavigate,
  onOpenWorkspace,
}: {
  categories: Category[]
  authenticated: boolean
  canSaveProducts: boolean
  year: number
  footerMenu: SiteFooterMenu | null
  onNavigate: (path: string) => void
  onOpenWorkspace: () => void
}) {
  const buyerPath = (path: string) => {
    if (!authenticated) return path === '/login/' || path === '/register/'
      ? path
      : `/login/?next=${encodeURIComponent(path)}`
    if (path === '/shortlist/' && !canSaveProducts) return '/workspace'
    return path
  }
  const importantLinks = footerMenu?.importantLinks ?? siteNavigation.map(([href, label]) => ({ href, label }))
  const legalLinks = footerMenu?.legalLinks ?? [
    { href: '/policies/terms/', label: 'Policies and terms' },
    { href: '/policies/privacy/', label: 'Privacy' },
  ]
  const companyName = footerMenu?.companyName || 'Variant Products Sourcing Inc.'
  const copyright = footerMenu?.copyright
    ? footerMenu.copyright.replace(/\{year\}/g, String(year))
    : `© ${year} ${companyName}. All rights reserved.`

  return (
    <>
      <footer className="site-footer">
        <div className="site-wrap site-footer-grid">
          <div className="site-footer-brand">
            <SiteLink to="/" onNavigate={onNavigate}>
              <img src="/vps-assets/logo.png" alt={companyName} />
            </SiteLink>
            <p>{companyName} coordinates wholesale sourcing, samples and production{footerMenu?.sourcingOrigin ? ` in ${footerMenu.sourcingOrigin}` : ' in India'}.</p>
            <SiteLink to="/contact/" onNavigate={onNavigate}>Contact the team <SiteIcon name="mail" size={16} /></SiteLink>
          </div>
          <div>
            <h2>VPS</h2>
            {importantLinks.map(({ href, label }) => <SiteLink key={href} to={href} onNavigate={onNavigate}>{label}</SiteLink>)}
            {!footerMenu?.importantLinks && <>
              <SiteLink to="/manufacturing-network/" onNavigate={onNavigate}>Manufacturing Network</SiteLink>
              <SiteLink to="/insights/" onNavigate={onNavigate}>Insights</SiteLink>
            </>}
          </div>
          <div>
            <h2>Categories</h2>
            {categories.map((item) => (
              <SiteLink key={item.id} to={`/catalogue/?categoryId=${encodeURIComponent(item.id)}`} onNavigate={onNavigate}>
                {item.name === 'Home Textiles & Furnishings' ? 'Home Textiles' : item.name}
              </SiteLink>
            ))}
          </div>
          <div>
            <h2>Buyer portal</h2>
            {authenticated
              ? <SiteLink to="/workspace" onNavigate={onNavigate}>Buyer dashboard</SiteLink>
              : <SiteLink to="/login/" onNavigate={onNavigate}>Login</SiteLink>}
            {!authenticated && <SiteLink to="/register/" onNavigate={onNavigate}>Register</SiteLink>}
            <SiteLink to={buyerPath('/shortlist/')} onNavigate={onNavigate}>Shortlist</SiteLink>
            <SiteLink to={buyerPath('/rfq/')} onNavigate={onNavigate}>Request a quote</SiteLink>
            <SiteLink to={buyerPath('/custom-sourcing/')} onNavigate={onNavigate}>Custom sourcing</SiteLink>
            {legalLinks.map(({ href, label }) => <SiteLink key={href} to={href} onNavigate={onNavigate}>{label}</SiteLink>)}
          </div>
          <p className="site-footer-legal">{copyright}</p>
        </div>
      </footer>
      <nav className="site-bottom-nav" aria-label="Buyer shortcuts">
        <SiteLink to="/" onNavigate={onNavigate}><SiteIcon name="home" /> <span>Home</span></SiteLink>
        <SiteLink to="/catalogue/" onNavigate={onNavigate}><SiteIcon name="grid" /> <span>Categories</span></SiteLink>
        <SiteLink to={buyerPath('/shortlist/')} onNavigate={onNavigate}><SiteIcon name="favourite" /> <span>Shortlist</span></SiteLink>
        <SiteLink to={buyerPath('/rfq/')} onNavigate={onNavigate}><SiteIcon name="task" /> <span>RFQ List</span></SiteLink>
        {authenticated
          ? <button type="button" onClick={onOpenWorkspace}><SiteIcon name="account" /> <span>Account</span></button>
          : <SiteLink to="/login/" onNavigate={onNavigate}><SiteIcon name="account" /> <span>Account</span></SiteLink>}
      </nav>
    </>
  )
}
