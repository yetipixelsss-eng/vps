import Link from 'next/link';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">About VPS</p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A] sm:text-4xl">
        Variant Products Sourcing Inc.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        Variant Products Sourcing Inc. (VPS) is an international B2B sourcing,
        merchandising, product development, and export procurement company operating out of
        India. We partner with global importers, wholesalers, retailers, brand owners,
        hospitality groups, and interior designers to source high-craft products directly
        from India&rsquo;s specialized manufacturing clusters.
      </p>

      <div className="mt-10 grid gap-6 sm:grid-cols-3">
        {[
          {
            title: 'Our Sourcing Philosophy',
            body: 'Transparent B2B commercial workflows, vetted factory networks, and disciplined quality control from initial sampling to port dispatch.',
          },
          {
            title: 'Confidentiality & IP Respect',
            body: 'We protect supplier identities, vendor pricing, and buyer proprietary product designs through strict access controls and supplier IP declarations.',
          },
          {
            title: 'Unified Digital Execution',
            body: 'Every RFQ, versioned quotation, buyer approval, inspection report, and shipping document is tracked inside one centralized portal.',
          },
        ].map((card) => (
          <div key={card.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <h2 className="text-base font-bold text-[#0F172A]">{card.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{card.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 flex gap-4">
        <Link
          href="/catalogue"
          className="rounded-xl bg-[#0F172A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
        >
          Explore Product Catalogue
        </Link>
        <Link
          href="/contact"
          className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Contact Our Desk
        </Link>
      </div>
    </div>
  );
}
