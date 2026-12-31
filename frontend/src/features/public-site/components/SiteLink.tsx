import type { AnchorHTMLAttributes, ReactNode } from 'react'

type SiteLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'> & {
  to: string
  onNavigate: (path: string) => void
  children: ReactNode
}

export function SiteLink({ to, onNavigate, children, ...props }: SiteLinkProps) {
  return (
    <a
      href={to}
      onClick={(event) => {
        if (
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey
        ) {
          event.preventDefault()
          onNavigate(to)
        }
      }}
      {...props}
    >
      {children}
    </a>
  )
}
