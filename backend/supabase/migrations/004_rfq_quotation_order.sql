-- 004_rfq_quotation_order.sql
-- RFQs, Custom Sourcing Requests, Versioned Quotations, Orders, Milestones, and Documents

CREATE TABLE IF NOT EXISTS rfqs (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_number                TEXT NOT NULL UNIQUE,
  idempotency_key           TEXT UNIQUE,
  buyer_company_id          UUID NOT NULL REFERENCES companies(id),
  submitted_by_user_id      UUID NOT NULL REFERENCES users(id),
  assigned_to_user_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  contact_person            TEXT NOT NULL,
  email                     TEXT NOT NULL,
  destination_country       TEXT NOT NULL,
  required_delivery_date    DATE,
  customization_requirements TEXT,
  packaging_requirements    TEXT,
  comments                  TEXT,
  reference_files           JSONB NOT NULL DEFAULT '[]'::jsonb,
  status                    TEXT NOT NULL DEFAULT 'Submitted' CHECK (
    status IN (
      'Draft', 'Submitted', 'Under Review', 'Supplier Enquiry',
      'Quotation Preparation', 'Quotation Sent', 'Revision Requested',
      'Approved', 'Rejected', 'Converted', 'Closed'
    )
  ),
  internal_notes            TEXT,
  submitted_at              TIMESTAMPTZ,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rfqs_buyer_company ON rfqs (buyer_company_id);
CREATE INDEX IF NOT EXISTS idx_rfqs_status ON rfqs (status);
CREATE INDEX IF NOT EXISTS idx_rfqs_assigned ON rfqs (assigned_to_user_id);

CREATE TABLE IF NOT EXISTS rfq_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id       UUID NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
  product_id   UUID NOT NULL REFERENCES products(id),
  quantity     INT NOT NULL CHECK (quantity > 0),
  target_price NUMERIC(14, 2),
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rfq_items_rfq ON rfq_items (rfq_id);

CREATE TABLE IF NOT EXISTS rfq_status_history (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id             UUID NOT NULL REFERENCES rfqs(id) ON DELETE CASCADE,
  from_status        TEXT,
  to_status          TEXT NOT NULL,
  changed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  remarks            TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Custom Sourcing Requests (BRD §10)
CREATE TABLE IF NOT EXISTS custom_sourcing_requests (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number          TEXT NOT NULL UNIQUE,
  idempotency_key         TEXT UNIQUE,
  buyer_company_id        UUID NOT NULL REFERENCES companies(id),
  submitted_by_user_id    UUID NOT NULL REFERENCES users(id),
  assigned_to_user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  product_description     TEXT NOT NULL,
  material_preference     TEXT,
  dimensions              TEXT,
  finish_preference       TEXT,
  estimated_quantity      INT,
  target_price            NUMERIC(14, 2),
  destination_country     TEXT NOT NULL,
  additional_requirements TEXT,
  reference_files         JSONB NOT NULL DEFAULT '[]'::jsonb,
  status                  TEXT NOT NULL DEFAULT 'Submitted' CHECK (
    status IN (
      'Submitted', 'Under Review', 'Sourcing in Progress', 'Supplier Identified',
      'Sample / Development', 'Quotation Preparation', 'Quotation Sent', 'Closed'
    )
  ),
  -- Strictly internal fields
  supplier_candidate_ids  UUID[] NOT NULL DEFAULT '{}',
  supplier_quote_files    JSONB NOT NULL DEFAULT '[]'::jsonb,
  internal_notes          TEXT,
  converted_rfq_id        UUID REFERENCES rfqs(id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_csr_buyer_company ON custom_sourcing_requests (buyer_company_id);

-- Quotations & Versioned Revisions (BRD §9)
CREATE TABLE IF NOT EXISTS quotations (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_number     TEXT NOT NULL UNIQUE,
  rfq_id               UUID REFERENCES rfqs(id) ON DELETE SET NULL,
  custom_sourcing_id   UUID REFERENCES custom_sourcing_requests(id) ON DELETE SET NULL,
  buyer_company_id     UUID NOT NULL REFERENCES companies(id),
  created_by_user_id   UUID NOT NULL REFERENCES users(id),
  current_version      INT NOT NULL DEFAULT 1,
  status               TEXT NOT NULL DEFAULT 'Draft' CHECK (
    status IN (
      'Draft', 'Pending Internal Approval', 'Sent', 'Viewed',
      'Revision Requested', 'Partially Accepted', 'Accepted',
      'Rejected', 'Expired', 'Withdrawn'
    )
  ),
  currency             TEXT NOT NULL DEFAULT 'USD',
  incoterms            TEXT,
  payment_terms        TEXT,
  packaging_conditions TEXT,
  general_remarks      TEXT,
  valid_until          DATE,
  sent_at              TIMESTAMPTZ,
  viewed_at            TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotations_buyer_company ON quotations (buyer_company_id);
CREATE INDEX IF NOT EXISTS idx_quotations_rfq ON quotations (rfq_id);
CREATE INDEX IF NOT EXISTS idx_quotations_status ON quotations (status);

CREATE TABLE IF NOT EXISTS quotation_versions (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id         UUID NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  version_number       INT NOT NULL,
  created_by_user_id   UUID REFERENCES users(id) ON DELETE SET NULL,
  revision_reason      TEXT,
  currency             TEXT NOT NULL DEFAULT 'USD',
  incoterms            TEXT,
  payment_terms        TEXT,
  packaging_conditions TEXT,
  general_remarks      TEXT,
  valid_until          DATE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (quotation_id, version_number)
);

CREATE TABLE IF NOT EXISTS quotation_items (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_version_id     UUID NOT NULL REFERENCES quotation_versions(id) ON DELETE CASCADE,
  rfq_item_id              UUID REFERENCES rfq_items(id) ON DELETE SET NULL,
  product_id               UUID REFERENCES products(id) ON DELETE SET NULL,
  line_number              INT NOT NULL,
  vps_sku                  TEXT NOT NULL,
  product_description      TEXT NOT NULL,
  material                 TEXT,
  dimensions               TEXT,
  thumbnail_url            TEXT,
  quoted_quantity          INT NOT NULL CHECK (quoted_quantity > 0),
  moq                      INT,
  unit_price               NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  currency                 TEXT NOT NULL DEFAULT 'USD',
  lead_time                TEXT,
  remarks                  TEXT,
  buyer_decision           TEXT NOT NULL DEFAULT 'Pending' CHECK (
    buyer_decision IN ('Pending', 'Approved', 'Rejected', 'Revision Requested')
  ),
  buyer_confirmed_quantity INT,
  buyer_comment            TEXT,
  decided_at               TIMESTAMPTZ,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotation_items_version ON quotation_items (quotation_version_id);

-- Confirmed Orders (Created ONLY after VPS Commercial Control Gate - BRD §9.6 & §12)
CREATE TABLE IF NOT EXISTS orders (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number         TEXT NOT NULL UNIQUE,
  idempotency_key      TEXT UNIQUE,
  buyer_company_id     UUID NOT NULL REFERENCES companies(id),
  rfq_id               UUID REFERENCES rfqs(id) ON DELETE SET NULL,
  quotation_id         UUID NOT NULL REFERENCES quotations(id),
  quotation_version_id UUID NOT NULL REFERENCES quotation_versions(id),
  buyer_po_reference   TEXT NOT NULL,
  confirmed_by_user_id UUID NOT NULL REFERENCES users(id),
  order_date           DATE NOT NULL DEFAULT CURRENT_DATE,
  production_deadline  DATE,
  delivery_destination TEXT NOT NULL,
  incoterms            TEXT NOT NULL,
  payment_terms        TEXT NOT NULL,
  currency             TEXT NOT NULL DEFAULT 'USD',
  order_remarks        TEXT,
  internal_notes       TEXT,
  status               TEXT NOT NULL DEFAULT 'Confirmed' CHECK (
    status IN (
      'Pending Confirmation', 'Confirmed', 'Supplier Assigned', 'Production Pending',
      'Production Started', 'Production In Progress', 'Production Completed',
      'Quality Inspection', 'Inspection Passed', 'Rework Required',
      'Packaging', 'Ready for Dispatch', 'Dispatched', 'Delivered', 'Closed'
    )
  ),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_buyer_company ON orders (buyer_company_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);

CREATE TABLE IF NOT EXISTS order_items (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id             UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  quotation_item_id    UUID REFERENCES quotation_items(id) ON DELETE SET NULL,
  product_id           UUID REFERENCES products(id) ON DELETE SET NULL,
  vps_sku              TEXT NOT NULL,
  product_description  TEXT NOT NULL,
  confirmed_quantity   INT NOT NULL CHECK (confirmed_quantity > 0),
  confirmed_unit_price NUMERIC(14, 2) NOT NULL,
  currency             TEXT NOT NULL DEFAULT 'USD',
  -- Strictly internal supplier allocation (never exposed to buyers)
  supplier_id          UUID REFERENCES suppliers(id) ON DELETE SET NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_milestones (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id           UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status             TEXT NOT NULL,
  title              TEXT NOT NULL,
  notes              TEXT,
  is_buyer_visible   BOOLEAN NOT NULL DEFAULT false,
  updated_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_milestones_order ON order_milestones (order_id);

-- Shared business & export document vault (BRD §15, §16.1, §21.3)
CREATE TABLE IF NOT EXISTS documents (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type         TEXT NOT NULL CHECK (entity_type IN ('order', 'rfq', 'quotation', 'buyer', 'supplier')),
  entity_id           UUID NOT NULL,
  document_type       TEXT NOT NULL,
  title               TEXT NOT NULL,
  file_url            TEXT NOT NULL,
  mime_type           TEXT,
  is_buyer_visible    BOOLEAN NOT NULL DEFAULT false,
  uploaded_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_entity ON documents (entity_type, entity_id);
