import type { SiteIconName } from '../../shared/components/icons/SiteIcon'

const icons: Record<string, SiteIconName> = {
  overview: 'grid',
  buyers: 'account',
  suppliers: 'building',
  rfqs: 'task',
  'buyer-rfqs': 'task',
  'custom-sourcing': 'pen',
  'buyer-custom-sourcing': 'pen',
  quotations: 'quote',
  'buyer-quotations': 'quote',
  orders: 'layers',
  'buyer-orders': 'layers',
  products: 'shapes',
  'buyer-catalogue': 'book',
  'buyer-saved': 'favourite',
  categories: 'grid',
  development: 'layers',
  inspections: 'compare',
  shipments: 'map',
  users: 'account',
  roles: 'compare',
  'audit-logs': 'book',
  contacts: 'mail',
  'cms-pages': 'attachment',
  'cms-menus': 'menu',
  redirects: 'arrowRight',
  'ip-complaints': 'compare',
  'system-settings': 'grid',
  security: 'account',
  'buyer-profile': 'building',
  'supplier-profile': 'building',
  'supplier-products': 'shapes',
}

export function workspaceIconFor(id: string): SiteIconName {
  return icons[id] ?? 'grid'
}
