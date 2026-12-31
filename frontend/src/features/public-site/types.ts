import type { SiteIconName } from '../../shared/components/icons/SiteIcon'

export type Category = {
  id: string
  name: string
  slug: string
  image_url: string | null
  subcategories?: Category[]
}

export type ProductImage = {
  image_url: string
  alt_text?: string | null
  is_primary?: boolean
}

export type Product = {
  id: string
  vps_sku: string
  slug: string
  name: string
  category_name: string
  short_description: string | null
  material: string | null
  finish: string | null
  colour: string | null
  length: number | null
  width: number | null
  height: number | null
  dimension_unit: string | null
  weight: number | null
  moq: number | null
  images?: ProductImage[]
}

export type ProductPageData = { items: Product[]; total: number }
export type EditorialSection = [title: string, text: string]
export type StaticPageContent = {
  title: string
  intro: string
  image: string
  sections: EditorialSection[]
}
export type Insight = {
  slug: string
  title: string
  description: string
  image: string
  sections: EditorialSection[]
}
export type CmsPageSummary = {
  slug: string
  page_type: string
  title: string
  summary: string | null
  seo_title?: string | null
  seo_description?: string | null
}
export type PublishedCmsPage = CmsPageSummary & {
  content: unknown
  canonical_url?: string | null
  og_image_url?: string | null
  no_index?: boolean
}
export type SiteMenuItem = {
  href: string
  label: string
  isCta?: boolean
}
export type SiteFooterMenu = {
  companyName?: string
  copyright?: string
  sourcingOrigin?: string
  importantLinks?: SiteMenuItem[]
  legalLinks?: SiteMenuItem[]
}
export type CmsHomeSection = {
  key: string
  title?: string
  visible?: boolean
}
export type ManufacturingRegion = [city: string, craft: string, imageNumber: number, copy: string]

export type HeroSlide = {
  first: string
  second: string
  copy: string
  action: string
  href: string
  icon: SiteIconName
  secondary: string
  secondaryHref: string
  image: string
}

export type PublicWebsiteProps = {
  route: string
  authenticated: boolean
  canSaveProducts: boolean
  onNavigate: (path: string) => void
  onOpenWorkspace: () => void
}
