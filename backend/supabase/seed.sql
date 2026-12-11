-- Idempotent baseline seed data (safe to run multiple times)

INSERT INTO system_settings (key, value, description)
VALUES
  ('require_buyer_admin_approval', 'false'::jsonb, 'Require manual admin approval after buyer email verification'),
  ('default_currency', '"USD"'::jsonb, 'Default quotation and catalogue currency'),
  ('quotation_validity_days', '30'::jsonb, 'Default quotation validity window in days')
ON CONFLICT (key) DO NOTHING;

-- 9 BRD User Roles (BRD §3.1)
INSERT INTO roles (code, name, description, permissions, is_internal)
VALUES
  ('super_admin', 'Super Administrator', 'Complete system access', '["*"]'::jsonb, true),
  ('admin', 'Administrator', 'Website, catalogue, CRM and operational management', '["cms:*","catalogue:*","crm:*","users:manage","rfq:*","quotation:*","order:*"]'::jsonb, true),
  ('sales_manager', 'Sales Manager', 'Buyers, enquiries, RFQs and quotations', '["buyers:read","buyers:write","rfq:*","quotation:*","order:read"]'::jsonb, true),
  ('merchandiser', 'Merchandiser', 'Product development, supplier follow-ups and order progress', '["catalogue:read","development:*","order:progress"]'::jsonb, true),
  ('procurement_manager', 'Procurement Manager', 'Supplier management and sourcing quotations', '["suppliers:*","supplier_quotes:*","rfq:read","quotation:cost"]'::jsonb, true),
  ('qc_staff', 'Quality Control Staff', 'Inspection information and quality reports', '["qc:*","order:read"]'::jsonb, true),
  ('logistics_staff', 'Logistics Staff', 'Packaging and shipment milestones', '["logistics:*","order:progress"]'::jsonb, true),
  ('buyer', 'Buyer', 'Own company profile, RFQs, quotations and orders', '["buyer_portal:*"]'::jsonb, false),
  ('supplier', 'Supplier', 'No access in MVP; reserved for future supplier portal', '[]'::jsonb, false)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_internal = EXCLUDED.is_internal;

-- 8 Initial Product Categories (BRD §6.1)
INSERT INTO categories (name, slug, description, sort_order, is_active)
VALUES
  ('Home Décor', 'home-decor', 'Handcrafted accents, vases, wall art and interior décor', 1, true),
  ('Furniture', 'furniture', 'Solid wood, metal, cane and upholstered furniture', 2, true),
  ('Home Textiles & Furnishings', 'home-textiles-furnishings', 'Cushions, throws, rugs, table linens and soft furnishings', 3, true),
  ('Lighting', 'lighting', 'Pendant lamps, table lamps, lanterns and architectural lighting', 4, true),
  ('Kitchen & Tabletop', 'kitchen-tabletop', 'Serveware, woodenware, brassware and dining accessories', 5, true),
  ('Decorative Objects', 'decorative-objects', 'Sculptures, candle holders, trays and artisanal tabletop accents', 6, true),
  ('Gifts & Accessories', 'gifts-accessories', 'Curated giftware, lifestyle accessories and seasonal items', 7, true),
  ('Other', 'other', 'Additional product categories managed by VPS administrators', 8, true)
ON CONFLICT (slug) DO NOTHING;

