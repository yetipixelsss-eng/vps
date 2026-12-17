
import Link from "next/link";
import MobileNavigation from "./MobileNavigation";

const navigation = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Products", href: "/products" },
  { label: "Sourcing Process", href: "/sourcing-process" },
  { label: "Contact", href: "/contact" },
];

export default function Header() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">

        <Link href="/" className="site-logo" aria-label="VPS Home">
          VPS<span>.</span>
        </Link>

        <nav
          className="desktop-navigation"
          aria-label="Main navigation"
        >
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="desktop-navigation__link"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="site-header__actions">
          <Link
            href="/buyer-login"
            className="buyer-login"
          >
            Buyer Login
          </Link>

          <Link
            href="/contact"
            className="button button--primary header-quote-button"
          >
            Request a Quote
          </Link>
        </div>
        <MobileNavigation />

      </div>
    </header>
  );
}
