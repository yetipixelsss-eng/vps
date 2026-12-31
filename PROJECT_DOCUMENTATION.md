# VPS Project Documentation

This is the repository's consolidated implementation and requirements reference. Implementation statements are checked against the current frontend, backend, migrations, tests, and deployment configuration. Requirements and targets are labelled separately from verified implementation. The repository does not establish the state of any external production service.

### Contents

1. [Project Overview](#section-1)
2. [Functional Requirements](#section-2)
3. [System Architecture](#section-3)
4. [Database & API Design](#section-4)
5. [Security & Integrations](#section-5)
6. [Development & Testing](#section-6)
7. [Deployment & Operations](#section-7)
8. [Project Status & Roadmap](#section-8)

<a id="section-1"></a>
## 1. Project Overview

### Purpose and business model

Variant Products Sourcing (VPS) is a business-to-business sourcing and procurement platform for international buyers sourcing products from India. It combines a public company site and product catalogue with buyer workspaces and internal sourcing/operations tools. The commercial flow is enquiry-led: catalogue discovery, request for quotation (RFQ) or custom sourcing, staff quotation, buyer response, controlled order creation, and order progress updates.

This is not a consumer e-commerce store. The implemented API has no retail cart, online checkout, or payment gateway.

### Objectives

- Keep public discovery, buyer activity, and VPS staff workflows on one application and relational data platform.
- Support multiple users associated with a buyer company.
- Keep supplier identity, source prices, supplier quotations, internal remarks, and VPS margins out of buyer-facing data.
- Preserve a traceable RFQ-to-quotation-to-order workflow and require internal commercial checks before order creation.
- Manage catalogue, CMS, buyer/supplier records, notifications, and operational work in the same backend.

### Scope and requirement status

| Area | Requirement / current scope |
| --- | --- |
| Public site | Responsive public pages, catalogue discovery, product details, company information, contact and sourcing enquiry. The exact requested public sitemap is listed in Section 2; code presence does not imply every piece of content is approved. |
| Buyer work | Registration and verification, company profile, saved products, multi-item RFQs, custom sourcing, quotation responses, and buyer-visible order information. |
| VPS staff work | Buyer/supplier CRM, catalogue management, RFQ and quotation operations, order management, CMS, account administration, and product development, inspection, and shipment records. |
| Commercial model | B2B negotiated sourcing. Buyer quotation approval alone is not an order or purchase order. |
| Performance targets | The original requirements set public-page LCP at or below 2.5 seconds and ordinary API p95 latency at or below 500 ms. These are targets, not verified production measurements. |

Payment processing, retail shopping, live carrier/duty calculations, AI-assisted sourcing, multilingual content, ERP/accounting integrations, and supplier-side quotation/order workflows are not implemented as platform capabilities in the reviewed source.

<a id="section-2"></a>
## 2. Functional Requirements

### Modules and user-facing capabilities

The following describes behavior present in the current repository. Content completeness, business acceptance, and production availability are separate checks.

| Module | Current implementation |
| --- | --- |
| Public site and CMS | React pages render public content; the API supports published CMS pages and menus, JSON page content, previews and publishing, redirects, sitemap and robots responses, contact enquiries, and IP complaints. |
| Catalogue | Public category/product reads, search/filter/sort, comparison, product detail and specification PDF; staff category/product maintenance, image handling, and CSV import/export. The schema stores unique VPS SKU, dimensions, weight, MOQ, and product images; dimension units are `cm`, `mm`, or `inches`. Public reads exclude internal supplier-cost fields and select active products. The browser resizes product images to a maximum 2,000-pixel dimension and compresses them as WebP. CSV import normalizes header/SKU/category/status casing, rejects invalid categories/statuses, links matching Cloudinary product images by SKU, and reports missing images. |
| Buyer workspace | Buyer profile and saved products; buyer-scoped RFQ and custom-sourcing submissions; quotation viewing and line-item response; buyer-authorized order milestones and documents. |
| Supplier management | Internal supplier records and supplier quotation data. A supplier login can access its own linked profile and linked products only; supplier-side quote entry and order workflows are not exposed as a supplier portal. |
| Sourcing and quotations | RFQ assignment/status, custom-sourcing records and conversion, quotation creation, versioning, send/withdraw/revise/duplicate, buyer responses, and PDF output. |
| Orders and operations | Order conversion and status/milestone updates; order documents; development records; inspections; shipments. These modules exist in source; their complete operational lifecycle has not been signed off against staging. |
| Administration | User and role administration, audit-log reads/export, system settings, notifications, and email-template management. |
| Files | Upload, public asset serving, and access-controlled private downloads/signed URLs. Product/CMS images and private procurement documents use separate storage policies. |

### Roles and access boundaries

The canonical role codes are defined in `backend/src/common/constants/roles.enum.ts`.

| Role | Main intended/observed scope |
| --- | --- |
| `super_admin` | Platform-wide administration, access management, and internal workflows. |
| `admin` | Administrative and internal operational workflows; Super Admin-specific role protections still apply. |
| `sales_manager` | Buyer CRM, enquiries, RFQ/quotation work, and selected order operations. |
| `merchandiser` | Catalogue and development work, with selected supplier, inspection, shipment, and order access. |
| `procurement_manager` | Supplier and supplier-quotation management, sourcing, and related catalogue/RFQ/quotation work. |
| `qc_staff` | Inspection work and selected order access. |
| `logistics_staff` | Shipment work and selected order access. |
| `buyer` | Own buyer company profile, saved products, RFQs, quotations, orders, and authorized documents. Services scope buyer records to the authenticated company/user. |
| `supplier` | Own linked supplier profile and products only. Supplier access is allowed only on routes explicitly decorated for the supplier role. |

Route-level permissions are defined by controller `@Public()` and `@Roles(...)` metadata, enforced by the global JWT and roles guards. This table is a summary, not a substitute for checking each controller. The roles guard allows an authenticated non-supplier through a route with no role metadata; it rejects supplier access to such a route.

### Critical business rules

1. **Supplier confidentiality:** Buyer APIs and buyer-facing documents must not disclose supplier names/contacts, supplier quotes, source costs, internal remarks, or VPS margins. A buyer may see public product information and its own sourcing transactions.
2. **Commercial order gate:** A quotation must be `Accepted` or `Partially Accepted`; order confirmation requires a buyer PO reference and explicit confirmation of commercial terms and supplier availability. Buyer approval does not automatically create an order. The service performs the conversion transactionally.
3. **Company isolation:** Buyer reads and updates must remain scoped to that buyer's own company and records.
4. **Account checks:** Buyer email verification and approval/active status are checked before login; supplier accounts must link to an active supplier record.
5. **Public catalogue:** Public product responses are limited to active public listings and must omit internal sourcing data.
6. **Configurable commercial settings:** Defaults such as currency and quotation validity are seeded into `system_settings`; they are not proof that all business terms have been finalized.

Quotation records support commercial terms including MOQ, lead time, Incoterms, payment terms, and validity. Supplier quotes and VPS margin remain internal; buyer quotation responses are scoped to the buyer's own transaction.

CMS publishing and IP complaint handling are managed separately from the commercial workflow: staff can preview/publish or unpublish CMS pages; an IP complaint is recorded for review and can be resolved or lead to product suspension through the complaint-management route.

### Requested public-site scope

```mermaid
flowchart LR
  Draft["CMS draft"] --> Preview["Staff preview"]
  Preview --> Publish["Publish page"]
  Publish --> PublicPage["Published public page"]
  PublicPage --> Unpublish["Unpublish page"]
  Unpublish --> Draft
  Complaint["Public IP complaint"] --> Review["Staff reviews and updates complaint"]
  Review --> Decision{"Complaint status"}
  Decision --> Suspended["Product Suspended"]
  Decision --> Resolved["Resolved"]
  Decision --> Rejected["Rejected"]
```

The original project requirements identify 14 public page groups: home, about, services, catalogue, product details, categories, sourcing process, manufacturing network, custom sourcing, contact, registration, login, legal/IP pages, and insights/blog. They also specify a branded 12-column quotation PDF. The repository has React public-site page components and PDF endpoints, but code presence does not verify that all page content, legal copy, or the requested PDF layout are complete.

The baseline seed creates eight categories: Home Décor, Furniture, Home Textiles & Furnishings, Lighting, Kitchen & Tabletop, Decorative Objects, Gifts & Accessories, and Other. It also seeds ten legal page entries: Terms and Conditions, Privacy Policy, Cookie Policy, Product Catalogue Disclaimer, Intellectual Property Policy, Copyright/IP Complaint Policy, RFQ and Quotation Terms, Order and Procurement Terms, Cancellation and Refund Policy, and Supplier Terms. The seeded legal copy explicitly requires counsel review; it is not legal approval.

<a id="section-3"></a>
## 3. System Architecture

### Components and request flow

The frontend is a React 19/Vite single-page application. The backend is a modular NestJS REST API. Backend services use PostgreSQL through `pg`; Supabase is a possible PostgreSQL host, not a frontend Supabase SDK/Data API layer. Redis is an optional cache. Cloudinary provides configured media/file storage, with local storage used for development when Cloudinary is not configured. Transactional mail is sent through the configured SMTP integration.

```mermaid
flowchart LR
  subgraph Browser["Browser"]
    UI["React 19 + Vite SPA"]
  end
  subgraph API["NestJS REST API"]
    HTTP["Bootstrap: CORS, Helmet, validation, throttling"]
    Guards["JWT authentication and role guards"]
    Modules["Auth, buyers, catalogue, CMS, RFQs, quotations, orders, suppliers, operations, users"]
    Core["Database, cache, storage, mail, audit"]
    HTTP --> Guards --> Modules --> Core
  end
  UI -->|"JSON API /api/v1"| HTTP
  Core -->|"pg connection pool"| PG[("PostgreSQL")]
  Core -. optional .-> Redis[("Redis cache")]
  Core --> Cloudinary["Cloudinary storage"]
  Core -. configured SMTP .-> Mail["Email provider"]
```

In local development, Vite serves on port 3000 and proxies `/api/v1` to `http://localhost:4000`. The backend defaults to port 4000 and API prefix `api/v1`. The frontend can instead use `VITE_API_BASE_URL` for a separately hosted API.

### Backend modules

The root `AppModule` registers global request throttling, JWT authentication, role authorization, workspace caching, and shared infrastructure. Business modules are `auth`, `buyers`, `catalogue`, `cms`, `health`, `operations`, `orders`, `quotations`, `rfqs`, `suppliers`, `system-settings`, and `users`. Shared core modules are `audit`, `cache`, `cloudinary`, `database`, `mail`, and `storage`.

Controllers define HTTP routes and DTOs; services contain workflow logic and parameterized SQL. The API uses a shared PostgreSQL pool rather than an ORM. Important entry points are `backend/src/app.module.ts`, `backend/src/main.ts`, and `backend/src/core/database/database.service.ts`.

### Main business workflow

```mermaid
sequenceDiagram
  actor Buyer
  participant Web as React/Vite frontend
  participant API as NestJS API
  participant DB as PostgreSQL
  actor Staff as VPS staff
  Buyer->>Web: Browse public catalogue
  Web->>API: Read categories and active products
  API->>DB: Query public catalogue data
  Buyer->>Web: Submit RFQ or custom sourcing request
  Web->>API: Authenticated request
  API->>DB: Persist buyer-scoped request
  Staff->>API: Review request and prepare quotation
  API->>DB: Store quotation and versioned items
  API-->>Buyer: Notify and expose buyer-authorized quotation
  Buyer->>API: Approve, reject, or request revision by item
  Staff->>API: Confirm commercial terms, supplier availability, and buyer PO
  API->>DB: Transactionally create order after gate checks
  Staff->>API: Update order milestones and documents
  API-->>Buyer: Return buyer-visible order information
```

This diagram summarizes the flow; endpoints, current constraints, and authorization remain defined by controllers, DTOs, services, and migrations.

### Workflow branches

The flow below captures the implemented RFQ/quotation/order path without asserting a complete set of allowed status transitions. Exact status values and validations remain in the DTOs, services, and migration constraints.

```mermaid
flowchart TD
  RFQ["Buyer submits RFQ or custom sourcing"] --> Review["Staff reviews and sources"]
  Review --> Quote["Staff creates quotation version"]
  Quote --> Sent["Quotation sent to buyer"]
  Sent --> Decision{"Buyer line-item response"}
  Decision -->|"Revision requested"| Revised["Staff prepares a new version"]
  Revised --> Sent
  Decision -->|"Rejected"| Rejected["Rejection recorded"]
  Decision -->|"Accepted or partially accepted"| Gate{"Internal commercial gate"}
  Gate -->|"Checks or buyer PO incomplete"| Hold["No order created"]
  Gate -->|"Terms, availability, and buyer PO confirmed"| Order["Order created transactionally"]
  Order --> Fulfilment["Staff updates order, inspection, shipment, and document records"]
  Fulfilment --> BuyerView["Buyer sees authorized milestones and documents"]
```

### Frontend structure

Frontend code is separated into public-site, authentication, and workspace features, with a shared API client. The client sends bearer access tokens and refreshes sessions through the API. Workspace resource metadata maps staff/buyer/supplier pages to API routes. Frontend role-based navigation is a usability boundary; backend guards and record scoping are authoritative.

<a id="section-4"></a>
## 4. Database & API Design

### PostgreSQL schema

The schema is managed by ordered SQL files in `backend/supabase/migrations/`; the `supabase` directory name does not mean the application uses the Supabase JavaScript client. Migrations `001`–`011` define and evolve the following tables:

| Domain | Tables |
| --- | --- |
| Migration tracking and settings | `schema_migrations`, `system_settings` |
| Accounts, RBAC, and audit | `roles`, `companies`, `users`, `user_sessions`, `activity_logs` |
| Catalogue and suppliers | `categories`, `suppliers`, `products`, `product_images`, `supplier_quotations`, `buyer_saved_products` |
| Sourcing and transactions | `rfqs`, `rfq_items`, `rfq_status_history`, `custom_sourcing_requests`, `quotations`, `quotation_versions`, `quotation_items`, `orders`, `order_items`, `order_milestones`, `documents` |
| CMS, notifications, and operations | `cms_pages`, `cms_menus`, `seo_redirects`, `ip_complaints`, `contact_enquiries`, `email_templates`, `notifications`, `development_records`, `inspections`, `shipments` |
| Document-number sequencing | `document_number_counters` |

Migration 006 adds pending TOTP setup storage; 007 adds email-verification expiry; 008 seeds workflow email templates; 009 adds atomic document-number counters; 010 enables row-level security on application tables; 011 links supplier users to supplier records.

Key relationships are shown below. This is a relationship overview, not a replacement for full column types, indexes, or constraints in the SQL migrations.

```mermaid
erDiagram
  ROLES ||--o{ USERS : assigns
  COMPANIES o|--o{ USERS : employs
  SUPPLIERS o|--o{ USERS : links_supplier_users
  USERS o|--o{ COMPANIES : manages
  USERS ||--o{ USER_SESSIONS : authenticates
  USERS o|--o{ ACTIVITY_LOGS : acts
  CATEGORIES o|--o{ CATEGORIES : parent_category
  CATEGORIES ||--o{ PRODUCTS : classifies
  SUPPLIERS o|--o{ PRODUCTS : supplies
  PRODUCTS ||--o{ PRODUCT_IMAGES : has
  PRODUCTS ||--o{ SUPPLIER_QUOTATIONS : receives
  SUPPLIERS ||--o{ SUPPLIER_QUOTATIONS : submits
  COMPANIES ||--o{ BUYER_SAVED_PRODUCTS : saves
  USERS ||--o{ BUYER_SAVED_PRODUCTS : saves
  PRODUCTS ||--o{ BUYER_SAVED_PRODUCTS : saved_as
  COMPANIES ||--o{ RFQS : submits
  USERS ||--o{ RFQS : submits
  RFQS ||--o{ RFQ_ITEMS : contains
  PRODUCTS ||--o{ RFQ_ITEMS : requested_product
  RFQS ||--o{ RFQ_STATUS_HISTORY : records
  COMPANIES ||--o{ CUSTOM_SOURCING_REQUESTS : submits
  USERS ||--o{ CUSTOM_SOURCING_REQUESTS : submits
  RFQS ||--o{ QUOTATIONS : may_generate
  CUSTOM_SOURCING_REQUESTS o|--o{ QUOTATIONS : may_generate
  COMPANIES ||--o{ QUOTATIONS : receives
  QUOTATIONS ||--o{ QUOTATION_VERSIONS : versions
  QUOTATION_VERSIONS ||--o{ QUOTATION_ITEMS : contains
  QUOTATIONS ||--o{ ORDERS : may_convert_to
  COMPANIES ||--o{ ORDERS : places
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS ||--o{ ORDER_MILESTONES : tracks
  ORDERS ||--o{ INSPECTIONS : inspected_by
  ORDERS ||--o{ SHIPMENTS : ships
  COMPANIES o|--o{ DEVELOPMENT_RECORDS : requests
  PRODUCTS o|--o{ DEVELOPMENT_RECORDS : references
  SUPPLIERS o|--o{ DEVELOPMENT_RECORDS : assigned_supplier
  USERS ||--o{ NOTIFICATIONS : receives
```

`documents` uses an entity type and entity ID to associate records with several business domains, so it is polymorphic rather than represented as a single foreign-key edge above. Other tables such as `rfq_status_history`, `activity_logs`, `email_templates`, `cms_pages`, `cms_menus`, `seo_redirects`, and `ip_complaints` are listed in the domain table and defined in migrations.

### Constraints and persistence behavior

- UUID primary keys and foreign keys connect users, companies, roles, suppliers, catalogue, and workflow records.
- Unique constraints protect role codes, user emails, category slugs, supplier codes, product SKU/slug, business document numbers, idempotency keys, and quotation version numbers.
- Database `CHECK` constraints constrain supported categories/statuses and enforce positive quantities/non-negative prices in key transaction records.
- Buyer saved products are unique per company/product. Deleting related dependent rows uses explicit cascade or `SET NULL` behavior where declared in migrations.
- Services use bind parameters for query values; multi-row changes such as refresh-token rotation and order confirmation run in database transactions.
- The migration runner sorts SQL filenames, tracks each in `schema_migrations`, applies each pending migration in a transaction, and sets a schema-scoped search path. `DATABASE_SCHEMA` defaults to `public`.
- Migration 010 enables RLS on the listed tables but defines no policies. Its comment expects a trusted privileged backend connection; verify deployed database role grants and RLS behavior. Do not treat API authorization as proof of database-role configuration.

Database `CHECK` constraints define these workflow values:

| Record | Allowed values |
| --- | --- |
| RFQ | `Draft`, `Submitted`, `Under Review`, `Supplier Enquiry`, `Quotation Preparation`, `Quotation Sent`, `Revision Requested`, `Approved`, `Rejected`, `Converted`, `Closed` |
| Custom sourcing | `Submitted`, `Under Review`, `Sourcing in Progress`, `Supplier Identified`, `Sample / Development`, `Quotation Preparation`, `Quotation Sent`, `Closed` |
| Quotation | `Draft`, `Pending Internal Approval`, `Sent`, `Viewed`, `Revision Requested`, `Partially Accepted`, `Accepted`, `Rejected`, `Expired`, `Withdrawn` |
| Quotation item decision | `Pending`, `Approved`, `Rejected`, `Revision Requested` |
| Order | `Pending Confirmation`, `Confirmed`, `Supplier Assigned`, `Production Pending`, `Production Started`, `Production In Progress`, `Production Completed`, `Quality Inspection`, `Inspection Passed`, `Rework Required`, `Packaging`, `Ready for Dispatch`, `Dispatched`, `Delivered`, `Closed` |
| Product development | `New Requirement`, `Research`, `Supplier Identified`, `Development Started`, `Sample in Progress`, `Sample Submitted`, `Buyer Review`, `Approved`, `Rejected`, `On Hold` |
| Inspection outcome | `Pending`, `Passed`, `Passed with Observations`, `Failed`, `Reinspection Required` |
| Shipment | `Pending`, `Booked`, `Dispatched`, `In Transit`, `Arrived`, `Delivered` |
| IP complaint | `Submitted`, `Under Investigation`, `Product Suspended`, `Resolved`, `Rejected` |

Order milestones are generic records with an `is_buyer_visible` flag; the database does not enforce the original requirement's fixed set of eight buyer milestones or a complete status-transition graph. The original order diagram marked these eight labels as buyer-visible: `Confirmed`, `Production Started`, `Production Done`, `QC Passed`, `Packaging`, `Ready to Dispatch`, `Dispatched`, and `Delivered`. Some differ from database status names such as `Production Completed`, `Inspection Passed`, and `Ready for Dispatch`; confirm the agreed buyer-facing labels during UAT.

### API conventions and route groups

The default prefix is `/api/v1` (`API_PREFIX` can change it). Swagger/OpenAPI is mounted at `/api/docs` outside production. `main.ts` enables Helmet, a configured CORS origin, request throttling, a global validation pipe (`whitelist`, `forbidNonWhitelisted`, and `transform`), an exception filter, and request logging. DTOs and controller decorators define the request contract and role requirements.

| Route group | Implemented route examples and purpose |
| --- | --- |
| Health | `GET /health` checks API/database health. |
| Authentication | `POST /auth/register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`, `/2fa/*`; authenticated profile and session routes under `/auth`. |
| Buyers | `/buyers/me/profile`, `/buyers/me/saved-products`, internal buyer CRM and export routes. |
| Catalogue | Public `/catalogue/categories`, `/catalogue/products`, `/catalogue/products/compare`, product detail/spec-PDF; staff routes under `/catalogue/admin/products*`. |
| Suppliers | Staff routes under `/suppliers`; supplier self-service routes `/suppliers/me/profile` and `/suppliers/me/products`; internal supplier quote routes under `/suppliers/products/:productId/quotes`. |
| RFQs | Buyer `/rfqs`, `/rfqs/my`, `/rfqs/custom-sourcing*`; internal assignment, status, queue, and conversion routes under `/rfqs`. |
| Quotations | `/quotations/my*` for buyer views/responses; staff create, read, send, withdraw, revise, duplicate, and PDF routes under `/quotations`. |
| Orders | `/orders/my*` for buyer views; staff confirmation from quotation, order reads, status updates, and document association under `/orders`. |
| CMS | Public `/cms/pages*`, `/cms/menus`, `/cms/sitemap.xml`, `/cms/robots.txt`, contact and IP complaints; administration under `/cms/admin/*`. |
| Operations | Dashboard, development, inspection, and shipment routes under `/operations`. |
| Administration | `/users`, `/system-settings`, audit-log routes under `/users`, and notification/template routes under `/notifications`. |
| Files | `/storage/upload`, `/storage/signed-url`, `/storage/download`, and public assets under `/storage/public/*`. |

All paths above are relative to the API prefix. Specific request fields, response shapes, and per-route roles are defined in `backend/src/modules/**/dto/` and controller files; the route list is intentionally not an independent duplicate DTO specification.

### Data flow and API boundaries

The browser calls the Nest API; the backend validates and authorizes requests, services apply user/company scoping and workflow rules, and SQL persists application state. The browser does not connect directly to PostgreSQL/Supabase. File bytes are handled by the storage service; database records hold business associations/metadata where domain endpoints create them.

<a id="section-5"></a>
## 5. Security & Integrations

### Authentication and authorization

- JWT access tokens are signed using `JWT_ACCESS_SECRET`; the default access lifetime is 15 minutes. Random refresh tokens are stored as SHA-256 hashes in `user_sessions`, rotated on refresh, and have a default seven-day lifetime. Refresh-token reuse revokes sessions.
- The JWT strategy reloads current user, company, role, active/approval status, and supplier-link status from PostgreSQL for protected requests.
- Admin/Super Admin accounts can enroll in TOTP-based 2FA. A configured `TOTP_ENCRYPTION_KEY` is preferred; current code can fall back to the JWT access secret if it is absent.
- Five failed password or TOTP attempts trigger a five-minute account lock by default (`MAX_LOGIN_ATTEMPTS`, `LOCKOUT_MINUTES`); an expired lock resets the next failure batch.
- The frontend signs an inactive workspace session out after 20 minutes in that browser tab. This is a client-side idle behavior, not a server-enforced idle-token expiry.
- Frontend access and refresh tokens are stored in JavaScript-readable `sessionStorage`, not HttpOnly cookies. Refresh-token revocation does not immediately invalidate an already-issued access token; access tokens remain usable until expiry unless other checks reject the user.
- Global request throttling defaults to a 120-request limit per 60-second window, with tighter route-level limits for selected authentication endpoints.

### Data and upload protections

- Public catalogue serializers omit supplier and internal cost data; buyer services scope data to the buyer's company.
- Buyer quotation details and PDF downloads are company-scoped; Draft quotations are not available through buyer-facing detail or PDF access.
- Upload policy separates public folders (`products`, `cms`) from private procurement/document folders. The service enforces role/folder policy, allowed file extensions, content signatures, and a maximum upload size (default 15 MB, configurable with `MAX_FILE_SIZE_MB`). Private download URLs are short-lived and authorization-checked.
- Cloudinary is mandatory in production configuration. When credentials are absent in development, storage uses the local upload directory (`LOCAL_UPLOAD_DIR`, default `./uploads`).
- No malware-scanning integration is established by the reviewed source.

```mermaid
flowchart LR
  Public["Unauthenticated public user"] --> PublicAPI["Public routes and published catalogue data"]
  Buyer["Buyer role"] --> BuyerAPI["Buyer-authorized routes"]
  BuyerAPI --> OwnCompany["Own company and transaction records"]
  Supplier["Supplier role"] --> SupplierAPI["Explicit supplier-role routes"]
  SupplierAPI --> OwnSupplier["Linked supplier profile and products"]
  Staff["Internal staff roles"] --> StaffAPI["Role-guarded CRM and operations"]
  StaffAPI --> InternalData["Supplier quotes, source costs, internal records"]
```

### Audit durability

Audit insert failures are logged and business operations may continue; audit-log persistence is not guaranteed when the audit write itself fails. Confirm whether any actions require a stronger transactional audit guarantee before production acceptance.

### Integrations

| Integration | Current use and configuration |
| --- | --- |
| PostgreSQL / Supabase | Required application database, accessed by NestJS through `pg` using `DATABASE_URL`. Supabase is a supported PostgreSQL host; application code does not use Supabase JS/Data APIs. |
| Redis | Optional shared cache. Category and authenticated workspace responses can use Redis; workspace keys are scoped to user, role, company, route, and query. Successful authenticated writes advance a shared cache generation. Bounded in-process caching remains the fallback. Production Redis URLs must use `rediss://`. |
| Cloudinary | Product/CMS images and private files/PDF outputs. All three Cloudinary variables must be configured together; production requires them. |
| SMTP | Optional transactional email. `MAIL_ENABLED` controls sending; the API also stores in-app notifications. Configure a real SMTP provider before enabling production email. |
| PDF generation | Backend endpoints generate quotation, product-specification, and audit-report PDFs. |

Google Analytics, Google Search Console, payment gateways, WhatsApp, carrier APIs, and accounting/ERP services are not configured in the reviewed repository.

<a id="section-6"></a>
## 6. Development & Testing

### Prerequisites and local startup

The repository has separate `backend/` and `frontend/` package manifests and no root `package.json`. The manifests do not pin a Node.js engine version. Use a supported Node.js/npm pair compatible with the lockfiles; Docker is optional except for local Redis or the isolated PostgreSQL connectivity test.

1. Configure the backend environment using `backend/.env.example`. Replace the database placeholder with a real development PostgreSQL connection and set a non-placeholder access secret before starting.
2. From `backend/`, install dependencies, apply migrations, then start the API:

   ```sh
   cd backend
   npm ci
   cp .env.example .env
   # Edit .env using local/development values; do not commit it.
   npm run db:migrate
   npm run start:dev
   ```

3. In a separate terminal, install and start the frontend:

   ```sh
   cd frontend
   npm ci
   cp .env.example .env
   npm run dev
   ```

The local Vite server defaults to `http://localhost:3000` and proxies `/api/v1` to the backend at `http://localhost:4000`. The frontend example sets `VITE_API_BASE_URL=/api/v1`.

### Environment variables

Do not place real secrets in documentation, source control, or `VITE_*` variables. The authoritative example is `backend/.env.example`; runtime validation is in `backend/src/config/env.config.ts`.

| Variable(s) | Purpose and behavior |
| --- | --- |
| `NODE_ENV`, `PORT`, `API_PREFIX`, `FRONTEND_URL`, `TRUST_PROXY_HOPS` | Runtime mode, listener, route prefix, exact allowed browser origin, and trusted proxy hop count. Defaults include development, port 4000, `api/v1`, localhost frontend, and zero trusted proxies. |
| `DATABASE_URL`, `DATABASE_SSL`, `DATABASE_CA_CERT`, `DATABASE_SCHEMA` | Required PostgreSQL connection and schema. TLS certificate verification is enabled unless explicitly disabled; schema defaults to `public`. |
| `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | Required access-token signing secret (minimum 32 characters and not a placeholder); default lifetimes are 15 minutes and 7 days. Refresh duration accepts positive seconds, minutes, hours, or days (for example `30m` or `7d`). |
| `TOTP_ENCRYPTION_KEY` | Optional runtime setting (not currently listed in `.env.example`); configure a stable, separate secret of at least 32 characters when using TOTP. Current code falls back to `JWT_ACCESS_SECRET` if omitted. |
| `MAX_LOGIN_ATTEMPTS`, `LOCKOUT_MINUTES`, `BCRYPT_ROUNDS`, `THROTTLE_TTL_SECONDS`, `THROTTLE_LIMIT` | Password/2FA lockout, password hashing cost, and request throttling controls. Example defaults are five attempts, five minutes, ten bcrypt rounds, and 60 seconds/120 requests. |
| `REDIS_URL`, `CATEGORY_CACHE_TTL_SECONDS`, `WORKSPACE_CACHE_TTL_SECONDS` | Optional cache connection and TTLs. TTL defaults are 60 seconds; permitted maximums are 86,400 seconds for categories and 300 seconds for workspace responses. Production Redis requires TLS (`rediss://`). |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Configure all three together; required in production. |
| `MAIL_ENABLED`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Optional transactional mail. Keep disabled until a real provider and sender are configured. |
| `MAX_FILE_SIZE_MB`, `LOCAL_UPLOAD_DIR` | Runtime storage overrides not listed in `.env.example`; upload size defaults to 15 MB and local storage path to `./uploads`. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME` | Used only when seeding and no Super Admin exists. Password must be at least 12 characters and include a letter and a number. |
| `VITE_API_BASE_URL` | Frontend API base URL; defaults to `/api/v1`. It must contain no backend secret. |

### Repository scripts

Run backend commands from `backend/` and frontend commands from `frontend/`.

| Command | Purpose |
| --- | --- |
| Backend `npm run build` | Compile the NestJS application for production. |
| Backend `npm run lint` | TypeScript no-emit check (`tsc --noEmit -p tsconfig.json`); it is not an ESLint rule set. |
| Backend `npm test` | Run unit, integration, and E2E Jest projects. |
| Backend `npm run test:unit`, `test:integration`, `test:e2e` | Run an individual test tier. Integration/E2E tests use controlled database/external-service mocks; they do not prove behavior against a live PostgreSQL server. |
| Backend `npm run test:cov` | Run the three Jest projects with coverage; configured global minimums are 45% statements, 30% branches, 35% functions, and 45% lines. |
| Backend `npx tsc --noEmit -p tsconfig.test.json` | Type-check test sources. |
| Backend `npm run test:postgres` | Opt-in PostgreSQL connectivity smoke test; requires an explicit isolated `TEST_DATABASE_URL` and is not included in `npm test`. It checks connectivity only, not migrations or application queries. |
| Backend `npm run db:migrate` | Apply pending migrations. |
| Backend `npm run db:seed` | Apply migrations and idempotent baseline seed data; creates a Super Admin only if none exists and requires the seed credentials. The runner also supports `npm run db:seed -- --dry-run` after all migrations are applied; it validates and rolls back the seed transaction. |
| Backend `npm run db:check` | Check the configured PostgreSQL connection/schema and, if Cloudinary credentials are configured, ping Cloudinary. |
| Frontend `npm run lint` | Run Oxlint. |
| Frontend `npm run build` | Run TypeScript project build and Vite production build. |
| Frontend `npm run preview` | Preview the built frontend. |

### Test safety

- Never point a test at a production or application database. The PostgreSQL test guard requires a separate explicit URL with a database name containing `test` and rejects a target matching `DATABASE_URL`.
- The optional local PostgreSQL Compose service binds to loopback port `55432`; set `VPS_TEST_DB_PASSWORD` only in the local shell/secret store. The PostgreSQL test does not run schema migrations.
- Unit/integration/E2E tiers use mocks/fakes for database and external-service boundaries. A green result is not production UAT or a security certification.
- Avoid loading real `backend/.env` in tests and never use production credentials or customer data.

<a id="section-7"></a>
## 7. Deployment & Operations

### Deployment configuration

The repository includes configuration templates, not evidence that a provider service is deployed:

- `render.yaml` defines a Render Node web service rooted at `backend/`, builds with `npm ci && npm run build`, starts with `npm run start:prod`, uses `/api/v1/health`, and disables automatic deploy triggers.
- `frontend/vercel.json` builds a Vite app to `dist/` and rewrites SPA routes to `index.html`. Configure the Vercel project root as `frontend/`.
- Set the frontend's `VITE_API_BASE_URL` to the deployed API origin plus `/api/v1`; set backend `FRONTEND_URL` to the exact frontend origin. The current backend CORS setup accepts one configured origin.
- Render injects `PORT`. Configure `DATABASE_URL`, `DATABASE_SCHEMA`, `DATABASE_SSL`, `JWT_ACCESS_SECRET`, `FRONTEND_URL`, and all Cloudinary values. Redis is optional; when configured in production it must use `rediss://`. Email remains disabled until SMTP is configured.

### Release and maintenance procedure

1. Provision the intended PostgreSQL database/schema and required storage/email services; keep credentials in provider secret settings.
2. Review pending migrations and take/verify a database backup before applying schema changes.
3. From an authorized release environment with the backend environment configured, run `cd backend && npm ci && npm run db:migrate`. Render does not run migrations automatically.
4. Do not run `db:seed` as a routine production deployment step. It inserts baseline roles, settings, categories, CMS/legal content, notification templates, and conditionally creates the first Super Admin.
5. Deploy the backend and frontend with matching origins, then verify the health route, login, file access, and buyer-to-order workflow in staging.
6. Configure and exercise backups/recovery, monitoring/alerting, email delivery, and access rotation. These operational integrations are not proven by the repository's deployment templates.

For local Redis development, `backend/docker-compose.redis.yml` starts Redis without persistence on loopback. The app can continue using its bounded per-process cache if Redis is unavailable. Use an isolated test database and the dedicated Compose file `backend/docker-compose.test.yml` only for the optional PostgreSQL connectivity check.

The `/health` endpoint checks PostgreSQL connectivity. Production readiness also depends on external service settings, approved content, authorized accounts, and operational controls; a passing health response alone is not launch approval.

<a id="section-8"></a>
## 8. Project Status & Roadmap

### Original phased roadmap and current evidence

The earlier project roadmap labels phases by priority, not by verified release dates or completed launch gates.

| Original priority / phase | Planned scope | Current repository evidence |
| --- | --- | --- |
| P0, phases 1–4 | Public website/CMS/catalogue; buyer portal and multi-product RFQ; quotation engine/PDF; VPS CRM, suppliers, and RBAC. | Core code exists; production rollout and end-to-end UAT are unverified. |
| P0, phase 5 | Order management, UAT, and launch. | Order-management code exists; UAT and launch remain unverified. |
| P1, phase 6 | Merchandising, QC, and logistics. | Related modules exist; operational acceptance is unverified. |
| P2, phase 7 | Supplier portal and WhatsApp. | Supplier profile/product access is partial; supplier quote/order self-service and WhatsApp are not implemented. |
| P2, phase 8 | AI sourcing and analytics. | Not implemented in the reviewed source. |

### Source-verified status

“Implemented in source” means relevant code/configuration exists; it does not mean deployed, content-complete, accepted by users, or proven in production.

| Area | Status from repository evidence |
| --- | --- |
| React public site and workspaces | Implemented in frontend source. Cross-browser/mobile acceptance and final content approval are not established by code presence. |
| NestJS modular API and PostgreSQL persistence | Implemented, with SQL migrations `001`–`011`, service-level SQL, DTO validation, and Jest test tiers. Production database state is not verified. |
| Catalogue, buyer workflows, RFQ, quotations, and orders | Core API and frontend workflows are present. The order gate is implemented and has focused test coverage; full business UAT remains unverified. |
| Supplier portal | Partially implemented: supplier users are linked to a supplier record and can read their own profile and linked products. Supplier quotation/order self-service is not implemented. |
| CMS, audit, notifications, and staff operations | Core modules/routes exist. Legal content and external email delivery require review/configuration. |
| Storage and integrations | Cloudinary and SMTP integration points exist; Cloudinary is required by production config. Redis is optional. Actual production credentials/connectivity are not confirmed by repository contents. |
| Deployment | Render and Vercel templates exist. They do not prove a live deployment, production domain, configured secrets, or successful release. |
| Tests | Unit, integration, E2E, and opt-in PostgreSQL connectivity test configurations exist. Current test tiers do not validate the full system against a live production-like database or provider stack. |

### Acceptance checklist retained from project requirements

These are acceptance goals, not a recorded sign-off. The current source/tests cover selected behaviors; all end-to-end outcomes require staging/UAT evidence.

| ID | Acceptance goal |
| --- | --- |
| AC-01 | Public site loads on desktop and mobile. |
| AC-02 | Public catalogue shows active products only. |
| AC-03 | Product keyword search returns relevant results. |
| AC-04 | Category, subcategory, material, finish, and colour filters work. |
| AC-05 | Multiple selected products and quantities persist into an RFQ. |
| AC-06 | RFQ submission creates a uniquely numbered record. |
| AC-07 | Submitted RFQ appears correctly in internal CRM. |
| AC-08 | RFQ assignment updates the record and sends the expected notification. |
| AC-09 | Staff can create a quotation linked to its RFQ. |
| AC-10 | Quotation PDF output is correct and complete. |
| AC-11 | Sending a quotation makes it available and notifies the buyer. |
| AC-12 | Buyer line-item approve/reject decisions are recorded. |
| AC-13 | Revision requests create a new quotation version and retain history. |
| AC-14 | Order creation is blocked until commercial-control checks and buyer PO requirements are met. |
| AC-15 | Authorized order milestones are visible to the buyer. |
| AC-16 | Buyer-facing API/PDF responses do not disclose supplier-confidential data. |
| AC-17 | Uploads are type/size validated and private documents are access-controlled. |
| AC-18 | Staff catalogue changes are reflected in public catalogue data. |
| AC-19 | Unauthorized actions are denied across all nine roles and company boundaries. |
| AC-20 | Core journeys work on supported mobile viewports/devices. |

### Known limitations and work remaining

- Complete end-to-end staging/UAT across public discovery, registration, RFQ, quotation revision/response, order conversion, documents, and operations.
- Measure the stated LCP and API p95 targets in the intended hosting environment; source configuration does not establish the measurements.
- Confirm production PostgreSQL grants/RLS behavior. Migration 010 enables RLS without policies and expects the backend to use a privileged database role.
- Confirm provider/domain settings, secret ownership/rotation, database backup and restore, monitoring, and email deliverability.
- Finalize product/supplier data, company content, authorized user list, and legal/commercial wording. Seeded legal pages explicitly contain content requiring counsel review; no legal approval is represented here.
- Verify whether cookie consent, privacy requests/deletion, data-retention procedures, breach response, malware scanning, GA4, and Search Console are required for launch; these are not established as implemented integrations in the reviewed source.
- The project manifests do not declare a supported Node.js version. Confirm and document the runtime version expected for local development and deployment.

### Future scope, not implemented

Potential future work in the original plan includes broader supplier self-service, WhatsApp communication, accounting/ERP integration, live carrier/shipping APIs, AI-assisted product matching/quotation preparation, multilingual support, and advanced analytics. Retail cart/checkout and payment processing remain outside the current B2B workflow unless scope is deliberately changed.
