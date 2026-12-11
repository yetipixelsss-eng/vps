import Link from 'next/link';

const CATEGORY_LINKS = [
  { name: 'Home Décor', slug: 'home-decor' },
  { name: 'Furniture', slug: 'furniture' },
  { name: 'Home Textiles & Furnishings', slug: 'home-textiles-furnishings' },
  { name: 'Lighting', slug: 'lighting' },
  { name: 'Kitchen & Tabletop', slug: 'kitchen-tabletop' },
  { name: 'Decorative Objects', slug: 'decorative-objects' },
  { name: 'Gifts & Accessories', slug: 'gifts-accessories' },
];

const LEGAL_LINKS = [
  { label: 'Terms & Conditions', slug: 'terms-and-conditions' },
  { label: 'Privacy Policy', slug: 'privacy-policy' },
  { label: 'Cookie Policy', slug: 'cookie-policy' },
  { label: 'Product Catalogue Disclaimer', slug: 'product-catalogue-disclaimer' },
  { label: 'IP Complaint Policy', slug: 'copyright-ip-complaint-policy' },
  { label: 'RFQ & Quotation Terms', slug: 'rfq-quotation-terms' },
];

export function Footer() {
  return (
    <footer className="border-t border-slate-800 bg-[#0F172A] text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-600 text-xs font-bold text-white">
              VPS
            </div>
            <span className="text-base font-bold text-white">
              Variant Products Sourcing Inc.
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            International B2B sourcing, product development, and export procurement
            partner connecting global importers and retailers with vetted Indian
            manufacturing clusters.
          </p>
          <p className="mt-3 text-xs text-slate-400">
            Sourcing Origin: India · Desk: contact@vps-sourcing.com
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
            Platform &amp; Services
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/about" className="hover:text-white">About VPS</Link></li>
            <li><Link href="/services" className="hover:text-white">Sourcing Services</Link></li>
            <li><Link href="/process" className="hover:text-white">Sourcing Process</Link></li>
            <li><Link href="/manufacturing-network" className="hover:text-white">Manufacturing Network</Link></li>
            <li><Link href="/custom-sourcing" className="hover:text-white">Custom Sourcing Request</Link></li>
            <li><Link href="/blog" className="hover:text-white">Blog / Insights</Link></li>
            <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
            Product Categories
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {CATEGORY_LINKS.map((cat) => (
              <li key={cat.slug}>
                <Link
                  href={`/catalogue?category=${cat.slug}`}
                  className="hover:text-white"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
            Legal &amp; Governance
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {LEGAL_LINKS.map((item) => (
              <li key={item.slug}>
                <Link href={`/legal/${item.slug}`} className="hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/ip-complaint"
                className="font-medium text-amber-400 hover:text-amber-300"
              >
                Submit IP / Copyright Complaint
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80 bg-slate-950/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Variant Products Sourcing Inc. All rights reserved.</p>
          <p>B2B Procurement Platform · Strictly Confidential Supplier Network</p>
        </div>
      </div>
    </footer>
  );
}
