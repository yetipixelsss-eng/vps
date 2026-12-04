# Project Plan — Variant Products Sourcing Inc. (VPS)

**Corporate Website & Integrated B2B Sourcing Management Platform**  
*Prepared for Variant Products Sourcing Inc. (Project Admin: Tushar Kumar Arya) | Proposal to Yeti Pixel | Baseline: BRD v1.0*

---

## 1. Executive Summary & Core Vision

Variant Products Sourcing Inc. (VPS) requires a unified, international-facing B2B sourcing and procurement platform connecting global buyers with Indian manufacturing clusters. **This is strictly a B2B sourcing, RFQ, quotation, and order execution platform — not a B2C retail e-commerce store** (no shopping cart checkout or online payment gateway in MVP).

### Primary Commercial Conversion Flow

[![Figure 1: Primary Commercial Conversion Flow](./docs/diagrams/01-commercial-conversion-flow.png)](./docs/diagrams/01-commercial-conversion-flow.png)  
*Figure 1: End-to-end B2B sourcing conversion flow from catalogue discovery through the VPS Commercial Control Gate to order confirmation.*

### Mandatory Business Rules
1. **Strict Supplier Confidentiality:** Supplier names, supplier contacts, vendor quotations, source prices, internal margins, and negotiation notes must **never** be exposed to buyers via APIs, UI, or downloadable PDFs.
2. **Mandatory Commercial Control:** Buyer quotation approval does **not** auto-create a binding purchase order. An order is created only after authorized VPS staff confirm final selection, quantities, specifications, pricing, supplier availability, commercial terms, buyer PO reference, and payment/contractual conditions.
3. **Unified Backend & Database:** All 6 core components (`MOD-01` through `MOD-06`) operate on a single centralized backend and relational database.

---

## 2. System & Commercial Architecture

### 2.1 High-Level Platform Architecture

[![Figure 2: High-Level Platform Architecture](./docs/diagrams/02-system-architecture.png)](./docs/diagrams/02-system-architecture.png)  
*Figure 2: Unified NestJS backend and PostgreSQL database serving the public website, buyer portal, and internal VPS CRM.*

### 2.2 End-to-End B2B Commercial Sequence

[![Figure 3: End-to-End B2B Commercial Sequence](./docs/diagrams/03-b2b-commercial-sequence.png)](./docs/diagrams/03-b2b-commercial-sequence.png)  
*Figure 3: Cross-actor commercial sequence covering RFQ submission, internal supplier pricing, versioned PDF quotations, commercial approval, and order milestone tracking.*

---

## 3. Functional Scope & Module Breakdown

### 3.1 Core Platform Components (`MOD-01` – `MOD-06`)

| ID | Component | Priority | Core Responsibilities |
| :--- | :--- | :---: | :--- |
| **MOD-01** | Corporate Website | **P0** | 14 public pages (`WEB-01`–`WEB-14`), 11-section CMS-driven homepage, header/footer management, blog, legal & IP complaint pages, technical SEO. |
| **MOD-02** | Product Catalogue | **P0** | Dynamic categories/subcategories, search, multi-facet filtering (material, finish, colour), comparison, shortlist, bulk CSV import/export, product spec PDF, public/internal data split. |
| **MOD-03** | Buyer Portal | **P0** | Registration (8 business types, email verification, optional admin approval), login protection, saved products, RFQs, quotations, order tracking, documents, notifications. |
| **MOD-04** | RFQ & Quotation Engine | **P0** | Multi-product RFQ submission with attachments, custom sourcing requests, internal quotation builder, versioned revisions, 12-column PDF quotation sheet, buyer line-item actions. |
| **MOD-05** | VPS CRM | **P0** | 11-KPI filterable dashboard, 15 admin navigation modules, buyer & supplier databases, supplier quote comparison, IP declarations, RBAC user management, audit logs, reports. |
| **MOD-06** | Order Management | **P0 / P1** | P0: Order conversion post-commercial control, 15 order statuses, 8 buyer-visible milestones, document vault. P1: Merchandising/product development, QC inspections, logistics & shipments. |

### 3.2 Public Website Sitemap (`WEB-01` – `WEB-14`)

