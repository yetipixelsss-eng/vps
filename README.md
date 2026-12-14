<div align="center">

# Variant Products Sourcing Inc. (VPS)
### Corporate Website & Integrated B2B Sourcing Management Platform

**Client:** Variant Products Sourcing Inc. (Admin: Tushar Kumar Arya) · **Proposal To:** Yeti Pixel · **Spec:** BRD v1.0  
**Audience:** International Buyers · **Sourcing Origin:** India · **Type:** B2B Sourcing, RFQ, Quotation, CRM & Order Platform

[![Stack](https://img.shields.io/badge/Stack-Next.js%20%7C%20NestJS%20%7C%20PostgreSQL-0F172A?style=flat-square)](#tech-stack--benchmarks)
[![Scope](https://img.shields.io/badge/Scope-6%20Core%20Modules%20%7C%209%20Roles-1E3A8A?style=flat-square)](#platform-modules--roadmap)
[![Workflow](https://img.shields.io/badge/Model-B2B%20RFQ%20%E2%86%92%20Quote%20%E2%86%92%20Order-065F46?style=flat-square)](#core-commercial-workflow)
[![Plan](https://img.shields.io/badge/Docs-Full%20Project%20Plan-4338CA?style=flat-square)](./docs/project-plan.md)
[![Documentation](https://img.shields.io/badge/Docs-Documentation%20Index-0F766E?style=flat-square)](./docs/README.md)

</div>

---

## Overview

**VPS** is an integrated international B2B sourcing and procurement platform connecting global buyers with Indian manufacturing clusters. **It is not a B2C e-commerce store** (no retail cart or online payment checkout in MVP). Every public experience, buyer workflow, and internal CRM operation runs on a **single unified backend and PostgreSQL database**.

[![Figure 1: Primary Commercial Conversion Flow](./docs/diagrams/01-commercial-conversion-flow.png)](./docs/diagrams/01-commercial-conversion-flow.png)  
*Click figure to open full-size preview.*

> [!IMPORTANT]
> **Non-Negotiable Platform Rules:**
> 1. **Supplier Confidentiality:** Supplier identities, contacts, vendor quotes, source prices, and VPS margins are **strictly internal** and never exposed to buyers via APIs or PDFs.
> 2. **Commercial Control Gate:** Buyer approval of a quotation **never** auto-creates a binding PO — orders are generated only after VPS verifies specs, supplier availability, buyer PO, and commercial terms.
> 3. **Multi-User Buyer Orgs & Configurability:** Model `Companies ↔ Users` as **1-to-many** from Day 1 and keep unfinalized business terms configurable via admin settings (never hardcoded).

---

## System Architecture

[![Figure 2: System Architecture](./docs/diagrams/02-system-architecture.png)](./docs/diagrams/02-system-architecture.png)  
*Click figure to open full-size preview.*

---

## Core Commercial Workflow

[![Figure 3: Core Commercial Workflow](./docs/diagrams/03-b2b-commercial-sequence.png)](./docs/diagrams/03-b2b-commercial-sequence.png)  
*Click figure to open full-size preview.*

---

## Platform Modules & Roadmap

| ID | Module | Priority | Key Capabilities |
| :--- | :--- | :---: | :--- |
| **MOD-01** | **Corporate Website & CMS** | `P0` | 14 pages (`WEB-01`–`WEB-14`), 11-section CMS homepage, blog, SEO suite, 10 legal pages, IP complaint portal |
| **MOD-02** | **Product Catalogue** | `P0` | 8+ dynamic categories, multi-facet filters, comparison, shortlist, spec PDFs, CSV bulk import/export |
| **MOD-03** | **Buyer Portal** | `P0` | Verified B2B registration (8 business types), saved products, RFQs, quotations, order tracking, documents |
| **MOD-04** | **RFQ & Quotation Engine** | `P0` | Multi-item RFQs, Custom Sourcing requests, versioned quotes, 12-column PDF sheet, line-item negotiation |
| **MOD-05** | **VPS CRM** | `P0` | 11-KPI dashboard, Buyer & Supplier CRM, supplier quote comparison, RBAC, 11 email triggers, audit logs |
| **MOD-06** | **Order Management** | `P0 / P1` | **P0:** 15 order statuses, 8 buyer milestones, document vault · **P1:** Merchandising, QC & Logistics |
| **Future** | **Scale & Automation** | `P2` | Supplier login portal, WhatsApp Business, ERP/Accounting/Carrier APIs, AI sourcing & multi-language |

---

## Access Control (9 Roles)

| Role | Access Scope | Restricted From |
| :--- | :--- | :--- |
| **Super Admin / Admin** | Full platform, CMS, catalogue, CRM, RBAC & audit | — |
| **Sales / Procurement** | Buyers, RFQs, quotations, suppliers & sourcing costs | System security settings (unless granted) |
| **Merchandiser / QC / Logistics** | Product dev, QC inspections, packaging & shipments | Unauthorized commercial margins & user admin |
| **Buyer** | Own company, RFQs, quotations, orders & docs | **All supplier data, source costs, margins & other buyers** |
| **Supplier** | *No MVP access* (Phase 7 Supplier Portal) | Entire platform |

---

## Tech Stack & Benchmarks

| Layer | Choice | Target / Control |
| :--- | :--- | :--- |
| **Frontend / Backend** | Next.js (React) · NestJS (Node.js) | Modular REST API · Public page **LCP ≤ 2.5s** · API **p95 ≤ 500ms** |
| **Database / Storage** | PostgreSQL (23 entities) · AWS S3 / Cloudinary | Indexed queries, automated backups, encrypted & malware-scanned uploads |
| **Security & Docs** | JWT + Admin 2FA · Server-side PDF · SMTP · GA4 | HTTPS, RBAC, CSRF/XSS/SQLi protection, rate limiting, cookie/privacy consent, data retention, audit log |
| **MVP Exclusions** | Deferred to Phase 2 / Future (keep extensible) | No payment gateway, retail cart, supplier login/bidding, live freight/duty/carrier APIs, AI tools, or i18n |

---

## Delivery Roadmap

[![Figure 4: Phased Delivery Roadmap](./docs/diagrams/10-delivery-roadmap.png)](./docs/diagrams/10-delivery-roadmap.png)  
*Click figure to open full-size preview.*

## Project Documentation & Acceptance

- **Documentation Index:** Start with the [documentation guide](./docs/README.md) for the documentation map and repository layout.
- **Full Engineering & Delivery Plan:** See [project-plan.md](./docs/project-plan.md) for the complete 23-entity ERD, RFQ/Quotation/Order state diagrams, RBAC confidentiality diagram, CMS/SEO/Legal workflows, phased roadmap, 22 deliverables, MVP exclusions, and all 20 acceptance criteria (`AC-01`–`AC-20`).
- **Definition of Done:** End-to-end buyer journey (`Catalogue → RFQ → PDF Quotation → Line-Item Approval → Controlled Order → Milestone Tracking`) verified across desktop/mobile with strict supplier confidentiality enforced.
