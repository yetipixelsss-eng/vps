-- 003_catalogue_suppliers.sql
-- Categories, Internal Suppliers, Products (Public/Internal separation), Product Images,
-- Internal Supplier Quotations, and Buyer Saved Products

CREATE TABLE IF NOT EXISTS categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   UUID REFERENCES categories(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url   TEXT,
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON categories (parent_id);

-- Strictly internal supplier database (BRD §11.4 & §19.3)
CREATE TABLE IF NOT EXISTS suppliers (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_code          TEXT NOT NULL UNIQUE,
  company_name           TEXT NOT NULL,
  contact_person         TEXT NOT NULL,
  email                  TEXT,
  phone                  TEXT,
  address                TEXT,
  city                   TEXT,
  state                  TEXT,
  country                TEXT NOT NULL DEFAULT 'India',
  product_categories     TEXT[] NOT NULL DEFAULT '{}',
  manufacturing_capacity TEXT,
  moq                    INT,
  payment_terms          TEXT,
  lead_time_days         INT,
  status                 TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  internal_remarks       TEXT,
  ip_declaration_url     TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_suppliers_status ON suppliers (status);

-- Product catalogue with explicit internal-only columns (BRD §6.2 & §6.6)
CREATE TABLE IF NOT EXISTS products (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vps_sku            TEXT NOT NULL UNIQUE,
  slug               TEXT NOT NULL UNIQUE,
  name               TEXT NOT NULL,
  category_id        UUID NOT NULL REFERENCES categories(id),
  subcategory_id     UUID REFERENCES categories(id) ON DELETE SET NULL,
  short_description  TEXT,
  full_description   TEXT,
  material           TEXT,
  finish             TEXT,
  colour             TEXT,
  length             NUMERIC(12, 2),
  width              NUMERIC(12, 2),
  height             NUMERIC(12, 2),
  dimension_unit     TEXT CHECK (dimension_unit IS NULL OR dimension_unit IN ('cm', 'mm', 'inches')),
  weight             NUMERIC(12, 2),
  moq                INT,
  status             TEXT NOT NULL DEFAULT 'Draft' CHECK (
    status IN ('Draft', 'Active', 'Inactive', 'Discontinued', 'Under Review')
  ),
  is_featured        BOOLEAN NOT NULL DEFAULT false,
  spec_pdf_url       TEXT,
  seo_title          TEXT,
  seo_description    TEXT,

  -- STRICTLY INTERNAL FIELDS: Never return in public or buyer APIs (BRD §6.6)
  supplier_id        UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  supplier_reference TEXT,
  source_cost        NUMERIC(14, 2),
  source_currency    TEXT DEFAULT 'INR',
  internal_margin    NUMERIC(6, 2),
  internal_remarks   TEXT,

  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_status ON products (status);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory_id ON products (subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_material ON products (material);
CREATE INDEX IF NOT EXISTS idx_products_finish ON products (finish);
CREATE INDEX IF NOT EXISTS idx_products_colour ON products (colour);

CREATE TABLE IF NOT EXISTS product_images (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url  TEXT NOT NULL,
  alt_text   TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images (product_id);

-- Internal supplier quotation comparison (BRD §11.5)
CREATE TABLE IF NOT EXISTS supplier_quotations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id       UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supplier_id      UUID NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  source_price     NUMERIC(14, 2) NOT NULL,
  negotiated_price NUMERIC(14, 2),
  currency         TEXT NOT NULL DEFAULT 'USD',
  moq              INT,
  lead_time_days   INT,
  document_url     TEXT,
  is_preferred     BOOLEAN NOT NULL DEFAULT false,
  notes            TEXT,
  created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_supplier_quotations_product ON supplier_quotations (product_id);

-- Buyer shortlist / saved products (BRD §6.4 & §16.1)
CREATE TABLE IF NOT EXISTS buyer_saved_products (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, product_id)
);
