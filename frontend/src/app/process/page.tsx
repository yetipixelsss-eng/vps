import Link from 'next/link';

const STEPS = [
  {
    step: '01',
    title: 'Explore Product Catalogue',
    desc: 'Search and filter active export products by category, material, finish, colour, and MOQ.',
  },
  {
    step: '02',
    title: 'Select Multiple Products & Quantities',
    desc: 'Add multiple items to your RFQ List or submit a Custom Sourcing Request with reference drawings.',
  },
  {
    step: '03',
    title: 'Submit RFQ & Receive Unique Reference',
    desc: 'Your enquiry gets a tracked RFQ number (RFQ-YYYY-XXXX) and is assigned to a VPS specialist.',
  },
  {
    step: '04',
    title: 'Review Customized Quotation PDF',
    desc: 'Receive a standardized 12-column Quotation Sheet with unit pricing, MOQ, Incoterms, and lead times.',
  },
  {
    step: '05',
    title: 'Approve Line Items or Request Revision',
    desc: 'Approve individual products, reject items, confirm quantities, or request commercial revisions.',
  },
  {
    step: '06',
    title: 'Commercial Control & Order Execution',
    desc: 'Once PO, factory availability, and terms are verified by VPS, your order is confirmed with live milestone tracking.',
  },
];

export default function ProcessPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">Our Process</p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        Structured B2B Procurement Workflow
      </h1>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {STEPS.map((item) => (
          <div key={item.step} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
            <span className="text-xs font-extrabold tracking-widest text-[#1E3A8A]">
              STEP {item.step}
            </span>
            <h2 className="mt-1 text-lg font-bold text-[#0F172A]">{item.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 flex gap-3">
        <Link
          href="/catalogue"
          className="rounded-xl bg-[#0F172A] px-6 py-3 text-sm font-semibold text-white"
        >
          Browse Catalogue
        </Link>
        <Link
          href="/register"
          className="rounded-xl border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700"
        >
          Register Buyer Account
        </Link>
      </div>
    </div>
  );
}
