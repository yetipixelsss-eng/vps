import type { FormEvent } from 'react'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Category, Product } from '../types'
import PageIntro from '../components/PageIntro'
import ProductCard from '../components/ProductCard'
import { SiteLink } from '../components/SiteLink'

export default function CataloguePage({
  title,
  search,
  hasActiveFilters,
  categories,
  categoryFilter,
  total,
  products,
  loading,
  error,
  buyerPath,
  onSaveProduct,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
}: {
  title: string
  search: string
  hasActiveFilters: boolean
  categories: Category[]
  categoryFilter: string
  total: number
  products: Product[]
  loading: boolean
  error: string
  buyerPath: string
  onSaveProduct: (productId: string) => Promise<void>
  onSearchChange: (value: string) => void
  onSearchSubmit: (event: FormEvent<HTMLFormElement>) => void
  onNavigate: (path: string) => void
}) {
  return (
    <>
      <PageIntro
        title={title}
        description="Browse product references by material, category and minimum order quantity. Confirm availability and specifications with VPS before ordering."
        image="/vps-assets/home.webp"
      />
      <form className="site-catalogue-filters" onSubmit={onSearchSubmit}>
        <input
          aria-label="Search catalogue"
          placeholder="Search products, materials or SKU"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(event) => onNavigate(`/catalogue/${event.target.value ? `?categoryId=${encodeURIComponent(event.target.value)}` : ''}`)}
        >
          <option value="">All categories</option>
          {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button className="site-primary" type="submit">Search <SiteIcon name="search" size={18} /></button>
      </form>
      <div className="site-results-label">{total} {total === 1 ? 'product' : 'products'}</div>
      {loading ? <div className="site-loading">Loading catalogue…</div>
        : error ? <div className="site-inline-error" role="alert">{error}</div>
          : products.length ? <div className="site-product-grid">{products.map((item, index) => (
            <ProductCard key={item.id} product={item} index={index} onNavigate={onNavigate} buyerPath={buyerPath} onSaveProduct={onSaveProduct} prioritizeImage={index === 0} />
          ))}</div>
            : <div className="site-empty-catalogue">
              <p>{hasActiveFilters ? 'No catalogue products match your selection.' : 'There are no published products yet.'}</p>
              <SiteLink to="/contact/" onNavigate={onNavigate} className="site-text-link">
                Ask about a sourcing requirement <SiteIcon name="arrowRight" size={16} />
              </SiteLink>
            </div>}
      <p className="site-disclaimer">Images are illustrative. Confirm availability and specifications before ordering.</p>
    </>
  )
}
