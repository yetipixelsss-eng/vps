export interface Capability {
  number: string;
  title: string;
  description: string;
}

export interface ProductCategory {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}

export const heroContent = {
  eyebrow: "VPS · Global Sourcing Partner",
  title: "Global Sourcing. Thoughtful Manufacturing. Better Business.",
  description:
    "We connect international businesses with sourcing and manufacturing solutions, helping turn product ideas into coordinated supply opportunities.",
  image:
    "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158",
  imageAlt: "Professional working with manufacturing technology",
};

export const companyContent = {
  eyebrow: "Who We Are",
  title: "Bringing businesses and manufacturing opportunities together.",
  paragraphs: [
    "VPS is a B2B sourcing and manufacturing platform designed to connect international buyers with product sourcing and production coordination solutions.",
    "Our approach focuses on simplifying the sourcing journey through communication, coordination and a clear understanding of each buyer's requirements.",
  ],
  image:
    "https://images.unsplash.com/photo-1567789884554-0b844b597180",
  imageAlt: "Industrial manufacturing and production environment",
};

export const capabilities: Capability[] = [
  {
    number: "01",
    title: "Product Sourcing",
    description:
      "Explore sourcing opportunities based on your product specifications, requirements and business objectives.",
  },
  {
    number: "02",
    title: "Manufacturer Coordination",
    description:
      "Coordinate manufacturing discussions and requirements between buyers and potential production partners.",
  },
  {
    number: "03",
    title: "Custom Product Development",
    description:
      "Explore product concepts, specifications and customization requirements for your business.",
  },
  {
    number: "04",
    title: "Production Coordination",
    description:
      "Support communication and coordination throughout the production process.",
  },
  {
    number: "05",
    title: "Quality Coordination",
    description:
      "Coordinate quality expectations, product specifications and inspection requirements.",
  },
  {
    number: "06",
    title: "Export & Supply Chain",
    description:
      "Explore export documentation, shipping coordination and supply-chain requirements.",
  },
];

export const productCategories: ProductCategory[] = [
  {
    title: "Home & Furniture",
    description:
      "Furniture, furnishings and products for residential and commercial spaces.",
    image:
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace",
    imageAlt: "Contemporary furniture and interior design",
  },
  {
    title: "Apparel & Textiles",
    description:
      "Clothing, fabrics and textile-related product development.",
    image:
      "https://images.unsplash.com/photo-1445205170230-053b83016050",
    imageAlt: "Apparel and textile collection",
  },
  {
    title: "Home & Lifestyle",
    description:
      "Everyday lifestyle products, accessories and home essentials.",
    image:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0",
    imageAlt: "Modern lifestyle and home products",
  },
  {
    title: "Industrial Products",
    description:
      "Industrial goods, components and product sourcing requirements.",
    image:
      "https://images.unsplash.com/photo-1581092160562-40aa08e78837",
    imageAlt: "Industrial production equipment",
  },
  {
    title: "Packaging & Materials",
    description:
      "Packaging concepts, materials and product presentation solutions.",
    image:
      "https://images.unsplash.com/photo-1607166452427-7e4477079cb9",
    imageAlt: "Packaging materials and product presentation",
  },
  {
    title: "Custom Products",
    description:
      "Explore sourcing and development opportunities for specialized products.",
    image:
      "https://images.unsplash.com/photo-1581092795360-fd1ca04f0952",
    imageAlt: "Product development and technical design",
  },
];