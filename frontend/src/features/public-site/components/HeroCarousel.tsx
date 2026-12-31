import { useEffect, useState } from 'react'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import type { HeroSlide } from '../types'
import { SiteLink } from './SiteLink'

export default function HeroCarousel({
  slides,
  onNavigate,
}: {
  slides: HeroSlide[]
  onNavigate: (path: string) => void
}) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const rotating = !paused && !hovered

  useEffect(() => {
    if (!rotating || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setTimeout(() => setActiveSlide((current) => (current + 1) % slides.length), 5000)
    return () => window.clearTimeout(timer)
  }, [activeSlide, rotating, slides.length])

  return (
    <section
      className="site-hero"
      aria-label="Sourcing highlights"
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {slides.map((item, index) => (
        <div
          key={item.href}
          className={`site-hero-image site-hero-image-${index}${activeSlide === index ? ' is-current' : ''}`}
          aria-hidden="true"
        >
          <img src={item.image} alt="" />
        </div>
      ))}
      <div className="site-hero-panels" aria-live={rotating ? 'off' : 'polite'}>
        {slides.map((item, index) => {
          const Heading = index === 0 ? 'h1' : 'h2'
          return (
            <div
              key={item.href}
              className="site-hero-copy"
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides.length}`}
              aria-hidden={activeSlide !== index}
              inert={activeSlide !== index}
            >
              <span className="site-eyebrow">{index === 0 ? 'WHOLESALE SOURCING' : 'VPS SOURCING SERVICES'}</span>
              <Heading className="site-hero-title">{item.first}<br /><em>{item.second}</em></Heading>
              <p>{item.copy}</p>
              <div className="site-hero-actions">
                <SiteLink to={item.href} onNavigate={onNavigate} className="site-primary">
                  {item.action}<SiteIcon name={item.icon} />
                </SiteLink>
                <SiteLink to={item.secondaryHref} onNavigate={onNavigate} className="site-secondary">
                  {item.secondary}
                </SiteLink>
              </div>
            </div>
          )
        })}
      </div>
      <div className="site-hero-dots">
        <button
          type="button"
          className="site-hero-rotation"
          aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
          onClick={() => setPaused((value) => !value)}
        >
          <SiteIcon name={paused ? 'play' : 'pause'} size={15} />
        </button>
        {slides.map((item, index) => (
          <button
            type="button"
            key={item.href}
            aria-label={`Show slide ${index + 1}`}
            aria-pressed={activeSlide === index}
            onClick={() => {
              setActiveSlide(index)
              setPaused(true)
            }}
          />
        ))}
      </div>
    </section>
  )
}