| Page ID | Page | Purpose |
| :--- | :--- | :--- |
| `WEB-01` | Homepage | 11 ordered CMS-managed sections (Hero → Intro → Capabilities → Categories → Why India/VPS → How VPS Works → Manufacturing Network → Featured Catalogue → Custom Sourcing CTA → Consultation → Footer) |
| `WEB-02` | About VPS | Company profile, sourcing philosophy, and capabilities |
| `WEB-03` | Sourcing Services | End-to-end sourcing and procurement services |
| `WEB-04` | Product Catalogue | Searchable, filterable public catalogue (Active products only) |
| `WEB-05` | Product Details | Specs, dimensions (cm/mm/in), material, finish, MOQ, shortlist, Add to RFQ, PDF download |
| `WEB-06` | Categories | Dynamic category & subcategory landing pages (8 initial categories) |
| `WEB-07` | Sourcing Process | Visual explanation of procurement workflow |
| `WEB-08` | Manufacturing Network | Indian manufacturing clusters and sourcing regions |
| `WEB-09` | Custom Sourcing | Off-catalogue product enquiry with image/drawing/spec uploads |
| `WEB-10` | Contact Us | Corporate contact details and general enquiry form |
| `WEB-11` | Buyer Registration | B2B onboarding form with terms & privacy consent |
| `WEB-12` | Buyer Login | Secure authentication, password reset, session control |
| `WEB-13` | Legal Pages | 10 mandatory legal/compliance pages + IP Complaint submission form |
| `WEB-14` | Blog / Insights | SEO-oriented articles and sourcing updates |

### 3.3 Initial Product Categories & Header/Footer CMS
- **Categories (8 Initial, Dynamic):** 1. Home Décor · 2. Furniture · 3. Home Textiles & Furnishings · 4. Lighting · 5. Kitchen & Tabletop · 6. Decorative Objects · 7. Gifts & Accessories · 8. Admin-managed custom categories & subcategories.
- **Admin-Managed Header & Footer:**
  - *Header:* VPS Logo, About Us, Sourcing Services, Product Catalogue, Our Process, Contact, Login / Register, Request a Quote CTA.
  - *Footer:* Company info, Contact details, Important links, Product category links, Legal policies, Social media links, Copyright notice.

### 3.4 Critical Functional & Schema Rules for Development
- **Product Catalogue Specs (`MOD-02`):** Mandatory unique `VPS SKU`, structured dimensions (`Length × Width × Height` in `cm`, `mm`, or `inches`), `Weight`, `MOQ`, reorderable multi-image gallery (`≥1` image), Excel/CSV bulk import & export, and `Active`-only public filtering.
- **Multi-User Buyer Org Architecture (`MOD-03`):** Even though MVP starts with a primary account owner per buyer company, `Companies` ↔ `Users` **must be modeled 1-to-many** in the database from Day 1 to support multi-user buyer organizations without schema rewrites.
- **RFQ, Custom Sourcing & Quotations (`MOD-04`):**
  - *RFQ:* Multi-product submission, target price & delivery date (optional), customization/packaging notes, reference uploads (`PDF`, `JPG`, `PNG`, `XLSX`, `DOCX`), internal editing, and full status/revision history.
  - *Custom Sourcing:* Reference image/drawing/spec upload, supplier candidate linking, supplier quote upload, and conversion into a formal RFQ or Quotation.
  - *Quotations:* Line-item selection/exclusion, quantity/MOQ/lead-time/Incoterms/currency overrides, draft editing, **quotation duplication**, expiry & withdrawal, version comparison, and buyer line-item comments/quantity confirmation.
- **VPS CRM Dashboard & Modules (`MOD-05`):**
  - *11 Filterable Dashboard KPIs:* Total Buyers, New Buyers, Total RFQs, Pending RFQs, Quotations Sent, Pending Quotations, Approved Quotations, Active Orders, Pending Production, Pending Inspection, Shipments Dispatched.
  - *15 CRM Navigation Sections:* Dashboard, Buyer Management (incl. data export & account manager assignment), Supplier Management (16 fields + multi-supplier quote comparison & preferred supplier selection), Product Management, RFQ Management, Quotation Management, Order Management, Merchandising, Quality Control, Logistics, Document Management, Website CMS, User Management, Reports, Settings.
