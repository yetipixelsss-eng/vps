import Link from 'next/link';

const SERVICES = [
  {
    title: 'Product Discovery & Catalogue Sourcing',
    desc: 'Curated export-ready collections across Home Décor, Furniture, Textiles, Lighting, and Tabletop with structured MOQs and dimensions.',
  },
  {
    title: 'Custom Sourcing & Product Development',
    desc: 'Off-catalogue development from buyer drawings, moodboards, or reference samples with dedicated Indian cluster matching.',
  },
  {
    title: 'Multi-Vendor Negotiation & Quotation',
    desc: 'Consolidated comparative quoting with transparent FOB/CIF Incoterms, packaging specs, and production lead times.',
  },
  {
    title: 'Merchandising & Sample Management',
    desc: 'Active factory follow-up, prototype sampling, finish approvals, and production schedule management.',
  },
  {
    title: 'Quality Control & Pre-Shipment Inspection',
    desc: 'Dedicated QC staff conducting defect checks, drop/packaging tests, and corrective-action verification.',
  },
  {
    title: 'Export Logistics & Documentation',
    desc: 'Container consolidation, freight forwarder coordination, and tracking of Invoices, Packing Lists, BL/AWB, and Certificates of Origin.',
  },
];

export default function ServicesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        Sourcing Services
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        End-to-End B2B Procurement Capabilities
      </h1>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map((s) => (
          <div key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-[#0F172A]">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-10">
        <Link
          href="/custom-sourcing"
          className="inline-block rounded-xl bg-amber-600 px-6 py-3 text-sm font-bold text-white hover:bg-amber-500"
        >
          Start a Custom Sourcing Request
        </Link>
      </div>
    </div>
  );
}
