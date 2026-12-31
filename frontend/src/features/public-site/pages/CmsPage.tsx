import type { PublishedCmsPage } from '../types'

type CmsContentSection = {
  title?: string
  body?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readCmsContent(content: unknown): { body: string; sections: CmsContentSection[] } {
  if (!isRecord(content)) return { body: '', sections: [] }

  const body = typeof content.body === 'string' ? content.body.trim() : ''
  const sections = Array.isArray(content.sections)
    ? content.sections.flatMap((section): CmsContentSection[] => {
      if (!isRecord(section) || section.visible === false) return []
      const title = typeof section.title === 'string' ? section.title.trim() : ''
      const text = typeof section.body === 'string'
        ? section.body
        : typeof section.text === 'string'
          ? section.text
          : typeof section.description === 'string'
            ? section.description
            : ''
      return title || text ? [{ ...(title ? { title } : {}), ...(text ? { body: text.trim() } : {}) }] : []
    })
    : []

  return { body, sections }
}

export default function CmsPage({ page }: { page: PublishedCmsPage }) {
  const content = readCmsContent(page.content)
  const paragraphs = content.body.split(/\n{2,}/).map((text) => text.trim()).filter(Boolean)

  return (
    <>
      <header className="site-page-title">
        <span className="site-eyebrow">{page.page_type === 'legal' ? 'POLICIES' : 'VPS'}</span>
        <h1>{page.title}</h1>
        {page.summary && <p>{page.summary}</p>}
      </header>
      {(paragraphs.length > 0 || content.sections.length > 0) && (
        <div className="site-editorial-grid">
          {paragraphs.map((paragraph, index) => <article key={`body-${index}`}><p>{paragraph}</p></article>)}
          {content.sections.map((section, index) => (
            <article key={`${section.title ?? 'section'}-${index}`}>
              {section.title && <h2>{section.title}</h2>}
              {section.body && <p>{section.body}</p>}
            </article>
          ))}
        </div>
      )}
    </>
  )
}