- **P1 Operations Modules (`MOD-06`):**
  - *Merchandising:* Link buyer & reference product, drawings/specs, sample status, buyer approval, supplier communication log, and convert approved development into a catalogue product or order item.
  - *Quality Control:* Inspected quantity, defect logs, photos/reports, corrective actions, and inspection history.
  - *Logistics:* Destination, estimated/actual dispatch dates, carrier/freight forwarder, tracking #, and storage/retrieval for 7 export document types (`Commercial Invoice`, `Packing List`, `Bill of Lading`, `Air Waybill`, `Certificate of Origin`, `Inspection Certificate`, `Other`).

---

## 4. User Roles, RBAC & Confidentiality Matrix

### 4.1 Confidentiality & Access Boundary Diagram

[![Figure 4: RBAC & Supplier Confidentiality Boundary](./docs/diagrams/04-rbac-confidentiality.png)](./docs/diagrams/04-rbac-confidentiality.png)  
*Figure 4: Role-based access boundary isolating supplier identity, vendor quotes, source prices, and margins from buyer-facing APIs.*

### 4.2 Role Permission Scope

| Role | Scope & Permitted Modules | Restricted Data |
| :--- | :--- | :--- |
| **Super Administrator** | Full system access, role/permission management, 2FA, settings, audit logs | None |
| **Administrator** | Website CMS, catalogue, CRM, buyers, suppliers, operational management | Restricted system security config as configured |
| **Sales Manager** | Buyers, enquiries, RFQs, quotations, customer communications | Restricted supplier source cost unless authorized |
| **Merchandiser** | Product development records, sample tracking, supplier follow-ups, order progress | Unassigned financial/admin controls |
| **Procurement Manager** | Supplier database, supplier quotations, sourcing cost comparison, custom sourcing | Admin user/CMS settings |
| **Quality Control Staff** | QC inspection records, defect logs, inspection photos/reports, corrective actions | Commercial margins, CMS, user admin |
| **Logistics Staff** | Shipment records, carriers, dispatch dates, export document uploads | Commercial margins, supplier costs |
| **Buyer** | Own company profile, saved products, own RFQs, issued quotations, confirmed orders, authorized docs | **All** supplier identities/contacts/quotes, source costs, VPS margins, internal remarks, other buyers' data |
| **Supplier** | **No system access in MVP** (reserved for Phase 7 Supplier Portal) | Entire platform |

---

## 5. Core Entity Model & Lifecycle Workflows

### 5.1 Centralized Database Entities (23 Principal Entities)

[![Figure 5: Centralized Database Entity-Relationship Diagram](./docs/diagrams/05-database-erd.png)](./docs/diagrams/05-database-erd.png)  
*Figure 5: Core relational schema connecting users, companies, suppliers, catalogue, RFQs, versioned quotations, orders, QC, shipments, CMS, and audit logs.*

### 5.2 Core Transactional State Machines

#### RFQ Lifecycle (`MOD-04`)

[![Figure 6: RFQ Lifecycle State Machine](./docs/diagrams/06-rfq-lifecycle.png)](./docs/diagrams/06-rfq-lifecycle.png)  
*Figure 6: Eleven-state RFQ workflow from draft creation through supplier enquiry, quotation negotiation, order conversion, and closure.*

#### Quotation & Commercial Control Lifecycle (`MOD-04`)

[![Figure 7: Quotation & Revision Lifecycle](./docs/diagrams/07-quotation-lifecycle.png)](./docs/diagrams/07-quotation-lifecycle.png)  
*Figure 7: Quotation states supporting internal approval, buyer viewing, line-item partial/full acceptance, versioned revisions, expiry, and withdrawal.*

#### Order Execution & Buyer-Visible Milestones (`MOD-06`)

[![Figure 8: Order Execution & Milestone Pipeline](./docs/diagrams/08-order-lifecycle.png)](./docs/diagrams/08-order-lifecycle.png)  
*Figure 8: Fifteen-state order execution workflow (`*` denotes the 8 buyer-visible portal milestones).*

### 5.3 All Entity Status Lifecycles

