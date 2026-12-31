import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { Category } from '../types'
import PageIntro from '../components/PageIntro'
import { SiteLink } from '../components/SiteLink'
import { categoryLabel, categoryPhoto } from '../utils/categoryPresentation'

export default function CategoryDirectoryPage({
  categories,
  loading,
  error,
  onNavigate,
}: {
  categories: Category[]
  loading: boolean
  error: string
  onNavigate: (path: string) => void
}) {
  return (
    <>
      <PageIntro
        title="Browse product categories"
        description="Explore product categories sourced through the VPS manufacturing network."
        image="/vps-assets/15.webp"
      />
      {loading ? <div className="site-loading">Loading categories…</div>
        : error ? <div className="site-inline-error" role="alert">{error}</div>
          : categories.length ? <div className="site-category-directory">
            {categories.map((category, index) => (
              <SiteLink key={category.id} to={`/catalogue/?categoryId=${encodeURIComponent(category.id)}`} onNavigate={onNavigate}>
                <img src={categoryPhoto(index)} alt="" loading="lazy" />
                <span>{categoryLabel(category.name)}</span>
                <SiteIcon name="arrowRight" size={18} />
              </SiteLink>
            ))}
          </div>
            : <div className="site-empty-catalogue">No product categories are available yet.</div>}
    </>
  )
}
