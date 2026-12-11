'use client';

import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Factory,
  FileSearch,
  Globe2,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import { apiFetch } from '@/lib/api';
import { Category, PaginatedResponse, PublicProduct } from '@/types/vps';

const CAPABILITIES = [
  {
    icon: Compass,
    title: 'Strategic India Sourcing',
    desc: 'Direct access to audited Indian factories, artisan clusters, and export-ready manufacturers.',
  },
  {
    icon: Layers,
    title: 'Merchandising & Product Dev',
    desc: 'CAD/spec translation, material sampling, finishing approvals, and custom private-label development.',
  },
  {
    icon: ShieldCheck,
    title: 'Quality Control & Inspection',
    desc: 'In-line and pre-shipment inspections with defect reporting and corrective action tracking.',
  },
  {
    icon: Factory,
    title: 'End-to-End Export Execution',
    desc: 'Consolidated procurement, export-worthy packaging, milestone tracking, and shipping docs.',
  },
];

const CLUSTERS = [
  { city: 'Moradabad', specialty: 'Brassware, Metal Décor & Lighting' },
  { city: 'Jaipur & Jodhpur', specialty: 'Solid Wood Furniture, Stone & Handicrafts' },
  { city: 'Panipat & Karur', specialty: 'Home Textiles, Rugs, Cushions & Throws' },
  { city: 'Firozabad & Khurja', specialty: 'Artisanal Glassware, Ceramics & Tabletop' },
];