| Entity | Allowed Statuses |
| :--- | :--- |
| **Product** | `Draft` → `Under Review` → `Active` (public) / `Inactive` / `Discontinued` |
| **RFQ** | `Draft` → `Submitted` → `Under Review` → `Supplier Enquiry` → `Quotation Preparation` → `Quotation Sent` → `Revision Requested` / `Approved` / `Rejected` → `Converted` → `Closed` |
| **Custom Sourcing** | `Submitted` → `Under Review` → `Sourcing in Progress` → `Supplier Identified` → `Sample / Development` → `Quotation Preparation` → `Quotation Sent` → `Closed` |
| **Quotation** | `Draft` → `Pending Internal Approval` → `Sent` → `Viewed` → `Revision Requested` / `Partially Accepted` / `Accepted` / `Rejected` / `Expired` / `Withdrawn` |
| **Order** | `Pending Confirmation` → `Confirmed` → `Supplier Assigned` → `Production Pending` → `Production Started` → `Production In Progress` → `Production Completed` → `Quality Inspection` → `Inspection Passed` / `Rework Required` → `Packaging` → `Ready for Dispatch` → `Dispatched` → `Delivered` → `Closed` |
| **Development (P1)** | `New Requirement` → `Research` → `Supplier Identified` → `Development Started` → `Sample in Progress` → `Sample Submitted` → `Buyer Review` → `Approved` / `Rejected` / `On Hold` |
| **QC Inspection (P1)** | `Pending` → `Passed` / `Passed with Observations` / `Failed` / `Reinspection Required` |

---

## 6. Quotation PDF, Notifications, CMS, Legal & SEO Specifications

### 6.1 Quotation Sheet PDF Specification
- **Header & Commercial Block:** VPS company details, Buyer details, RFQ #, Quotation #, Date, Validity, Incoterms & delivery conditions, Payment terms, Packaging conditions, General remarks.
- **12 Line-Item Columns:** `Sr. No.` | `Product Image` | `VPS SKU` | `Product Description` | `Material` | `Dimensions` | `Quantity` | `MOQ` | `Unit Price` | `Currency` | `Lead Time` | `Remarks`.

### 6.2 Automated Notification Matrix (11 MVP Triggers — Email + In-Platform, Editable Templates)
1. Buyer registration → **Buyer** (Welcome email)
2. Buyer registration → **Admin** (New buyer alert)
3. RFQ submitted → **VPS team** (New RFQ notification)
4. RFQ assigned → **Employee** (Assignment notification)
5. Quotation sent → **Buyer** (Quotation available)
6. Revision requested → **VPS employee** (Revision alert)
7. Quotation expiring → **Buyer** (Expiry reminder)
8. Quotation approved → **VPS team** (Approval notification)
9. Order confirmed → **Buyer** (Order confirmation)
10. Order milestone updated → **Buyer** (Progress notification)
11. Custom sourcing submitted → **VPS team** (New request alert)

### 6.3 Website CMS, Legal/IP, Privacy & SEO Controls
- **CMS:** No-code page/section/banner/menu/footer/blog editor with **draft preview before publishing**.
- **10 Mandatory Legal Pages:** Terms & Conditions, Privacy Policy, Cookie Policy, Product Catalogue Disclaimer, Intellectual Property Policy, Copyright/IP Complaint Policy, RFQ & Quotation Terms, Order & Procurement Terms, Cancellation & Refund Policy, Supplier Terms.
- **IP Protection Workflow:** Public Product Catalogue Disclaimer + IP Complaint Submission Form (reference number, evidence upload, investigation notes, product suspension/removal) + Supplier IP Declarations. *(Final legal language subject to legal counsel review.)*
- **Privacy & Data Governance Controls:** Registration privacy consent, **cookie consent management**, strict role-based data access restrictions, secure file storage, **data retention & deletion procedures**, **privacy request management**, **data breach response procedures**, and applicable Indian & international privacy compliance.
- **SEO:** Editable meta titles/descriptions, SEO-friendly URLs, XML sitemap, `robots.txt`, canonical tags, image alt text, Open Graph, structured data, breadcrumbs, redirects, indexing controls, country-specific landing pages, GA4 & Google Search Console.

### 6.4 CMS Publishing & IP Complaint Governance Flow

[![Figure 9: CMS Publishing & IP Complaint Governance Flow](./docs/diagrams/09-cms-and-ip-workflow.png)](./docs/diagrams/09-cms-and-ip-workflow.png)  
*Figure 9: Pre-publish CMS preview gate and IP complaint review workflow enabling listing suspension or closure.*

---

## 7. Technical Stack, Security & Performance Targets

