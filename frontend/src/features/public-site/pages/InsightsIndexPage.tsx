import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Insight } from '../types'
import { SiteLink } from '../components/SiteLink'

export default function InsightsIndexPage({
  insights,
  onNavigate,
}: {
  insights: Insight[]
  onNavigate: (path: string) => void
}) {
  return (
    <>
      <div className="site-page-title">
        <span className="site-eyebrow">VPS INSIGHTS</span>
        <h1>Guides for sourcing</h1>
        <p>Practical notes on materials, samples and specifications for wholesale buyers.</p>
      </div>
      <div className="site-insight-grid">
        {insights.map((item) => (
          <SiteLink key={item.slug} to={`/insights/${item.slug}/`} onNavigate={onNavigate}>
            <img src={item.image} alt="" loading="lazy" />
            <div>
              <h2>{item.title}</h2>
              <p>{item.description}</p>
              <span>Read article <SiteIcon name="arrowRight" size={16} /></span>
            </div>
          </SiteLink>
        ))}
      </div>
    </>
  )
}
