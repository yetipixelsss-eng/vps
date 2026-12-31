# VPS — Variant Products Sourcing

VPS is a business-to-business sourcing and procurement platform that connects international buyers with Indian suppliers. It brings public product discovery, buyer sourcing requests, staff-led supplier coordination, quotations, and order operations into one application.

> **Scope:** VPS is an enquiry-led B2B platform. It is not a consumer shopping cart, online checkout, or payment-processing system.

## 1. Project Overview

The platform supports the commercial journey from catalogue discovery through sourcing and quotation to controlled order creation and fulfillment updates. It serves buyers and internal VPS teams while protecting supplier and commercial information from unauthorized disclosure.

## 2. Business Model

Buyers discover products or submit custom sourcing requests. VPS staff coordinate supplier sourcing, prepare and send quotations, and manage the order after commercial checks. Buyer acceptance of a quotation alone does not create an order: confirmation requires a buyer purchase-order reference and confirmation of commercial terms and supplier availability.

## 3. Core Capabilities

- Public catalogue browsing, search, filters, product comparisons, and product specifications.
- Buyer accounts, company profiles, saved products, multi-product requests for quotation (RFQs), and custom sourcing.
- Staff-managed supplier records, supplier quotations, buyer quotations, quotation revisions, and quotation PDFs.
- Order management, buyer-visible milestones, documents, product development, inspections, and shipment records.
- Content management, notifications, account administration, and audit-log access.

## 4. Users and Access

The application defines nine roles: `super_admin`, `admin`, `sales_manager`, `merchandiser`, `procurement_manager`, `qc_staff`, `logistics_staff`, `buyer`, and `supplier`.

Access is enforced by backend authentication and role checks. Buyer records are scoped to the buyer's company. Supplier users can access their linked supplier profile and products, but supplier quotation and order self-service workflows are not implemented. Supplier identities, source prices, supplier quotations, internal remarks, and VPS margins are restricted to authorized internal users.

## 5. Core Workflow

**Discover or request → source → quote → buyer response → commercial checks → order → operations**

RFQs and custom sourcing requests enter internal review. Staff prepare quotations that buyers can review, accept or reject by line, or request to revise. Order conversion is gated by commercial checks and is performed transactionally; staff then maintain order, inspection, shipment, and document records.

## 6. Architecture and Technology

- **Frontend:** React 19, TypeScript, and Vite single-page application.
- **Backend:** Modular NestJS REST API written in TypeScript.
- **Database:** PostgreSQL accessed by the backend through `pg` and SQL migrations; the browser does not connect directly to the database.
- **API controls:** DTO validation, JWT authentication, role authorization, request throttling, and service-level company scoping.

Supabase may host the PostgreSQL database; the application uses PostgreSQL connections rather than the Supabase JavaScript client or browser Data API.

## 7. Data and Integrations

The relational schema covers accounts and companies, roles and sessions, catalogue and suppliers, RFQs, quotations, orders, CMS, notifications, files, and operational records. SQL migrations are the schema source of truth.

- **Cloudinary:** Product/CMS media and private file storage; required by the production configuration.
- **Redis:** Optional shared cache, with a bounded in-process fallback.
- **SMTP:** Optional transactional email; in-app notifications are also supported.
- **PDF generation:** Quotation, product-specification, and audit-report outputs.

Payment gateways, live carrier services, accounting/ERP connections, WhatsApp, and AI sourcing are not implemented integrations.

## 8. Security and Confidentiality

The backend authenticates requests and applies role-based access controls. Buyer data is company-scoped, supplier access is restricted to linked records, and buyer-facing product and transaction responses exclude supplier-confidential information. Refresh tokens are stored as hashes and rotated; administrator accounts can use TOTP-based two-factor authentication. Private procurement files require authorization to access.

## 9. Deployment and Operational Status

The repository includes Render and Vercel deployment configuration. These files are templates, not evidence of a live deployment, configured production services, or a completed release. Production acceptance still requires staging/UAT and verification of database permissions, service configuration, backups and recovery, monitoring, email delivery, and approved business content.

## 10. Project Status and Roadmap

Core catalogue, buyer, RFQ, quotation, order, CMS, and staff-operation code exists in the repository. This indicates implementation in source, not production availability or business sign-off. Supplier access is partial; supplier quote/order self-service remains incomplete.

The earlier roadmap identifies broader supplier self-service, WhatsApp, AI-assisted sourcing, analytics, multilingual support, and external ERP/carrier integrations as future scope. Current limitations, acceptance goals, and implementation evidence are maintained in the project documentation.

## 11. Documentation

See [PROJECT_DOCUMENTATION.md](./PROJECT_DOCUMENTATION.md) for the detailed requirements, architecture diagrams, database and API design, security notes, testing, deployment operations, known limitations, and roadmap.

- [Functional requirements](./PROJECT_DOCUMENTATION.md#section-2)
- [System architecture](./PROJECT_DOCUMENTATION.md#section-3)
- [Database and API design](./PROJECT_DOCUMENTATION.md#section-4)
- [Security and integrations](./PROJECT_DOCUMENTATION.md#section-5)
- [Project status and roadmap](./PROJECT_DOCUMENTATION.md#section-8)