### 7.1 Recommended Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js / React | Responsive SSR corporate site, catalogue, buyer portal, CRM UI |
| **Backend** | Node.js / NestJS | Modular REST API, RBAC, business logic, audit logging |
| **Database** | PostgreSQL | Centralized relational storage with indexing & backups |
| **Storage** | AWS S3 / Cloudinary | Scalable product images, RFQ attachments & export documents |
| **PDF Engine** | Server-side PDF generator | Branded quotation sheets & product specification PDFs |
| **Email** | Transactional SMTP / Provider | Automated template-driven notifications |
| **Hosting & Ops** | AWS / Azure / Managed Cloud | HTTPS hosting, CDN, error & server monitoring, GA4 |

### 7.2 Security & Performance Benchmarks

| Category | Mandatory Controls & Targets |
| :--- | :--- |
| **Security** | HTTPS everywhere · Modern password hashing · RBAC · Secure sessions/tokens · CSRF/XSS/SQLi protection · Rate limiting & brute-force login lockout · File type/size validation (PDF, JPG, PNG, XLSX, DOCX) & malware scanning · Admin 2FA · Encryption in transit & at rest · Automated backups · Audit trail |
| **Performance** | Mobile responsive (Desktop, Laptop, Tablet, Android, iOS) · Core Web Vitals · Public page **LCP ≤ 2.5s** · Ordinary API **p95 ≤ 500ms** · Image optimization + CDN · Database indexing · Error monitoring |
| **Browsers** | Latest Chrome, Edge, Firefox, Safari, Mobile Chrome, Mobile Safari |

### 7.3 Integrations Roadmap (10 External Integrations)

| Priority | Integrations & Purpose |
| :--- | :--- |
| **MVP (P0)** | Transactional Email (notifications) · Google Analytics 4 (analytics) · Google Search Console (SEO) · Cloud Storage (images & docs) · Server-Side PDF Generation (quotations & spec sheets) |
| **Phase 2 (P1)** | WhatsApp Business (buyer communication) · Accounting Software (financial management) |
| **Future (P2)** | ERP (enterprise sync) · Shipping APIs (live carrier tracking) · CRM Marketing Tools (lead nurturing) |

---

## 8. Phased Delivery Roadmap & Work Breakdown

[![Figure 10: Phased Delivery Roadmap](./docs/diagrams/10-delivery-roadmap.png)](./docs/diagrams/10-delivery-roadmap.png)  
*Figure 10: Eight-phase delivery sequence spanning MVP (P0 Phases 1–5), Phase 2 Operations (P1 Phase 6), and Future Enhancements (P2 Phases 7–8).*

> *Note: Phases 1–5 deliver the complete P0 MVP buyer journey (`Catalogue → RFQ → Quotation → Controlled Order`) before Phase 2 (P1) and Future (P2) expansions.*

### Phase-by-Phase Execution Plan

| Phase | Priority | Work Packages & Key Outputs |
| :--- | :---: | :--- |
| **Phase 1** | **MVP (P0)** | Cloud/DB setup, UI/UX design sign-off, CMS engine with preview, 14 public pages, SEO foundation, legal pages & IP complaint flow, Product Catalogue & Admin CRUD + CSV bulk import/export. |
| **Phase 2** | **MVP (P0)** | Buyer registration & verification, secure auth & session management, Buyer Portal dashboard, product shortlist/comparison, multi-product RFQ workflow (`RFQ-#`), Custom Sourcing Request module, file upload security. |
| **Phase 3** | **MVP (P0)** | Internal quotation builder from RFQs, versioned quotation revisions, 12-column server-side PDF generator, buyer line-item approve/reject/revision UI, expiry tracking, mandatory commercial control gate. |
| **Phase 4** | **MVP (P0)** | VPS CRM 11-KPI dashboard, Buyer CRM, Supplier Database & Supplier Quotation comparison (strictly restricted), RBAC permissions matrix, Admin 2FA, Audit/Activity logging, Email + In-App notification engine. |
| **Phase 5** | **MVP (P0)** | Order creation from confirmed commercial approvals, 15 order statuses & 8 buyer-visible milestones, Document vault, full acceptance testing (`AC-01`–`AC-20`), security/performance hardening, deployment, training & handover. |
| **Phase 6** | **Phase 2 (P1)** | Merchandising & Product Development tracking, Quality Control inspection module & defect/corrective-action logs, Logistics & Shipment management with 7 export document types, WhatsApp Business & Accounting integrations. |
| **Phase 7–8** | **Future (P2)** | Dedicated Supplier Portal, live shipping APIs, ERP integration, marketing CRM tools, AI product matching/quotation prep, multi-language support, advanced analytics. |

