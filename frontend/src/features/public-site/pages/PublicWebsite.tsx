import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest } from '../../../shared/api/client'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { SiteIconName } from '../../../shared/components/icons/SiteIcon'
import ContactSection from '../components/ContactSection'
import ProductDetail from '../components/ProductDetail'
import CmsPage from './CmsPage'
import { EditorialPage, InsightArticlePage } from './EditorialPage'
import SiteFooter from '../components/SiteFooter'
import SiteHeader from '../components/SiteHeader'
import { SiteLink } from '../components/SiteLink'
import CategoryDirectoryPage from './CategoryDirectoryPage'
import CataloguePage from './CataloguePage'
import HomePage from './HomePage'
import InsightsIndexPage from './InsightsIndexPage'
import {
  cmsPageSlugForPath,
  parseCmsHomeSections,
  parseCmsMenus,
  parseCmsPageSummaries,
} from '../utils/cms'
import type {
  Category,
  CmsPageSummary,
  Insight,
  Product,
  ProductPageData,
  PublishedCmsPage,
  PublicWebsiteProps,
  SiteFooterMenu,
  SiteMenuItem,
  StaticPageContent,
} from '../types'
import '../public-site.css'

const heroSlides: {
  first: string
  second: string
  copy: string
  action: string
  href: string
  icon: SiteIconName
  secondary: string
  secondaryHref: string
  image: string
}[] = [
  {
    first: 'Homewares',
    second: 'from India',
    copy: 'Compare furniture, textiles and décor from Indian makers. Request a quote for several pieces at once.',
    action: 'Explore Catalogue',
    href: '/catalogue/',
    icon: 'book',
    secondary: 'Custom Sourcing',
    secondaryHref: '/custom-sourcing/',
    image: '/vps-assets/home.webp',
  },
  {
    first: 'From drawing',
    second: 'to sample',
    copy: 'Send dimensions, materials and a reference photo for a custom piece.',
    action: 'Start a brief',
    href: '/custom-sourcing/',
    icon: 'pen',
    secondary: 'Browse Catalogue',
    secondaryHref: '/catalogue/',
    image: '/vps-assets/4.webp',
  },
  {
    first: 'Before the',
    second: 'cartons close',
    copy: 'Plan inspections, packing and dispatch across your suppliers.',
    action: 'Our services',
    href: '/services/',
    icon: 'layers',
    secondary: 'Browse Catalogue',
    secondaryHref: '/catalogue/',
    image: '/vps-assets/7.webp',
  },
]

const processSteps: [string, string][] = [
  ['Choose the pieces', 'Save products to a shortlist or send a drawing of your own. Add the pieces you want priced to a request for quotation (RFQ).'],
  ['Set quantities and delivery', 'Give a quantity for each item, the destination and any packing instructions. Tell us which details can change if there’s a better fit for your budget.'],
  ['Review the quotation', 'Compare unit prices, minimum quantities and lead times. Accept individual lines or ask for a revision while you review samples.'],
  ['Confirm the order', 'We check specifications, availability, pricing and commercial terms with you before confirming an order. Follow production, inspection and dispatch in your buyer account.'],
]

const sourcingServices: [string, string, string][] = [
  ['Factory selection', 'Capacity and materials', 'A workshop that makes a good sample may struggle with a repeat order. We check the processes, capacity and minimum quantities your range calls for.'],
  ['Product development', 'Drawings and samples', 'Send a sketch, a reference or a technical drawing. We agree on dimensions and finishes with the maker, then coordinate samples and revisions.'],
  ['Quality control', 'Checks against your sample', 'We compare production pieces with the approved sample. Inspection points can include joinery, finish, measurements, labels and carton packing.'],
  ['Export coordination', 'Packing and dispatch', 'If pieces come from several workshops, we line up packing dates, carton markings and documents so you can plan a consolidated shipment.'],
]

const regions: [string, string, number, string][] = [
  ['Moradabad', 'Metalware', 1, 'For hammered brass, include a close-up showing the spacing and depth of the marks.'],
  ['Jodhpur', 'Furniture', 4, 'For a dining chair, give the seat height and the clearance under your table.'],
  ['Panipat', 'Home textiles', 7, 'For a woven throw, specify finished size after washing and whether to include the fringe.'],
  ['Jaipur', 'Stone carving', 13, 'For carved stone, agree on a range of acceptable grain and colour variation.'],
  ['Firozabad', 'Glass', 9, 'For pendant shades, compare glass colour with the light on and off.'],
  ['Saharanpur', 'Woodwork', 11, 'For boards and trays, specify the wood, edge profile and surface treatment.'],
]

