export interface Category {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  subcategories?: Category[];
}

export interface ProductImage {
  id: string;
  image_url: string;
  alt_text: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface PublicProduct {
  id: string;
  vps_sku: string;
  slug: string;
  name: string;
  category_id: string;
  subcategory_id: string | null;
  category_name: string;
  subcategory_name: string | null;
  short_description: string | null;
  full_description: string | null;
  material: string | null;
  finish: string | null;
  colour: string | null;
  length: string | null;
  width: string | null;
  height: string | null;
  dimension_unit: 'cm' | 'mm' | 'inches' | null;
  weight: string | null;
  moq: number | null;
  status: string;
  is_featured: boolean;
  spec_pdf_url: string | null;
  seo_title: string | null;
  seo_description: string | null;
  images: ProductImage[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CmsPage {
  id: string;
  slug: string;
  page_type: 'page' | 'homepage' | 'blog' | 'legal' | 'country_landing';
  title: string;
  summary: string | null;
  content: Record<string, unknown>;
  seo_title: string | null;
  seo_description: string | null;
  published_at: string | null;
}

export interface RfqBasketItem {
  productId: string;
  vpsSku: string;
  name: string;
  material: string | null;
  moq: number | null;
  imageUrl: string | null;
  quantity: number;
  targetPrice?: number;
}

export const BUSINESS_TYPES = [
  'Importer',
  'Wholesaler',
  'Retailer',
  'Distributor',
  'Brand Owner',
  'Interior Designer',
  'Hospitality Business',
  'Other',
] as const;

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  companyId: string | null;
}

export interface BuyerProfile {
  id: string;
  company_name: string;
  business_type: string;
  country: string;
  website: string | null;
  address: string | null;
  product_interest: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BuyerRfqSummary {
  id: string;
  rfq_number: string;
  buyer_company_id: string;
  contact_person: string;
  email: string;
  destination_country: string;
  required_delivery_date: string | null;
  status: string;
  item_count: string | number;
  submitted_at: string | null;
  created_at: string;
}

export interface BuyerRfqItem {
  id: string;
  product_id: string;
  vps_sku: string;
  product_name: string;
  material: string | null;
  finish: string | null;
  moq: number | null;
  quantity: number;
  target_price: string | number | null;
  notes: string | null;
}

export interface BuyerRfqDetail extends BuyerRfqSummary {
  customization_requirements: string | null;
  packaging_requirements: string | null;
  comments: string | null;
  items: BuyerRfqItem[];
  statusHistory: {
    id: string;
    from_status: string | null;
    to_status: string;
    created_at: string;
  }[];
}

export interface CustomSourcingRequest {
  id: string;
  request_number: string;
  product_description: string;
  material_preference: string | null;
  dimensions: string | null;
  finish_preference: string | null;
  estimated_quantity: number | null;
  target_price: string | number | null;
  destination_country: string;
  additional_requirements: string | null;
  status: string;
  converted_rfq_id: string | null;
  created_at: string;
}

export interface BuyerQuotationSummary {
  id: string;
  quotation_number: string;
  rfq_id: string | null;
  rfq_number: string | null;
  current_version: number;
  status: string;
  currency: string;
  incoterms: string | null;
  payment_terms: string | null;
  valid_until: string | null;
  sent_at: string | null;
  viewed_at: string | null;
  created_at: string;
}

export interface QuotationLineItem {
  id: string;
  line_number: number;
  product_id: string | null;
  vps_sku: string;
  product_description: string;
  material: string | null;
  dimensions: string | null;
  quoted_quantity: number;
  moq: number | null;
  unit_price: string | number;
  currency: string;
  lead_time: string | null;
  remarks: string | null;
  buyer_decision: 'Pending' | 'Approved' | 'Rejected' | 'Revision Requested';
  buyer_confirmed_quantity: number | null;
  buyer_comment: string | null;
}

export interface QuotationVersion {
  id: string;
  version_number: number;
  revision_reason: string | null;
  currency: string;
  incoterms: string | null;
  payment_terms: string | null;
  packaging_conditions: string | null;
  general_remarks: string | null;
  valid_until: string | null;
  created_at: string;
  items: QuotationLineItem[];
}

export interface BuyerQuotationDetail extends BuyerQuotationSummary {
  packaging_conditions?: string | null;
  general_remarks?: string | null;
  versions: QuotationVersion[];
}

export interface BuyerOrderSummary {
  id: string;
  order_number: string;
  buyer_po_reference: string | null;
  quotation_number: string;
  order_date: string | null;
  production_deadline: string | null;
  delivery_destination: string | null;
  incoterms: string | null;
  payment_terms: string | null;
  currency: string;
  status: string;
  created_at: string;
}

export interface BuyerOrderDetail extends BuyerOrderSummary {
  rfq_number: string | null;
  order_remarks: string | null;
  items: {
    id: string;
    product_id: string | null;
    vps_sku: string;
    product_description: string;
    confirmed_quantity: number;
    confirmed_unit_price: string | number;
    currency: string;
  }[];
  milestones: {
    id: string;
    status: string;
    title: string;
    notes: string | null;
    created_at: string;
  }[];
  documents: {
    id: string;
    document_type: string;
    title: string;
    file_url: string;
    mime_type: string | null;
    created_at: string;
  }[];
}

export interface SavedProduct {
  id: string;
  vps_sku: string;
  slug: string;
  name: string;
  material: string | null;
  finish: string | null;
  colour: string | null;
  moq: number | null;
  short_description: string | null;
  primary_image: string | null;
  saved_at: string;
}
