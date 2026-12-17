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
export interface Advantage {
  number: string;
  title: string;
  description: string;
}

export const whyChooseContent = {
  eyebrow: "The VPS Approach",
  title: "A more connected approach to sourcing and manufacturing.",
  description:
    "Successful sourcing takes more than finding a supplier. It requires clear requirements, thoughtful coordination and communication throughout the process.",
  highlightTitle: "Built around your business requirements.",
  highlightDescription:
    "VPS brings sourcing discussions, manufacturing options and production coordination together through one connected approach.",
};

export const advantages: Advantage[] = [
  {
    number: "01",
    title: "Coordinated Sourcing",
    description:
      "Explore product and sourcing opportunities with a clearer understanding of your specifications and business objectives.",
  },
  {
    number: "02",
    title: "Flexible Requirements",
    description:
      "Discuss product details, materials, customization and production needs based on your project requirements.",
  },
  {
    number: "03",
    title: "Clear Communication",
    description:
      "Keep sourcing and manufacturing discussions organized through consistent communication and coordination.",
  },
  {
    number: "04",
    title: "Quality Coordination",
    description:
      "Bring product specifications, quality expectations and production requirements into the coordination process.",
  },
];

/* =========================================
   HOW VPS WORKS
========================================= */

export interface WorkflowStep {
  number: string;
  title: string;
  description: string;
}

export const workflowContent = {
  eyebrow: "How VPS Works",
  title: "A clear process from requirements to production.",
  description:
    "Every sourcing project starts with understanding your needs. VPS follows a coordinated approach to exploring opportunities and supporting the production journey.",
};

export const workflowSteps: WorkflowStep[] = [
  {
    number: "01",
    title: "Share Requirements",
    description:
      "Tell us about your product, specifications, target market and business objectives.",
  },
  {
    number: "02",
    title: "Discuss Sourcing Needs",
    description:
      "Review product details, materials, customization expectations and sourcing priorities.",
  },
  {
    number: "03",
    title: "Explore Manufacturing Options",
    description:
      "Explore potential manufacturing approaches and production possibilities based on your requirements.",
  },
  {
    number: "04",
    title: "Coordinate Production",
    description:
      "Bring production discussions, specifications and project communication together.",
  },
  {
    number: "05",
    title: "Coordinate Quality & Delivery",
    description:
      "Discuss quality expectations, inspection requirements and delivery coordination.",
  },
];

/* =========================================
   MANUFACTURING NETWORK
========================================= */

export const manufacturingNetworkContent = {
  eyebrow: "Manufacturing Network",
  title: "Connecting sourcing needs with manufacturing possibilities.",
  description:
    "Every product has different requirements. VPS approaches manufacturing discussions with an understanding of product specifications, materials, customization and production objectives.",
  secondaryDescription:
    "Through a coordinated approach to sourcing and manufacturing, we help businesses explore suitable production possibilities and move their requirements forward with greater clarity.",
  image:
    "https://images.unsplash.com/photo-1567789884554-0b844b597180",
  imageAlt: "Industrial manufacturing environment and production facility",
  imageCaption: "Manufacturing possibilities shaped around your requirements.",
  ctaText: "Discuss Your Requirements",
};

/* =========================================
   FEATURED PRODUCTS — ILLUSTRATIVE EXAMPLES
========================================= */

export interface FeaturedProduct {
  title: string;
  category: string;
  description: string;
  image: string;
  imageAlt: string;
  label: string;
}

export const featuredProducts: FeaturedProduct[] = [
  {
    title: "Upholstered Lounge Chair",
    category: "Home & Furniture",
    description:
      "An illustrative example of furniture sourcing and customization possibilities.",
    image:
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace",
    imageAlt: "Contemporary upholstered furniture",
    label: "Illustrative Example",
  },
  {
    title: "Woven Textile Collection",
    category: "Apparel & Textiles",
    description:
      "An example of textile materials, fabric development and product sourcing.",
    image:
      "https://images.unsplash.com/photo-1445205170230-053b83016050",
    imageAlt: "Textile and apparel collection",
    label: "Illustrative Example",
  },
  {
    title: "Contemporary Homeware",
    category: "Home & Lifestyle",
    description:
      "An example of lifestyle product sourcing and design possibilities.",
    image:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0",
    imageAlt: "Contemporary homeware and interior styling",
    label: "Illustrative Example",
  },
  {
    title: "Custom Retail Packaging",
    category: "Packaging & Materials",
    description:
      "An example of customized packaging and product presentation solutions.",
    image:
      "https://images.unsplash.com/photo-1607166452427-7e4477079cb9",
    imageAlt: "Packaging materials and product presentation",
    label: "Illustrative Example",
  },
];