const insights: Insight[] = [
  {
    slug: 'brass-finishes',
    title: 'How to specify a brass finish',
    description: '“Antique brass” can mean a dark brown patina to one maker and a light brushed gold to another. Here’s how to agree on a sample.',
    image: '/vps-assets/1.webp',
    sections: [
      ['Separate the texture from the colour', 'Hammering changes the surface. A patina changes the colour. Mark both on your drawing. For a vase, specify whether the rim and base should have the same texture as the body.'],
      ['Compare pieces in the same light', 'Ask for a close-up and a full view beside a neutral grey card. Where colour matters across a collection, review the actual pieces together under the light you expect in store.'],
      ['Keep a matched pair', 'Approve two samples and date both. Keep one with your buying team and leave the other with the maker. Agree on acceptable variation before the next batch.'],
    ],
  },
  {
    slug: 'furniture-measurements',
    title: 'Furniture measurements for a wholesale quote',
    description: 'A chair can fit under a table on paper and still catch on the apron. Give the factory the clearances that matter.',
    image: '/vps-assets/4.webp',
    sections: [
      ['Measure the opening', 'Measure from the floor to the lowest point under the tabletop. Subtract the height of the armrest to find the available clearance. Include the distance between table legs if chairs need to sit side by side.'],
      ['Label every dimension', 'Use one drawing with overall width, depth and height. Add separate arrows for the seat and arms. For an upholstered seat, say whether the measurement includes the cushion.'],
      ['Price the packed piece', 'Ask for an assembled and a flat-pack option where possible. Compare carton size, units per carton and assembly work alongside the unit price.'],
    ],
  },
  {
    slug: 'textile-samples',
    title: 'What to check in a handwoven throw sample',
    description: 'A tape measure, a scale and a second swatch can help settle the details of a textile order before production.',
    image: '/vps-assets/7.webp',
    sections: [
      ['Define the finished size', 'Lay the throw flat without stretching it. Record width and length at several points and measure fringe separately. Include the unit of measure in your RFQ.'],
      ['Compare handle and weight', 'Weigh two throws of the same size and compare how they drape over a chair. A heavier sample may use thicker yarn or a denser weave. Ask the maker to record the construction.'],
      ['Review the wash sample', 'Keep one sample unwashed. Follow the proposed care instructions with the other and compare the edges, colour and finished size. Record the agreed tolerance on the approval sheet.'],
    ],
  },
]

const staticPages: Record<string, StaticPageContent> = {
  '/about/': {
    title: 'About Variant Products Sourcing Inc.',
    intro: 'VPS works with importers, retailers and design teams buying Indian homewares. We coordinate samples and dispatch around the details that matter to each collection.',
    image: '/vps-assets/6.webp',
    sections: [
      ['Who we work with', 'Variant Products Sourcing Inc. works with buyers putting together retail collections, furnishing hospitality projects and sourcing wholesale homewares. A brief can start with a single catalogue reference or drawings for a new range.'],
      ['One brief for a mixed collection', 'A dining room range might bring together chairs from Jodhpur, brassware from Moradabad and cotton throws from Panipat. VPS coordinates the samples, checks the finish on each piece and plans packing across workshops.'],
      ['Where we source', 'We match the work to the material and process. A brass pendant, for example, can involve a metalworker in Moradabad and a glass maker in Firozabad.'],
    ],
  },
  '/services/': {
    title: 'Product sourcing services in India',
    intro: 'Plan factory selection, product development, quality inspections and export packing with one sourcing team in India.',
    image: '/vps-assets/11.webp',
    sections: sourcingServices.map(([title, , copy]): [string, string] => [title, copy]),
  },
  '/process/': {
    title: 'Our sourcing process',
    intro: 'A clear path from the first product brief to a confirmed order and dispatch.',
    image: '/vps-assets/4.webp',
    sections: processSteps,
  },
  '/manufacturing-network/': {
    title: 'Manufacturing in India',
    intro: 'Different regions bring different materials, techniques and production experience to a sourcing brief.',
    image: '/vps-assets/13.webp',
    sections: [],
  },
  '/policies/privacy/': {
    title: 'Privacy policy',
    intro: 'We use the information you submit to respond to sourcing enquiries and support your VPS account.',
    image: '/vps-assets/home.webp',
    sections: [['Your information', 'Contact details and enquiry information are used to respond to your request and support related business workflows. Contact VPS to ask about a privacy matter.']],
  },
  '/policies/terms/': {
    title: 'Terms and conditions',
    intro: 'Use the catalogue to plan a wholesale enquiry. Include accurate contact details and only share material you have permission to use.',
    image: '/vps-assets/home.webp',
    sections: [['Quotations and orders', 'Check the written quotation and order confirmation for the terms specific to your purchase. An enquiry or quotation request is not an order confirmation.']],
  },
}