---

## 9. Scope Boundaries: Excluded from Initial MVP

To safeguard MVP velocity, the following are **explicitly excluded from MVP** (while keeping architecture extensible):
- Online payment gateway & automatic checkout · Retail shopping cart · Automated supplier bidding · Supplier login portal · Automatic freight or customs duty calculation · Live carrier API integrations · Multi-language translations · AI product matching or AI quotation prep · Advanced accounting/ERP · Automatic export documentation filing.

---

## 10. Testing, Acceptance Criteria & Project Deliverables

### 10.1 Acceptance Test Matrix (`AC-01` – `AC-20`)

| ID | Test Case | Expected Result |
| :--- | :--- | :--- |
| `AC-01` | Open website | Public website loads across desktop & mobile |
| `AC-02` | Browse catalogue | Only `Active` products render |
| `AC-03` | Search product | Keyword search returns relevant products |
| `AC-04` | Filter products | Category, subcategory, material, finish & colour filters work |
| `AC-05` | Add multiple products to RFQ | Selected items & quantities persist |
| `AC-06` | Submit RFQ | Unique RFQ number generated & stored |
| `AC-07` | Receive RFQ in CRM | Accurate RFQ record appears in CRM |
| `AC-08` | Assign RFQ | Assigned employee receives notification |
| `AC-09` | Create quotation | Quotation links cleanly to source RFQ |
| `AC-10` | Generate PDF | 12-column branded quotation PDF generated |
| `AC-11` | Send quotation | Buyer notified of available quotation |
| `AC-12` | Approve selected products | Line-item approvals/rejections recorded |
| `AC-13` | Request revision | New quotation version created with history |
| `AC-14` | Confirm order | Order created **only** after internal commercial confirmation |
| `AC-15` | Update order milestone | Buyer sees authorized milestone progress |
| `AC-16` | Supplier privacy | Buyers **cannot** access supplier info, source costs, or margins |
| `AC-17` | Upload documents | Files validated, stored securely & access-controlled |
| `AC-18` | Update product catalogue | Admin updates reflect immediately on public site |
| `AC-19` | Role permissions | Unauthorized actions blocked across all 9 roles |
| `AC-20` | Mobile testing | Core flows function on Android & iOS viewports |

**Mandatory Testing Types:** Functional · UI/UX · Responsive · Cross-browser · API · Security · RBAC/Permission · Database · RFQ & Quotation workflow · PDF validation · Backup & recovery · UAT.

### 10.2 Project Deliverables (22 Items)
1. Approved UI/UX design · 2. Responsive public website · 3. Product catalogue system · 4. Buyer registration & auth · 5. Buyer portal · 6. RFQ management system · 7. Quotation management system · 8. PDF quotation generator · 9. Custom VPS CRM · 10. Supplier management · 11. Order management · 12. Admin dashboard · 13. Website CMS · 14. Email notification integration · 15. Legal policy pages · 16. SEO implementation · 17. Database & API documentation · 18. Security & performance testing · 19. Deployment & hosting configuration · 20. Source code & deployment docs · 21. Administrator training · 22. Post-launch support & bug-fix warranty.

---

## 11. Assumptions, Client Dependencies & Completion Criteria

### Required Inputs from VPS (14 Dependencies)
1. Official logo & brand assets · 2. Approved company profile · 3. Registered business address & contacts · 4. Initial product catalogue (images & specs) · 5. Category/subcategory taxonomy · 6. Internal supplier data · 7. Quotation sheet format & commercial terms · 8. Buyer registration rules · 9. Counsel-approved legal policies · 10. Domain & hosting account · 11. Email service & sender domain · 12. Authorized employee list & roles · 13. Approved website design/copy · 14. Sample RFQs, quotations & order docs for UAT. *(All unfinalized parameters must be configurable via admin settings, never hardcoded.)*

### Definition of Project Completion
The project is complete when all approved pages, CMS, catalogue, buyer portal, multi-product RFQ, CRM, versioned quotations + PDFs, line-item approvals, commercially controlled order conversion, supplier confidentiality rules, automated notifications, legal pages, all `AC-01`–`AC-20` tests pass, and full source code, technical documentation, and admin ownership are handed over to Variant Products Sourcing Inc.