-- Homepage & 10 Mandatory Legal Pages (BRD §4.3 & §19)
INSERT INTO cms_pages (slug, page_type, title, summary, content, seo_title, seo_description, status, published_at)
VALUES
  (
    'home',
    'homepage',
    'Variant Products Sourcing Inc. — India Sourcing & Procurement Partner',
    'Integrated B2B sourcing, product development, RFQ, and export order management from India.',
    '{"sections":[
      {"order":1,"key":"hero","title":"Your Trusted India Sourcing & Procurement Partner","visible":true},
      {"order":2,"key":"company_intro","title":"About Variant Products Sourcing Inc.","visible":true},
      {"order":3,"key":"sourcing_capabilities","title":"End-to-End Sourcing & Merchandising Capabilities","visible":true},
      {"order":4,"key":"category_showcase","title":"Explore Product Categories","visible":true},
      {"order":5,"key":"why_india_vps","title":"Why Source from India with VPS?","visible":true},
      {"order":6,"key":"how_vps_works","title":"How VPS Works","visible":true},
      {"order":7,"key":"manufacturing_network","title":"Indian Manufacturing Network","visible":true},
      {"order":8,"key":"featured_catalogue","title":"Featured Product Catalogue","visible":true},
      {"order":9,"key":"custom_sourcing_cta","title":"Custom Sourcing & Product Development","visible":true},
      {"order":10,"key":"buyer_consultation","title":"Request a Sourcing Consultation","visible":true}
    ]}'::jsonb,
    'Variant Products Sourcing Inc. | B2B India Sourcing & Procurement',
    'Connect with verified Indian manufacturing clusters for Home Décor, Furniture, Textiles, Lighting, and Tabletop sourcing.',
    'Published',
    NOW()
  ),
  ('terms-and-conditions', 'legal', 'Terms and Conditions', 'Platform terms of use (pending legal counsel review)', '{"body":"Standard B2B platform Terms and Conditions. Subject to final review by qualified legal counsel."}'::jsonb, 'Terms and Conditions | VPS', 'VPS platform terms and conditions', 'Published', NOW()),
  ('privacy-policy', 'legal', 'Privacy Policy', 'Data protection and privacy policy (pending legal counsel review)', '{"body":"VPS Privacy Policy covering registration consent, data retention, and privacy rights. Subject to legal review."}'::jsonb, 'Privacy Policy | VPS', 'VPS privacy policy', 'Published', NOW()),
  ('cookie-policy', 'legal', 'Cookie Policy', 'Cookie usage and consent management policy', '{"body":"VPS Cookie Policy explaining essential and analytics cookies."}'::jsonb, 'Cookie Policy | VPS', 'VPS cookie policy', 'Published', NOW()),
  ('product-catalogue-disclaimer', 'legal', 'Product Catalogue Disclaimer', 'B2B sourcing reference and supplier IP disclaimer', '{"body":"Products are displayed for B2B discovery and sourcing reference from independent Indian manufacturers and artisans. Availability is subject to supplier confirmation and listing does not establish exclusive IP ownership."}'::jsonb, 'Product Catalogue Disclaimer | VPS', 'VPS product catalogue disclaimer', 'Published', NOW()),
  ('intellectual-property-policy', 'legal', 'Intellectual Property Policy', 'Respecting lawful IP ownership across global buyers and Indian vendors', '{"body":"Intellectual property rights remain with their respective lawful owners unless otherwise agreed."}'::jsonb, 'Intellectual Property Policy | VPS', 'VPS IP policy', 'Published', NOW()),
  ('copyright-ip-complaint-policy', 'legal', 'Copyright / IP Complaint Policy', 'Procedure for submitting and investigating IP takedown requests', '{"body":"Rights holders may submit IP complaints with supporting evidence for investigation and listing removal."}'::jsonb, 'Copyright & IP Complaint Policy | VPS', 'Submit IP complaints to VPS', 'Published', NOW()),
  ('rfq-quotation-terms', 'legal', 'RFQ and Quotation Terms', 'Commercial rules governing RFQs, validity, and non-binding buyer approvals', '{"body":"Buyer approval of quoted line items does not create a binding purchase order until formally confirmed by VPS."}'::jsonb, 'RFQ & Quotation Terms | VPS', 'VPS RFQ and quotation terms', 'Published', NOW()),
  ('order-procurement-terms', 'legal', 'Order and Procurement Terms', 'Terms governing confirmed B2B orders, Incoterms, QC, and dispatch', '{"body":"Confirmed orders are governed by agreed Incoterms, payment terms, and buyer purchase order terms."}'::jsonb, 'Order & Procurement Terms | VPS', 'VPS order and procurement terms', 'Published', NOW()),
  ('cancellation-refund-policy', 'legal', 'Cancellation and Refund Policy', 'Cancellation and refund conditions for custom B2B orders', '{"body":"Cancellations and refunds are governed by confirmed order commercial terms and production milestones."}'::jsonb, 'Cancellation & Refund Policy | VPS', 'VPS cancellation and refund policy', 'Published', NOW()),
  ('supplier-terms', 'legal', 'Supplier Terms', 'Supplier onboarding and IP declaration terms', '{"body":"Suppliers must confirm manufacturing authority and product/image IP permissions."}'::jsonb, 'Supplier Terms | VPS', 'VPS supplier terms', 'Published', NOW())
