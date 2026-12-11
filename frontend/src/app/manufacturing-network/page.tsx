const REGIONS = [
  {
    region: 'Moradabad, Uttar Pradesh',
    categories: 'Metal Décor, Brassware, Aluminum & Iron Lighting, Tableware',
    strength: 'Precision metal casting, antique/electroplated finishes & export-grade polishing',
  },
  {
    region: 'Jaipur & Jodhpur, Rajasthan',
    categories: 'Solid Wood Furniture, Cane, Bone Inlay, Stone & Block-Printed Decor',
    strength: 'Kiln-dried Acacia/Mango/Sheesham furniture and artisanal craftsmanship',
  },
  {
    region: 'Panipat, Haryana & Karur, Tamil Nadu',
    categories: 'Home Textiles, Handloom Throws, Cushions, Rugs & Kitchen Linens',
    strength: 'OEKO-TEX/organic cotton weaving, tufting, and global retail compliance',
  },
  {
    region: 'Firozabad & Khurja, Uttar Pradesh',
    categories: 'Mouth-Blown Glassware, Lanterns, Ceramic Vases & Stoneware',
    strength: 'High-volume kiln capacity for hospitality and lifestyle retail programs',
  },
  {
    region: 'Saharanpur, Uttar Pradesh',
    categories: 'Carved Wooden Accessories, Trays, Boxes & Decorative Accents',
    strength: 'Boutique giftware and seasonal merchandising lines',
  },
];

export default function ManufacturingNetworkPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-wider text-amber-700 uppercase">
        Manufacturing Network
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-[#0F172A]">
        Indian Manufacturing Clusters &amp; Sourcing Hubs
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
        VPS works across India&rsquo;s specialized craft and industrial clusters, matching
        your SKU specifications with audited factories capable of meeting international
        retail and hospitality standards.
      </p>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {REGIONS.map((r) => (
          <div key={r.region} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0F172A]">{r.region}</h2>
            <p className="mt-2 text-xs font-semibold text-[#1E3A8A]">{r.categories}</p>
            <p className="mt-2 text-sm text-slate-600">{r.strength}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
