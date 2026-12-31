import { useRef } from 'react'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Category, CmsHomeSection, HeroSlide, Product } from '../types'
import ContactSection from '../components/ContactSection'
import HeroCarousel from '../components/HeroCarousel'
import ProductCard from '../components/ProductCard'
import { SiteLink } from '../components/SiteLink'
import { categoryIcon, categoryLabel, categoryPhoto } from '../utils/categoryPresentation'

type ProcessStep = [string, string]

export default function HomePage({
  categories,
  categoryError,
  products,
  productsBusy,
  productsError,
  buyerPath,
  onSaveProduct,
  heroSlides,
  homeSections,
  processSteps,
  onNavigate,
}: {
  categories: Category[]
  categoryError: string
  products: Product[]
  productsBusy: boolean
  productsError: string
  buyerPath: string
  onSaveProduct: (productId: string) => Promise<void>
  heroSlides: HeroSlide[]
  homeSections?: CmsHomeSection[]
  processSteps: ProcessStep[]
  onNavigate: (path: string) => void
}) {
  const categoryTrack = useRef<HTMLDivElement>(null)
  const cmsSections = new Map((homeSections ?? []).map((section) => [section.key, section]))
  const sectionVisible = (key: string) => cmsSections.get(key)?.visible !== false
  const sectionTitle = (key: string, fallback: string) => cmsSections.get(key)?.title?.trim() || fallback

  return (
    <>
      {sectionVisible('category_showcase') && (
        <div className="site-mobile-categories">
          {categories.slice(0, 6).map((category, index) => (
            <SiteLink key={category.id} to={`/catalogue/?categoryId=${encodeURIComponent(category.id)}`} onNavigate={onNavigate}>
              <img src={categoryPhoto(index)} alt="" />{categoryLabel(category.name)}
            </SiteLink>
          ))}
          {!categories.length && !categoryError && <span className="site-loading">Loading categories…</span>}
        </div>
      )}
      {sectionVisible('hero') && (
        <div className="site-showcase">
          <aside className="site-category-rail">
            {categories.map((category) => (
              <SiteLink key={category.id} to={`/catalogue/?categoryId=${encodeURIComponent(category.id)}`} onNavigate={onNavigate}>
                <SiteIcon name={categoryIcon(category.name)} />{categoryLabel(category.name)}<SiteIcon name="arrowRight" size={16} />
              </SiteLink>
            ))}
            {!categories.length && !categoryError && <span className="site-loading">Loading categories…</span>}
            {categoryError && <p className="site-inline-error">{categoryError}</p>}
          </aside>
          <HeroCarousel slides={heroSlides} onNavigate={onNavigate} />
        </div>
      )}

      <section className="site-promotion" aria-label="Promotion">
        <SiteLink to="/contact/" onNavigate={onNavigate} aria-label="Contact VPS about wholesale sourcing">
          <picture>
            <source media="(max-width: 740px)" srcSet="/vps-assets/new-year-mobile.png" />
            <img src="/vps-assets/new-year.png" alt="New Year Offer 2027 · 10% off your first wholesale order. Sample promotion." />
          </picture>
        </SiteLink>
      </section>

      {sectionVisible('category_showcase') && (
        <section className="site-section site-collections">
          <div className="site-section-heading">
            <h2>{sectionTitle('category_showcase', 'Explore by category')}</h2>
            <div className="site-category-controls">
              <SiteLink to="/categories/" onNavigate={onNavigate} className="site-text-link">View all <SiteIcon name="grid" size={18} /></SiteLink>
              <button type="button" aria-label="Previous categories" onClick={() => categoryTrack.current?.scrollBy({ left: -categoryTrack.current.clientWidth, behavior: 'smooth' })}>
                <SiteIcon name="arrowLeft" />
              </button>
              <button type="button" aria-label="Next categories" onClick={() => categoryTrack.current?.scrollBy({ left: categoryTrack.current.clientWidth, behavior: 'smooth' })}>
                <SiteIcon name="arrowRight" />
              </button>
            </div>
          </div>
          <div className="site-category-cards" ref={categoryTrack}>
            {categories.map((category, index) => (
              <SiteLink key={category.id} to={`/catalogue/?categoryId=${encodeURIComponent(category.id)}`} onNavigate={onNavigate} className="site-category-card">
                <img src={categoryPhoto(index)} alt="" loading="lazy" />
                <span>{categoryLabel(category.name)}</span>
              </SiteLink>
            ))}
            {!categories.length && !categoryError && <span className="site-loading">Loading categories…</span>}
            {categoryError && <p className="site-inline-error">{categoryError}</p>}
          </div>
        </section>
      )}

      {sectionVisible('company_intro') && (
        <section className="site-about-block">
          <img src="/vps-assets/6.webp" alt="Mango wood furniture in a finished interior" loading="lazy" />
          <div>
            <span className="site-eyebrow">VARIANT PRODUCTS SOURCING INC.</span>
            <h2>{sectionTitle('company_intro', 'One brief for a mixed collection')}</h2>
            <p>A dining room range might bring together chairs from Jodhpur, brassware from Moradabad and cotton throws from Panipat.</p>
            <p>VPS coordinates the samples, checks the finish on each piece and plans packing across workshops. You can review each item on the same quotation.</p>
            <SiteLink to="/about/" onNavigate={onNavigate} className="site-text-link">About VPS <SiteIcon name="building" size={17} /></SiteLink>
          </div>
        </section>
      )}

      {sectionVisible('how_vps_works') && (
        <section className="site-section">
          <div className="site-section-heading">
            <div><span className="site-eyebrow">FROM BRIEF TO DISPATCH</span><h2>{sectionTitle('how_vps_works', 'How VPS works')}</h2></div>
            <SiteLink to="/process/" onNavigate={onNavigate} className="site-text-link">Our process <SiteIcon name="arrowRight" size={16} /></SiteLink>
          </div>
          <ProcessSteps steps={processSteps} />
        </section>
      )}

      {sectionVisible('manufacturing_network') && (
        <section className="site-network-banner">
          <SiteIcon name="map" size={24} />
          <strong>{sectionTitle('manufacturing_network', 'Manufacturing in India')}</strong>
          <p>Match the material and process to the right region.</p>
          <SiteLink to="/manufacturing-network/" onNavigate={onNavigate}>Explore six regions <SiteIcon name="map" size={18} /></SiteLink>
        </section>
      )}

      {sectionVisible('featured_catalogue') && (
        <section className="site-section">
          <div className="site-section-heading">
            <div><span className="site-eyebrow">CATALOGUE</span><h2>{sectionTitle('featured_catalogue', 'Featured products')}</h2></div>
            <SiteLink to="/catalogue/" onNavigate={onNavigate} className="site-text-link">Full catalogue <SiteIcon name="book" size={17} /></SiteLink>
          </div>
          {productsBusy ? <div className="site-loading">Loading catalogue…</div>
            : productsError ? <div className="site-inline-error" role="alert">{productsError}</div>
              : products.length ? <div className="site-product-grid">{products.map((item, index) => (
                <ProductCard key={item.id} product={item} index={index} onNavigate={onNavigate} buyerPath={buyerPath} onSaveProduct={onSaveProduct} />
              ))}</div>
                : <div className="site-empty-catalogue"><p>The catalogue is being prepared. Contact VPS to discuss a product or sourcing brief.</p><SiteLink to="/contact/" onNavigate={onNavigate} className="site-text-link">Contact the sourcing team <SiteIcon name="arrowRight" size={16} /></SiteLink></div>}
        </section>
      )}

      {sectionVisible('custom_sourcing_cta') && (
        <section className="site-custom-banner">
          <div><span className="site-eyebrow">A PRODUCT IN MIND?</span><h2>{sectionTitle('custom_sourcing_cta', 'Working from a drawing?')}</h2><p>Send the dimensions, finish and quantity for a custom piece.</p></div>
          <SiteLink to="/custom-sourcing/" onNavigate={onNavigate} className="site-primary">Start a custom brief <SiteIcon name="pen" /></SiteLink>
        </section>
      )}
      {sectionVisible('buyer_consultation') && <ContactSection />}
    </>
  )
}

function ProcessSteps({ steps }: { steps: ProcessStep[] }) {
  return (
    <div className="site-process-grid">
      {steps.map(([title, text], index) => (
        <article key={title}>
          <small>0{index + 1}</small>
          <h3>{title}</h3>
          <p>{text}</p>
        </article>
      ))}
    </div>
  )
}