ON CONFLICT (slug) DO NOTHING;

-- Header & Footer CMS Menus (BRD §4.2)
INSERT INTO cms_menus (location, items)
VALUES
  (
    'header',
    '[
      {"label":"About Us","href":"/about"},
      {"label":"Sourcing Services","href":"/services"},
      {"label":"Product Catalogue","href":"/catalogue"},
      {"label":"Our Process","href":"/process"},
      {"label":"Contact","href":"/contact"},
      {"label":"Login / Register","href":"/login"},
      {"label":"Request a Quote","href":"/rfq","isCta":true}
    ]'::jsonb
  ),
  (
    'footer',
    '{
      "companyName":"Variant Products Sourcing Inc.",
      "sourcingOrigin":"India",
      "importantLinks":["/about","/services","/catalogue","/process","/custom-sourcing","/blog","/contact"],
      "legalLinks":["/legal/terms-and-conditions","/legal/privacy-policy","/legal/cookie-policy","/legal/product-catalogue-disclaimer","/legal/copyright-ip-complaint-policy"],
      "copyright":"© Variant Products Sourcing Inc. All rights reserved."
    }'::jsonb
  )
ON CONFLICT (location) DO NOTHING;

-- 11 Editable Notification Templates (BRD §17.1 & §17.2)
INSERT INTO email_templates (trigger_key, name, subject, body_html)
VALUES
  ('buyer_welcome', 'Buyer Welcome Email', 'Welcome to Variant Products Sourcing Inc.', '<p>Hello {{contactPerson}}, welcome to VPS. Please verify your email to access the Buyer Portal.</p>'),
  ('admin_new_buyer', 'Admin New Buyer Alert', 'New Buyer Registered: {{companyName}}', '<p>A new buyer company ({{companyName}}, {{country}}) has registered.</p>'),
  ('rfq_submitted', 'New RFQ Notification (VPS Team)', 'New RFQ Received: {{rfqNumber}}', '<p>RFQ {{rfqNumber}} submitted by {{companyName}} for {{itemCount}} items.</p>'),
  ('rfq_assigned', 'RFQ Assignment Notification', 'RFQ Assigned to You: {{rfqNumber}}', '<p>You have been assigned RFQ {{rfqNumber}}.</p>'),
  ('quotation_sent', 'Quotation Available (Buyer)', 'Your VPS Quotation {{quotationNumber}} is Ready', '<p>Quotation {{quotationNumber}} (v{{version}}) is available in your Buyer Portal.</p>'),
  ('revision_requested', 'Quotation Revision Alert (VPS)', 'Revision Requested on {{quotationNumber}}', '<p>Buyer {{companyName}} requested a revision on {{quotationNumber}}.</p>'),
  ('quotation_expiring', 'Quotation Expiring Reminder', 'Reminder: Quotation {{quotationNumber}} Expiring Soon', '<p>Your quotation {{quotationNumber}} is valid until {{validUntil}}.</p>'),
  ('quotation_approved', 'Quotation Approved (VPS Team)', 'Quotation Approved by Buyer: {{quotationNumber}}', '<p>Buyer {{companyName}} approved items on {{quotationNumber}}. Proceed with Commercial Control review.</p>'),
  ('order_confirmed', 'Order Confirmation (Buyer)', 'Order Confirmed: {{orderNumber}}', '<p>Your order {{orderNumber}} (PO: {{buyerPoReference}}) has been confirmed by VPS.</p>'),
  ('order_milestone_updated', 'Order Milestone Update (Buyer)', 'Order {{orderNumber}} Update: {{milestone}}', '<p>Order {{orderNumber}} reached milestone: {{milestone}}.</p>'),
  ('custom_sourcing_submitted', 'Custom Sourcing Request Alert (VPS)', 'New Custom Sourcing Request: {{requestNumber}}', '<p>Custom sourcing request {{requestNumber}} submitted by {{companyName}}.</p>')
ON CONFLICT (trigger_key) DO NOTHING;
