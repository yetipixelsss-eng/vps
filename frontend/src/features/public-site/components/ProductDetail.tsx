import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Product } from '../types'
import { optimizeProductImageUrl } from '../utils/productImage'

const fallbackProductImage = '/vps-assets/1.webp'

export default function ProductDetail({
  product,
  onNavigate,
  quotePath,
}: {
  product: Product
  onNavigate: (path: string) => void
  quotePath: string
}) {
  const image = product.images?.find((item) => item.is_primary)?.image_url
    ?? product.images?.[0]?.image_url
    ?? fallbackProductImage
  const dimensions = [product.length, product.width, product.height].filter((value) => value != null).join(' × ')

  return (
    <div className="site-product-detail">
      <div><img src={optimizeProductImageUrl(image, 1200)} alt={product.name} width={1200} height={1200} loading="eager" fetchPriority="high" decoding="async" /></div>
      <div>
        <span className="site-eyebrow">{product.vps_sku}</span>
        <h1>{product.name}</h1>
        <p>{product.short_description}</p>
        <dl>{[
          ['Category', product.category_name],
          ['Material', product.material],
          ['Finish', product.finish],
          ['Colour', product.colour],
          ['Size', dimensions ? `${dimensions} ${product.dimension_unit || ''}`.trim() : null],
          ['Weight', product.weight != null ? `${product.weight} kg` : null],
          ['Minimum order quantity', product.moq],
        ].filter(([, value]) => value != null && value !== '').map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}</dl>
        <button className="site-primary" onClick={() => onNavigate(quotePath)}>
          Request a quote <SiteIcon name="quote" size={18} />
        </button>
        <p className="site-disclaimer">Images are illustrative. Confirm availability and specifications before ordering.</p>
      </div>
    </div>
  )
}