const pendingProductRequests = new Map<string, Promise<ProductPageData>>()
const pendingProductDetailRequests = new Map<string, Promise<Product>>()
const pendingCmsPageRequests = new Map<string, Promise<PublishedCmsPage>>()
let pendingCategoryRequest: Promise<Category[]> | null = null
let pendingCmsRequest: Promise<{
  pages: CmsPageSummary[]
  header: SiteMenuItem[]
  footer: SiteFooterMenu
}> | null = null

function requestCategories(): Promise<Category[]> {
  if (pendingCategoryRequest) return pendingCategoryRequest

  const request = apiRequest<Category[]>('/catalogue/categories', {}, false).finally(() => {
    if (pendingCategoryRequest === request) pendingCategoryRequest = null
  })
  pendingCategoryRequest = request
  return request
}

function requestCmsContent() {
  if (pendingCmsRequest) return pendingCmsRequest

  const request = Promise.all([
    apiRequest<unknown>('/cms/pages', {}, false),
    apiRequest<unknown>('/cms/menus', {}, false),
  ]).then(([pagesResponse, menusResponse]) => {
    const pages = parseCmsPageSummaries(pagesResponse)
    const menus = parseCmsMenus(menusResponse)
    if (!pages || !menus) throw new Error('Published website content or menus have an invalid format.')
    return { pages, header: menus.header, footer: menus.footer }
  })

  pendingCmsRequest = request
  request.then(
    () => { if (pendingCmsRequest === request) pendingCmsRequest = null },
    () => { if (pendingCmsRequest === request) pendingCmsRequest = null },
  )
  return request
}

function requestProductPage(path: string): Promise<ProductPageData> {
  const pendingRequest = pendingProductRequests.get(path)
  if (pendingRequest) return pendingRequest

  const request = apiRequest<ProductPageData>(path, {}, false).finally(() => {
    pendingProductRequests.delete(path)
  })
  pendingProductRequests.set(path, request)
  return request
}

function requestProductDetail(slug: string): Promise<Product> {
  const pendingRequest = pendingProductDetailRequests.get(slug)
  if (pendingRequest) return pendingRequest

  const request = apiRequest<Product>(
    `/catalogue/products/${encodeURIComponent(slug)}`,
    {},
    false,
  ).finally(() => {
    pendingProductDetailRequests.delete(slug)
  })
  pendingProductDetailRequests.set(slug, request)
  return request
}

function requestCmsPage(slug: string): Promise<PublishedCmsPage> {
  const pendingRequest = pendingCmsPageRequests.get(slug)
  if (pendingRequest) return pendingRequest

  const request = apiRequest<PublishedCmsPage>(`/cms/pages/${encodeURIComponent(slug)}`, {}, false).finally(() => {
    pendingCmsPageRequests.delete(slug)
  })
  pendingCmsPageRequests.set(slug, request)
  return request
}

