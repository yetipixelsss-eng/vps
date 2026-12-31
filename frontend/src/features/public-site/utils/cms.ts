import type {
  CmsPageSummary,
  CmsHomeSection,
  SiteFooterMenu,
  SiteMenuItem,
} from '../types'

export type ParsedCmsMenus = {
  header: SiteMenuItem[]
  footer: SiteFooterMenu
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasControlCharacters(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })
}

function normalizeCmsPath(value: unknown): string | null {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    hasControlCharacters(value)
  ) {
    return null
  }

  const queryStart = value.indexOf('?')
  const pathname = queryStart === -1 ? value : value.slice(0, queryStart)
  const search = queryStart === -1 ? '' : value.slice(queryStart)
  const mappedPath = pathname === '/blog' || pathname === '/blog/'
    ? '/insights/'
    : pathname.endsWith('/')
      ? pathname
      : `${pathname}/`

  return `${mappedPath}${search}`
}

function menuLabelFromPath(path: string): string {
  const pathname = path.split('?')[0]
  const segment = pathname.split('/').filter(Boolean).at(-1) ?? 'Home'
  if (segment === 'rfq') return 'Request a quote'
  if (segment === 'blog') return 'Insights'
  return segment.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function parseMenuItems(value: unknown): SiteMenuItem[] | null {
  if (!Array.isArray(value)) return null

  const items: SiteMenuItem[] = []
  for (const entry of value) {
    const record = typeof entry === 'string'
      ? { href: entry }
      : isRecord(entry)
        ? entry
        : null
    if (!record) return null

    const href = normalizeCmsPath(record.href)
    if (!href) return null
    const label = typeof record.label === 'string' && record.label.trim()
      ? record.label.trim()
      : menuLabelFromPath(href)
    if (record.isCta !== undefined && typeof record.isCta !== 'boolean') return null

    items.push({
      href,
      label,
      ...(record.isCta === true ? { isCta: true } : {}),
    })
  }
  return items
}

export function parseCmsHeaderMenu(value: unknown): SiteMenuItem[] | null {
  return parseMenuItems(value)
}

export function parseCmsPageSummaries(value: unknown): CmsPageSummary[] | null {
  if (!Array.isArray(value)) return null

  const pages: CmsPageSummary[] = []
  for (const entry of value) {
    if (
      !isRecord(entry) ||
      typeof entry.slug !== 'string' ||
      typeof entry.page_type !== 'string' ||
      typeof entry.title !== 'string' ||
      (entry.summary !== null && typeof entry.summary !== 'string')
    ) {
      return null
    }
    pages.push({
      slug: entry.slug,
      page_type: entry.page_type,
      title: entry.title,
      summary: entry.summary,
      ...(typeof entry.seo_title === 'string' || entry.seo_title === null ? { seo_title: entry.seo_title } : {}),
      ...(typeof entry.seo_description === 'string' || entry.seo_description === null ? { seo_description: entry.seo_description } : {}),
    })
  }
  return pages
}

export function parseCmsFooterMenu(value: unknown): SiteFooterMenu | null {
  if (!isRecord(value)) return null
  const result: SiteFooterMenu = {}
  for (const field of ['companyName', 'copyright', 'sourcingOrigin'] as const) {
    const valueForField = value[field]
    if (valueForField !== undefined && typeof valueForField !== 'string') return null
    if (typeof valueForField === 'string') result[field] = valueForField.trim()
  }

  for (const field of ['importantLinks', 'legalLinks'] as const) {
    const menuItems = value[field]
    if (menuItems !== undefined) {
      const parsed = parseMenuItems(menuItems)
      if (!parsed) return null
      result[field] = parsed
    }
  }
  return result
}

export function parseCmsMenus(value: unknown): ParsedCmsMenus | null {
  if (!isRecord(value)) return null
  const header = parseCmsHeaderMenu(value.header)
  const footer = parseCmsFooterMenu(value.footer)
  return header && footer ? { header, footer } : null
}

export function cmsPageSlugForPath(path: string): string | null {
  if (path === '/') return 'home'
  if (path === '/policies/privacy/') return 'privacy-policy'
  if (path === '/policies/terms/') return 'terms-and-conditions'

  if (path.startsWith('/legal/') || path.startsWith('/insights/')) {
    const slug = path.split('/')[2]
    return slug || null
  }

  const reservedPaths = [
    '/catalogue/',
    '/categories/',
    '/contact/',
    '/custom-sourcing/',
    '/login/',
    '/register/',
    '/rfq/',
    '/workspace/',
    '/buyer/',
  ]
  if (reservedPaths.some((reservedPath) => path.startsWith(reservedPath)) || path.startsWith('/products/')) {
    return null
  }

  return path.slice(1).replace(/\/$/, '') || null
}

export function parseCmsHomeSections(content: unknown): CmsHomeSection[] | undefined {
  if (!isRecord(content) || !Array.isArray(content.sections)) return undefined

  const sections: CmsHomeSection[] = []
  for (const value of content.sections) {
    if (!isRecord(value) || typeof value.key !== 'string' || !value.key.trim()) return undefined
    if (value.title !== undefined && typeof value.title !== 'string') return undefined
    if (value.visible !== undefined && typeof value.visible !== 'boolean') return undefined
    sections.push({
      key: value.key,
      ...(typeof value.title === 'string' ? { title: value.title } : {}),
      ...(typeof value.visible === 'boolean' ? { visible: value.visible } : {}),
    })
  }
  return sections
}
