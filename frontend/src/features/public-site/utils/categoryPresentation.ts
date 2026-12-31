import type { SiteIconName } from '../../../shared/components/icons/SiteIcon'

const categoryImageNumbers = [1, 4, 7, 9, 11, 13, 15, 17]

export function categoryLabel(name: string) {
  return name === 'Home Textiles & Furnishings' ? 'Home Textiles' : name
}

export function categoryPhoto(index: number) {
  return `/vps-assets/${categoryImageNumbers[index % categoryImageNumbers.length]}.webp`
}

export function categoryIcon(name: string): SiteIconName {
  const normalized = name.toLowerCase()
  if (normalized.includes('textile')) return 'layers'
  if (normalized.includes('furniture')) return 'chair'
  if (normalized.includes('lighting')) return 'lamp'
  if (normalized.includes('kitchen') || normalized.includes('tabletop')) return 'utensils'
  if (normalized.includes('gift')) return 'gift'
  if (normalized.includes('decorative')) return 'shapes'
  if (normalized.includes('decor')) return 'flower'
  return 'grid'
}
