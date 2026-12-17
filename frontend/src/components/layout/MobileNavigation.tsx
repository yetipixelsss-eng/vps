
"use client";

import { useState } from "react";
import Link from "next/link";

const navigation = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Services", href: "/services" },
  { label: "Products", href: "/products" },
  { label: "Sourcing Process", href: "/sourcing-process" },
  { label: "Contact", href: "/contact" },
];

export default function MobileNavigation() {
  const [isOpen, setIsOpen] = useState(false);

  function closeMenu() {
    setIsOpen(false);
  }

  return (
    <div className="mobile-navigation">
      <button
        type="button"
        className="mobile-navigation__toggle"
        aria-label={isOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={isOpen}
        aria-controls="mobile-navigation-menu"
        onClick={() => setIsOpen((previous) => !previous)}
      >
        <span />
        <span />
        <span />
      </button>

      {isOpen && (
        <nav
          id="mobile-navigation-menu"
          className="mobile-navigation__menu"
          aria-label="Mobile navigation"
        >
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMenu}
            >
              {item.label}
            </Link>
          ))}

          <Link href="/buyer-login" onClick={closeMenu}>
            Buyer Login
          </Link>

          <Link
            href="/contact"
            className="button button--primary"
            onClick={closeMenu}
          >
            Request a Quote
          </Link>
        </nav>
      )}
    </div>
  );
}