export default function PublicWebsite({
  route,
  authenticated,
  canSaveProducts,
  onNavigate,
  onOpenWorkspace,
}: PublicWebsiteProps) {
  const url = useMemo(() => new URL(route, window.location.origin), [route])
  const normalizedPath = url.pathname === '/' ? '/' : `${url.pathname.replace(/\/+$/, '')}/`
  const path = normalizedPath === '/blog/' ? '/insights/'
    : normalizedPath.startsWith('/blog/') ? normalizedPath.replace('/blog/', '/insights/')
      : normalizedPath
  const isHome = path === '/'
  const isCatalogue = path === '/catalogue/'
  const productSlug = path.startsWith('/products/') ? decodeURIComponent(path.split('/')[2] ?? '') : ''
  const insightSlug = path.startsWith('/insights/') ? path.split('/')[2] ?? '' : ''
  const categoryFilter = url.searchParams.get('categoryId') ?? ''
  const searchFilter = url.searchParams.get('search') ?? ''
  const [cmsPages, setCmsPages] = useState<CmsPageSummary[]>([])
  const [cmsHeaderMenu, setCmsHeaderMenu] = useState<SiteMenuItem[] | null>(null)
  const [cmsFooterMenu, setCmsFooterMenu] = useState<SiteFooterMenu | null>(null)
  const [cmsError, setCmsError] = useState('')
  const [cmsLoaded, setCmsLoaded] = useState(false)
  const [cmsPageDetail, setCmsPageDetail] = useState<PublishedCmsPage | null>(null)
  const [cmsPageFailure, setCmsPageFailure] = useState<{ slug: string; message: string } | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesBusy, setCategoriesBusy] = useState(true)
  const [categoryError, setCategoryError] = useState('')
  const [productResults, setProductResults] = useState<{
    query: string
    items?: Product[]
    total?: number
    error?: string
  } | null>(null)
  const [productDetail, setProductDetail] = useState<{
    slug: string
    product?: Product
    error?: string
  } | null>(null)
  const [searchDraft, setSearchDraft] = useState({ filter: searchFilter, value: searchFilter })
  const [year] = useState(() => new Date().getFullYear())
  const cmsSlug = cmsPageSlugForPath(path)
  const cmsPageSummary = cmsPages.find((page) => page.slug === cmsSlug)
  const cmsPage = cmsPageDetail?.slug === cmsPageSummary?.slug ? cmsPageDetail : null
  const cmsPageError = cmsPageFailure && cmsPageSummary?.slug === cmsPageFailure.slug ? cmsPageFailure.message : ''
  const cmsHomeSections = cmsPage?.slug === 'home' ? parseCmsHomeSections(cmsPage.content) : undefined
  const insightItems: Insight[] = cmsPages.some((page) => page.page_type === 'blog')
    ? cmsPages.filter((page) => page.page_type === 'blog').map((page) => ({
      slug: page.slug,
      title: page.title,
      description: page.summary ?? '',
      image: '/vps-assets/home.webp',
      sections: [],
    }))
    : insights
  const insight = insightItems.find((item) => item.slug === insightSlug)
  const search = searchDraft.filter === searchFilter ? searchDraft.value : searchFilter
  const productQuery = useMemo(() => {
    if (!isHome && !isCatalogue) return ''
    const params = new URLSearchParams({ page: '1', limit: isHome ? '4' : '24' })
    if (searchFilter) params.set('search', searchFilter)
    if (categoryFilter) params.set('categoryId', categoryFilter)
    return `/catalogue/products?${params}`
  }, [categoryFilter, isCatalogue, isHome, searchFilter])
  const products = productResults?.query === productQuery ? productResults.items ?? [] : []
  const productTotal = productResults?.query === productQuery ? productResults.total ?? 0 : 0
  const productsBusy = Boolean(productQuery && productResults?.query !== productQuery)
  const productsError = productResults?.query === productQuery ? productResults.error ?? '' : ''
  const listedProduct = productResults?.items?.find((item) => item.slug === productSlug) ?? null
  const product = productDetail?.slug === productSlug
    ? productDetail.product ?? listedProduct
    : listedProduct
  const productError = !listedProduct && productDetail?.slug === productSlug
    ? productDetail.error ?? ''
    : ''
  const buyerPath = authenticated ? '/workspace' : '/login/'
  const quotePath = authenticated ? '/rfq/' : `/login/?next=${encodeURIComponent('/rfq/')}`
  const cmsHeroSection = cmsHomeSections?.find((section) => section.key === 'hero' && section.visible !== false)
  const cmsHeroTitle = cmsHeroSection?.title?.trim()
  const cmsHeroWords = cmsHeroTitle?.split(/\s+/) ?? []
  const cmsHeroSplit = Math.ceil(cmsHeroWords.length / 2)
  const homeHeroSlides = cmsHeroTitle
    ? [{
      ...heroSlides[0],
      first: cmsHeroWords.slice(0, cmsHeroSplit).join(' '),
      second: cmsHeroWords.slice(cmsHeroSplit).join(' '),
      copy: cmsPage?.summary || heroSlides[0].copy,
    }, ...heroSlides.slice(1)]
    : heroSlides

  async function saveProduct(productId: string) {
    if (!authenticated) {
      onNavigate(`/login/?next=${encodeURIComponent('/shortlist/')}&saveProductId=${encodeURIComponent(productId)}`)
      return
    }
    if (!canSaveProducts) throw new Error('Only buyer accounts can save products to a shortlist.')
    await apiRequest(`/buyers/me/saved-products/${encodeURIComponent(productId)}`, { method: 'POST' })
    onNavigate('/shortlist/?saved=1')
  }

  useEffect(() => {
    let active = true
    requestCmsContent()
      .then(({ pages, header, footer }) => {
        if (!active) return
        setCmsPages(pages)
        setCmsHeaderMenu(header)
        setCmsFooterMenu(footer)
        setCmsLoaded(true)
      })
      .catch((cause: unknown) => {
        if (active) {
          setCmsError(cause instanceof Error ? cause.message : 'Managed website content could not be loaded.')
          setCmsLoaded(true)
        }
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const slug = cmsPageSummary?.slug
    if (!slug) return

    let active = true
    requestCmsPage(slug)
      .then((page) => {
        if (active) {
          setCmsPageDetail(page)
          setCmsPageFailure((current) => current?.slug === slug ? null : current)
        }
      })
      .catch((cause: unknown) => {
        if (!active) return
        setCmsPageFailure({
          slug,
          message: cause instanceof Error ? cause.message : 'This published page could not be loaded.',
        })
      })
    return () => { active = false }
  }, [cmsPageSummary?.slug])
  useEffect(() => {
    let active = true
    requestCategories()
      .then((items) => {
        if (!active) return
        setCategories(items)
        setCategoriesBusy(false)
      })
      .catch((cause: unknown) => {
        if (!active) return
        setCategoryError(cause instanceof Error ? cause.message : 'Categories could not be loaded.')
        setCategoriesBusy(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!productQuery) return
    let active = true
    requestProductPage(productQuery)
      .then((result) => {
        if (!active) return
        setProductResults({ query: productQuery, items: result.items, total: result.total })
      })
      .catch((cause: unknown) => {
        if (active) setProductResults({
          query: productQuery,
          error: cause instanceof Error ? cause.message : 'The catalogue could not be loaded.',
        })
      })
    return () => { active = false }
  }, [productQuery])

  useEffect(() => {
    if (!productSlug || listedProduct) return
    let active = true
    requestProductDetail(productSlug)
      .then((result) => { if (active) setProductDetail({ slug: productSlug, product: result }) })
      .catch((cause: unknown) => {
        if (active) setProductDetail({
          slug: productSlug,
          error: cause instanceof Error ? cause.message : 'This product could not be loaded.',
        })
      })
    return () => { active = false }
  }, [listedProduct, productSlug])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    navigateToSearch()
  }

  function navigateToSearch() {
    onNavigate(`/catalogue/${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`)
  }

  const staticPage = staticPages[path]
  const currentCategory = categories.find((item) => item.id === categoryFilter)
  const selectedCategoryName = currentCategory?.name
  const cmsPageLoading = Boolean(cmsPageSummary && !cmsPage && !cmsPageError)
  const cmsRouteLoading = Boolean(cmsSlug && !cmsPageSummary && !cmsLoaded && !staticPage)
  useEffect(() => {
    const title = cmsPage?.seo_title
      || cmsPage?.title
      || cmsPageSummary?.seo_title
      || cmsPageSummary?.title
      || insight?.title
      || (productSlug ? product?.name : undefined)
      || staticPage?.title
      || (path === '/categories/' ? 'Wholesale homeware categories'
        : path === '/insights/' ? 'Sourcing guides for wholesale buyers'
          : path === '/contact/' ? 'Contact the VPS sourcing team'
            : path === '/catalogue/' ? 'Wholesale product catalogue'
              : path === '/' ? 'Wholesale sourcing from India'
                : 'Variant Products Sourcing Inc.')
    document.title = /\|\s*VPS$/i.test(title) ? title : `${title} | VPS`
  }, [cmsPage, cmsPageSummary, insight, path, product?.name, productSlug, staticPage])

  return (
    <div className="public-site">
      <SiteHeader
        path={path}
        authenticated={authenticated}
        canSaveProducts={canSaveProducts}
        headerMenu={cmsHeaderMenu}
        search={search}
        onNavigate={onNavigate}
        onOpenWorkspace={onOpenWorkspace}
        onSearchChange={(value) => setSearchDraft({ filter: searchFilter, value })}
        onSearchSubmit={navigateToSearch}
      />

      <main className="site-wrap site-main">
        {(cmsError || cmsPageError) && (
          <p className="site-inline-error" role="alert">
            {cmsError || `Published page content could not be loaded: ${cmsPageError}`}
          </p>
        )}
        {isHome ? (
          <HomePage
            categories={categories}
            categoryError={categoryError}
            products={products}
            productsBusy={productsBusy}
            productsError={productsError}
            buyerPath={buyerPath}
            onSaveProduct={saveProduct}
            heroSlides={homeHeroSlides}
            homeSections={cmsHomeSections}
            processSteps={processSteps}
            onNavigate={onNavigate}
          />
        ) : isCatalogue ? (
          <CataloguePage
            title={selectedCategoryName || 'Product catalogue'}
            search={search}
            hasActiveFilters={Boolean(searchFilter || categoryFilter)}
            categories={categories}
            categoryFilter={categoryFilter}
            total={productTotal}
            products={products}
            loading={productsBusy}
            error={productsError}
            buyerPath={buyerPath}
            onSaveProduct={saveProduct}
            onSearchChange={(value) => setSearchDraft({ filter: searchFilter, value })}
            onSearchSubmit={submitSearch}
            onNavigate={onNavigate}
          />
        ) : path === '/categories/' ? (
          <CategoryDirectoryPage
            categories={categories}
            loading={categoriesBusy}
            error={categoryError}
            onNavigate={onNavigate}
          />
        ) : path === '/insights/' ? (
            <InsightsIndexPage insights={insightItems} onNavigate={onNavigate} />
          ) : cmsPage ? (
            <CmsPage page={cmsPage} />
          ) : cmsPageLoading ? (
            <div className="site-loading">Loading page…</div>
          ) : cmsRouteLoading ? (
            <div className="site-loading">Loading page…</div>
        ) : insight ? (
          <InsightArticlePage
            content={{ title: insight.title, intro: insight.description, image: insight.image, sections: insight.sections }}
            onNavigate={onNavigate}
          />
        ) : productSlug ? (
          productError ? <div className="site-empty-catalogue" role="alert"><h1>Product unavailable</h1><p>{productError}</p><SiteLink to="/catalogue/" onNavigate={onNavigate} className="site-text-link">Return to catalogue</SiteLink></div>
            : !product ? <div className="site-loading">Loading product…</div>
              : <ProductDetail product={product} onNavigate={onNavigate} quotePath={quotePath} />
        ) : path === '/contact/' ? (
          <><div className="site-page-title"><span className="site-eyebrow">TALK TO VPS</span><h1>Contact Us</h1><p>Tell us what you’re buying, the quantity and where it needs to go.</p></div><ContactSection /></>
        ) : path === '/rfq/' || path === '/custom-sourcing/' ? (
          <div className="site-empty-catalogue"><span className="site-eyebrow">BUYER WORKSPACE</span><h1>{path === '/rfq/' ? 'Request a quote' : 'Custom sourcing'}</h1><p>Sign in or create a buyer account to submit and track sourcing requests.</p><button className="site-primary" onClick={() => onNavigate(`/login/?next=${encodeURIComponent(path)}`)}>Continue to buyer account <SiteIcon name="account" /></button></div>
        ) : staticPage ? (
          <EditorialPage
            content={staticPage}
            regions={path === '/manufacturing-network/' ? regions : undefined}
            processSteps={processSteps}
            onNavigate={onNavigate}
          />
        ) : (
          <div className="site-empty-catalogue"><h1>Page not found</h1><p>That page isn’t available.</p><SiteLink to="/" onNavigate={onNavigate} className="site-text-link">Return home <SiteIcon name="home" size={17} /></SiteLink></div>
        )}
      </main>

      <SiteFooter
        categories={categories}
        authenticated={authenticated}
        canSaveProducts={canSaveProducts}
        year={year}
        footerMenu={cmsFooterMenu}
        onNavigate={onNavigate}
        onOpenWorkspace={onOpenWorkspace}
      />
    </div>
  )
}
