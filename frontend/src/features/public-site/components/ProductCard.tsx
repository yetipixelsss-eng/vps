import { useState } from 'react'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Product } from '../types'
import { optimizeProductImageUrl } from '../utils/productImage'
import { SiteLink } from './SiteLink'

const fallbackProductImages = Array.from({ length: 18 }, (_, index) => index + 1)

function productImage(product: Product, fallbackIndex: number) {
  const image = product.images?.find((item) => item.is_primary) ?? product.images?.[0]
  return image?.image_url || `/vps-assets/${fallbackProductImages[fallbackIndex % fallbackProductImages.length]}.webp`
}

export default function ProductCard({
  product,
  index,
  onNavigate,
  buyerPath,
  onSaveProduct,
  prioritizeImage = false,
}: {
  product: Product
  index: number
  onNavigate: (path: string) => void
  buyerPath: string
  onSaveProduct: (productId: string) => Promise<void>
  prioritizeImage?: boolean
}) {
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const image = productImage(product, index)

  async function saveProduct() {
    setSaving(true)
    setSaveError('')
    try {
      await onSaveProduct(product.id)
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'This product could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="site-product-card">
      <button
        className="site-product-shortlist"
        type="button"
        aria-label={`Save ${product.name} to shortlist`}
        aria-busy={saving}
        disabled={saving}
        onClick={() => void saveProduct()}
      >
        <SiteIcon name="favourite" />
      </button>
      <SiteLink to={`/products/${encodeURIComponent(product.slug)}/`} onNavigate={onNavigate} className="site-product-link">
        <div className="site-product-image">
          <img
            src={optimizeProductImageUrl(image, 640)}
            srcSet={`${optimizeProductImageUrl(image, 360)} 360w, ${optimizeProductImageUrl(image, 640)} 640w`}
            sizes="(max-width: 720px) 50vw, 25vw"
            alt={product.name}
            width={640}
            height={640}
            loading={prioritizeImage ? 'eager' : 'lazy'}
            fetchPriority={prioritizeImage ? 'high' : 'auto'}
            decoding="async"
          />
        </div>
        <small>{product.vps_sku}</small>
        <strong>{product.name}</strong>
      </SiteLink>
      <div className="site-product-meta">
        <span>{product.material || product.category_name}</span>
        {product.moq != null && <span>MOQ {product.moq}</span>}
      </div>
      {saveError && <p className="site-inline-error" role="alert">{saveError}</p>}
      <SiteLink to={buyerPath} onNavigate={onNavigate} className="site-product-action">
        Open buyer workspace <SiteIcon name="arrowRight" size={16} />
      </SiteLink>
    </article>
  )
}
