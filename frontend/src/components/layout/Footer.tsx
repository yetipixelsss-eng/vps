
import Link from "next/link";

const companyLinks = [
  { label: "About Us", href: "/about" },
  { label: "Our Services", href: "/services" },
  { label: "Products", href: "/products" },
  { label: "Sourcing Process", href: "/sourcing-process" },
];

const supportLinks = [
  { label: "Contact Us", href: "/contact" },
  { label: "Buyer Login", href: "/buyer-login" },
  { label: "Request a Quote", href: "/contact" },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__main">
          <div className="site-footer__brand">
            <Link href="/" className="site-footer__logo" aria-label="VPS Home">
              VPS<span>.</span>
            </Link>

            <p className="site-footer__description">
              Connecting businesses with reliable sourcing solutions
              through quality, trust and long-term partnerships.
            </p>
          </div>

          <div className="site-footer__column">
            <h2 className="site-footer__heading">Explore</h2>

            <nav aria-label="Company navigation">
              {companyLinks.map((link) => (
                <Link key={link.href} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="site-footer__column">
            <h2 className="site-footer__heading">Information</h2>

            <nav aria-label="Customer navigation">
              {supportLinks.map((link) => (
                <Link key={link.label} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <div className="site-footer__bottom">
          <p>
            © 2026 VPS. All rights reserved.
          </p>

          <Link href="/contact" className="site-footer__contact-link">
            Get in touch
          </Link>
        </div>
      </div>
    </footer>
  );
}
