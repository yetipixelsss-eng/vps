import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Attachment01Icon,
  BookOpen01Icon,
  Building03Icon,
  Chair01Icon,
  FavouriteIcon,
  FileEditIcon,
  FlowerIcon,
  GiftIcon,
  Globe02Icon,
  GridViewIcon,
  Home03Icon,
  JusticeScale01Icon,
  KitchenUtensilsIcon,
  Lamp01Icon,
  Layers01Icon,
  Mail01Icon,
  MapsIcon,
  Menu01Icon,
  PauseIcon,
  PenTool01Icon,
  PlayIcon,
  Search01Icon,
  SentIcon,
  ShapesIcon,
  Task01Icon,
  UserCircleIcon,
  RefreshIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { IconSvgElement } from '@hugeicons/react'

const icons = {
  add: Add01Icon,
  arrowLeft: ArrowLeft01Icon,
  arrowRight: ArrowRight01Icon,
  attachment: Attachment01Icon,
  book: BookOpen01Icon,
  building: Building03Icon,
  chair: Chair01Icon,
  favourite: FavouriteIcon,
  quote: FileEditIcon,
  flower: FlowerIcon,
  gift: GiftIcon,
  globe: Globe02Icon,
  grid: GridViewIcon,
  home: Home03Icon,
  compare: JusticeScale01Icon,
  utensils: KitchenUtensilsIcon,
  lamp: Lamp01Icon,
  layers: Layers01Icon,
  mail: Mail01Icon,
  map: MapsIcon,
  menu: Menu01Icon,
  pause: PauseIcon,
  pen: PenTool01Icon,
  play: PlayIcon,
  refresh: RefreshIcon,
  search: Search01Icon,
  send: SentIcon,
  shapes: ShapesIcon,
  task: Task01Icon,
  account: UserCircleIcon,
} satisfies Record<string, IconSvgElement>

export type SiteIconName = keyof typeof icons

export function SiteIcon({
  name,
  size = 18,
}: {
  name: SiteIconName
  size?: number
}) {
  return (
    <HugeiconsIcon
      icon={icons[name]}
      size={size}
      strokeWidth={1.7}
      aria-hidden="true"
      focusable="false"
    />
  )
}
