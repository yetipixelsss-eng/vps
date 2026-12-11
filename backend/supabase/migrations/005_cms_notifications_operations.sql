-- 005_cms_notifications_operations.sql
-- Website CMS, SEO Redirects, IP Complaints, Contact Enquiries,
-- Email Templates, In-App Notifications, Merchandising, QC & Logistics

CREATE TABLE IF NOT EXISTS cms_pages (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           TEXT NOT NULL UNIQUE,
  page_type      TEXT NOT NULL DEFAULT 'page' CHECK (
    page_type IN ('page', 'homepage', 'blog', 'legal', 'country_landing')
  ),
  title          TEXT NOT NULL,
  summary        TEXT,
  content        JSONB NOT NULL DEFAULT '{}'::jsonb,
  seo_title      TEXT,
  seo_description TEXT,
  canonical_url  TEXT,
  og_image_url   TEXT,
  no_index       BOOLEAN NOT NULL DEFAULT false,
  status         TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Published')),
  preview_token  TEXT,
  published_at   TIMESTAMPTZ,
  author_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cms_menus (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location   TEXT NOT NULL UNIQUE CHECK (location IN ('header', 'footer')),
  items      JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seo_redirects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_path   TEXT NOT NULL UNIQUE,
  to_path     TEXT NOT NULL,
  status_code INT NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302)),
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Copyright / IP Complaint Management (BRD §19.2)
CREATE TABLE IF NOT EXISTS ip_complaints (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_number    TEXT NOT NULL UNIQUE,
  product_id          UUID REFERENCES products(id) ON DELETE SET NULL,
  product_reference   TEXT NOT NULL,
  complainant_name    TEXT NOT NULL,
  complainant_email   TEXT NOT NULL,
  complainant_company TEXT,
  description         TEXT NOT NULL,
  evidence_files      JSONB NOT NULL DEFAULT '[]'::jsonb,
  status              TEXT NOT NULL DEFAULT 'Submitted' CHECK (
    status IN ('Submitted', 'Under Investigation', 'Product Suspended', 'Resolved', 'Rejected')
  ),
  investigation_notes TEXT,
  resolution_notes    TEXT,
  resolved_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_enquiries (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name    TEXT NOT NULL,
  company_name TEXT,
  email        TEXT NOT NULL,
  phone        TEXT,
  country      TEXT,
  subject      TEXT,
  message      TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Progress', 'Closed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Editable Notification Templates & In-App Notifications (BRD §17)
CREATE TABLE IF NOT EXISTS email_templates (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_key TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  subject     TEXT NOT NULL,
  body_html   TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trigger_key TEXT NOT NULL,
  title       TEXT NOT NULL,
  message     TEXT NOT NULL,
  entity_type TEXT,
  entity_id   UUID,
  is_read     BOOLEAN NOT NULL DEFAULT false,
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

-- P1 Operations: Merchandising & Product Development (BRD §13)
CREATE TABLE IF NOT EXISTS development_records (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dev_code               TEXT NOT NULL UNIQUE,
  buyer_company_id       UUID REFERENCES companies(id) ON DELETE SET NULL,
  reference_product_id   UUID REFERENCES products(id) ON DELETE SET NULL,
  merchandiser_user_id   UUID REFERENCES users(id) ON DELETE SET NULL,
  supplier_id            UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  title                  TEXT NOT NULL,
  material               TEXT,
  finish                 TEXT,
  dimensions             TEXT,
  specifications         TEXT,
  drawings_images        JSONB NOT NULL DEFAULT '[]'::jsonb,
  sample_status          TEXT,
  buyer_approved         BOOLEAN NOT NULL DEFAULT false,
  supplier_communication TEXT,
  status                 TEXT NOT NULL DEFAULT 'New Requirement' CHECK (
    status IN (
      'New Requirement', 'Research', 'Supplier Identified', 'Development Started',
      'Sample in Progress', 'Sample Submitted', 'Buyer Review',
      'Approved', 'Rejected', 'On Hold'
    )
  ),
  converted_product_id   UUID REFERENCES products(id) ON DELETE SET NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- P1 Operations: Quality Control Inspections (BRD §14)
CREATE TABLE IF NOT EXISTS inspections (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id            UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id          UUID REFERENCES products(id) ON DELETE SET NULL,
  inspector_user_id   UUID REFERENCES users(id) ON DELETE SET NULL,
  inspection_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  inspected_quantity  INT NOT NULL CHECK (inspected_quantity > 0),
  defects_found       TEXT,
  corrective_actions  TEXT,
  outcome             TEXT NOT NULL DEFAULT 'Pending' CHECK (
    outcome IN ('Pending', 'Passed', 'Passed with Observations', 'Failed', 'Reinspection Required')
  ),
  images              JSONB NOT NULL DEFAULT '[]'::jsonb,
  report_url          TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inspections_order ON inspections (order_id);

-- P1 Operations: Logistics & Shipment Management (BRD §15)
CREATE TABLE IF NOT EXISTS shipments (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id                 UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  destination              TEXT NOT NULL,
  estimated_dispatch_date  DATE,
  actual_dispatch_date     DATE,
  carrier_name             TEXT,
  tracking_number          TEXT,
  status                   TEXT NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Booked', 'Dispatched', 'In Transit', 'Arrived', 'Delivered')
  ),
  notes                    TEXT,
  updated_by_user_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shipments_order ON shipments (order_id);