const WORKFLOW_STEPS = [
  '1. Explore Catalogue',
  '2. Select Products',
  '3. Submit Multi-Item RFQ',
  '4. Review VPS Quotation PDF',
  '5. Approve Line Items',
  '6. Confirm & Track Order',
];

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<PublicProduct[]>([]);
  const [consultStatus, setConsultStatus] = useState<string | null>(null);
  const [consultForm, setConsultForm] = useState({
    fullName: '',
    companyName: '',
    email: '',
    country: '',
    message: '',
  });

  useEffect(() => {
    apiFetch<Category[]>('/catalogue/categories')
      .then(setCategories)
      .catch(() => setCategories([]));

    apiFetch<PaginatedResponse<PublicProduct>>('/catalogue/products?limit=4')
      .then((res) => setFeatured(res.items))
      .catch(() => setFeatured([]));
  }, []);

  async function handleConsultation(e: React.FormEvent) {
    e.preventDefault();
    setConsultStatus('Sending...');
    try {
      await apiFetch('/cms/contact', {
        method: 'POST',
        body: JSON.stringify({
          ...consultForm,
          subject: 'Homepage Buyer Consultation',
        }),
      });
      setConsultStatus('Thank you! Our sourcing desk will respond within 1 business day.');
      setConsultForm({ fullName: '', companyName: '', email: '', country: '', message: '' });
    } catch (err) {
      setConsultStatus(err instanceof Error ? err.message : 'Unable to send enquiry');
    }
  }

  return (
    <div>
      {/* 1. Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#0F172A] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-amber-300">
              <Globe2 className="h-3.5 w-3.5" />
              INTERNATIONAL B2B INDIA SOURCING PLATFORM
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl lg:leading-[1.12]">
              Structured Sourcing &amp; Procurement from India&rsquo;s Finest Clusters
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Variant Products Sourcing Inc. (VPS) empowers global importers, retailers,
              wholesalers, and hospitality brands to discover curated SKUs, submit
              multi-product RFQs, review commercial quotations, and track production to
              port.
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                href="/catalogue"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:bg-amber-500"
              >
                <span>Explore Product Catalogue</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/rfq"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                <span>Request a Quote (RFQ)</span>
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur lg:col-span-5">
            <h2 className="text-sm font-bold tracking-wider text-amber-300 uppercase">
              B2B Procurement Conversion Flow
            </h2>
            <ul className="mt-4 space-y-3">
              {WORKFLOW_STEPS.map((step) => (
                <li key={step} className="flex items-center gap-3 text-sm text-slate-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-xl bg-slate-950/60 p-3.5 text-xs text-slate-300">
              <strong className="text-white">Commercial Control &amp; IP Confidentiality:</strong>{' '}
              Supplier networks and source pricing are protected. Orders confirm only
              after verified PO &amp; commercial review.
            </div>
          </div>
        </div>
      </section>

      {/* 2. Company Introduction */}
      <section className="border-b border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
              About Variant Products Sourcing Inc.
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
              Your On-Ground Indian Merchandising, Sourcing &amp; Quality Partner
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Built exclusively for international B2B trade — not retail checkout — VPS
              bridges design-driven buyers with vetted Indian factories across Home Décor,
              Furniture, Textiles, Lighting, and Tabletop. Every enquiry, quotation
              revision, sample, inspection, and shipment flows through one unified system.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Sourcing Capabilities */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-extrabold text-[#0F172A]">Sourcing Capabilities</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1E3A8A]">
                  <cap.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#0F172A]">{cap.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{cap.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Product Category Showcase */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-[#0F172A]">
                Product Category Showcase
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Explore dynamic sourcing categories across Indian manufacturing clusters
              </p>
            </div>
            <Link
              href="/catalogue"
              className="text-sm font-semibold text-[#1E3A8A] hover:underline"
            >
              View full catalogue →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/catalogue?categoryId=${cat.id}`}
                className="group rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-[#1E3A8A] hover:bg-white hover:shadow-sm"
              >
                <h3 className="text-base font-bold text-[#0F172A] group-hover:text-[#1E3A8A]">
                  {cat.name}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                  {cat.description || 'Explore export-ready products'}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Why Source from India with VPS? & 6. How VPS Works */}
      <section className="bg-[#0F172A] py-16 text-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-bold tracking-wider text-amber-400 uppercase">
              Why Source from India with VPS?
            </p>
            <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
              Craft Heritage Meets Transparent B2B Execution
            </h2>
            <ul className="mt-6 space-y-3.5 text-sm text-slate-300">
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>Single-point commercial accountability across multiple factories</span>
              </li>
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>Standardized 12-column Quotation PDFs with MOQ, Incoterms &amp; lead times</span>
              </li>
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>Line-item negotiation, versioned revisions &amp; milestone visibility</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <h3 className="text-lg font-bold">How VPS Works</h3>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {WORKFLOW_STEPS.map((s) => (
                <div
                  key={s}
                  className="rounded-xl border border-white/10 bg-slate-900/60 px-4 py-3 text-xs font-semibold text-slate-200"
                >
                  {s}
                </div>
              ))}
            </div>
            <Link
              href="/process"
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
            >
              <span>Read our full sourcing workflow</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 7. Indian Manufacturing Network */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-extrabold text-[#0F172A]">
                Indian Manufacturing Network
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Deep cluster presence across India&rsquo;s key export craft &amp; industrial hubs
              </p>
            </div>
            <Link
              href="/manufacturing-network"
              className="text-sm font-semibold text-[#1E3A8A] hover:underline"
            >
              Explore clusters →
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CLUSTERS.map((c) => (
              <div key={c.city} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-bold tracking-wider text-amber-700 uppercase">
                  Cluster Hub
                </div>
                <h3 className="mt-1 text-lg font-bold text-[#0F172A]">{c.city}</h3>
                <p className="mt-1.5 text-xs text-slate-600">{c.specialty}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Featured Product Catalogue */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-extrabold text-[#0F172A]">
                Featured Product Catalogue
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Select products to build your multi-item Request for Quotation
              </p>
            </div>
            <Link
              href="/catalogue"
              className="text-sm font-semibold text-[#1E3A8A] hover:underline"
            >
              Browse all products →
            </Link>
          </div>

          {featured.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
              <FileSearch className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No active featured products published yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Administrators can add or bulk-import products via the VPS CRM, or submit a
                Custom Sourcing request below.
              </p>
            </div>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 9. Custom Sourcing Enquiry CTA */}
      <section className="bg-gradient-to-r from-[#1E3A8A] to-[#0F172A] py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
              <Sparkles className="h-4 w-4" />
              Custom Product Development
            </div>
            <h2 className="mt-2 text-2xl font-extrabold">
              Looking for a Product Not in Our Catalogue?
            </h2>
            <p className="mt-2 text-sm text-slate-200">
              Upload reference images, technical drawings, or specification sheets and our
              merchandising team will identify qualified Indian suppliers.
            </p>
          </div>
          <Link
            href="/custom-sourcing"
            className="shrink-0 rounded-xl bg-amber-600 px-6 py-3.5 text-sm font-bold text-white shadow-md hover:bg-amber-500"
          >
            Submit Custom Sourcing Request
          </Link>
        </div>
      </section>

      {/* 10. Buyer Enquiry / Consultation Section */}
      <section className="bg-slate-50 py-16">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-extrabold text-[#0F172A]">
              Book a Buyer Consultation
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Share your target product categories, destination port, and volume
              requirements. A dedicated VPS sourcing manager will connect with you.
            </p>
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
              Already have a buyer account?{' '}
              <Link href="/login" className="font-semibold text-[#1E3A8A] underline">
                Log in to Buyer Portal
              </Link>{' '}
              or{' '}
              <Link href="/register" className="font-semibold text-[#1E3A8A] underline">
                Register Company
              </Link>
              .
            </div>
          </div>

          <form
            onSubmit={handleConsultation}
            className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-2 lg:col-span-7"
          >
            <input
              required
              placeholder="Full Name *"
              value={consultForm.fullName}
              onChange={(e) =>
                setConsultForm({ ...consultForm, fullName: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Company Name"
              value={consultForm.companyName}
              onChange={(e) =>
                setConsultForm({ ...consultForm, companyName: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              required
              type="email"
              placeholder="Business Email *"
              value={consultForm.email}
              onChange={(e) => setConsultForm({ ...consultForm, email: e.target.value })}
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <input
              placeholder="Destination Country"
              value={consultForm.country}
              onChange={(e) =>
                setConsultForm({ ...consultForm, country: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Describe your sourcing requirements *"
              value={consultForm.message}
              onChange={(e) =>
                setConsultForm({ ...consultForm, message: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
            />
            <div className="flex items-center justify-between gap-4 sm:col-span-2">
              <button
                type="submit"
                className="rounded-lg bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A8A]"
              >
                Send Consultation Request
              </button>
              {consultStatus && (
                <span className="text-xs font-medium text-emerald-700">
                  {consultStatus}
                </span>
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
