import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { EditorialSection, ManufacturingRegion, StaticPageContent } from '../types'
import PageIntro from '../components/PageIntro'
import { SiteLink } from '../components/SiteLink'

type ProcessStep = [title: string, text: string]

export function EditorialPage({
  content,
  regions,
  processSteps,
  onNavigate,
}: {
  content: StaticPageContent
  regions?: ManufacturingRegion[]
  processSteps: ProcessStep[]
  onNavigate: (path: string) => void
}) {
  return (
    <>
      <PageIntro title={content.title} description={content.intro} image={content.image} />
      {content.sections.length > 0 && <EditorialSections sections={content.sections} />}
      {regions && <ManufacturingRegionGrid regions={regions} />}
      {!regions && <ProcessSection steps={processSteps} />}
      <section className="site-custom-banner">
        <div>
          <span className="site-eyebrow">START A CONVERSATION</span>
          <h2>What are you looking to source?</h2>
          <p>Share the products, quantity and destination for your enquiry.</p>
        </div>
        <SiteLink to="/contact/" onNavigate={onNavigate} className="site-primary">
          Contact VPS <SiteIcon name="mail" />
        </SiteLink>
      </section>
    </>
  )
}

export function InsightArticlePage({
  content,
  onNavigate,
}: {
  content: StaticPageContent
  onNavigate: (path: string) => void
}) {
  return (
    <>
      <PageIntro title={content.title} description={content.intro} image={content.image} />
      <EditorialSections sections={content.sections} />
      <SiteLink to="/insights/" onNavigate={onNavigate} className="site-text-link">
        <SiteIcon name="arrowLeft" size={17} /> All insights
      </SiteLink>
    </>
  )
}

function EditorialSections({ sections }: { sections: EditorialSection[] }) {
  return (
    <div className="site-editorial-grid">
      {sections.map(([title, text]) => <article key={title}><h2>{title}</h2><p>{text}</p></article>)}
    </div>
  )
}

function ProcessSection({ steps }: { steps: ProcessStep[] }) {
  return (
    <section className="site-section">
      <div className="site-section-heading">
        <div><span className="site-eyebrow">FROM BRIEF TO DISPATCH</span><h2>How VPS works</h2></div>
      </div>
      <div className="site-process-grid">
        {steps.map(([title, text], index) => (
          <article key={title}><small>0{index + 1}</small><h3>{title}</h3><p>{text}</p></article>
        ))}
      </div>
    </section>
  )
}

function ManufacturingRegionGrid({ regions }: { regions: ManufacturingRegion[] }) {
  return (
    <div className="site-region-grid">
      {regions.map(([city, craft, imageNumber, copy]) => (
        <article key={city}>
          <img src={`/vps-assets/${imageNumber}.webp`} alt="" loading="lazy" />
          <small>{craft}</small>
          <h2>{city}</h2>
          <p>{copy}</p>
        </article>
      ))}
    </div>
  )
}
