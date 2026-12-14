# VPS Documentation

Welcome to the documentation hub for **Variant Products Sourcing Inc. (VPS)**, an integrated B2B sourcing, RFQ, quotation, CRM, and order-management platform.

## Start here

- [Project plan](./project-plan.md) — complete business requirements, functional scope, roles and permissions, data model, workflows, technical architecture, roadmap, acceptance criteria, and delivery outputs.
- [System architecture diagram](./diagrams/02-system-architecture.png)
- [Database ERD](./diagrams/05-database-erd.png)
- [Commercial conversion flow](./diagrams/01-commercial-conversion-flow.png)
- [Delivery roadmap](./diagrams/10-delivery-roadmap.png)

## Diagram library

All diagrams are retained in `docs/diagrams/`.

| File | Description |
| --- | --- |
| [01 — Commercial conversion flow](./diagrams/01-commercial-conversion-flow.png) | Buyer journey from catalogue discovery through commercial control and order confirmation. |
| [02 — System architecture](./diagrams/02-system-architecture.png) | Unified application, backend, and database architecture. |
| [03 — B2B commercial sequence](./diagrams/03-b2b-commercial-sequence.png) | RFQ, supplier pricing, quotation, approval, and order sequence. |
| [04 — RBAC confidentiality](./diagrams/04-rbac-confidentiality.png) | Role boundaries and supplier-data confidentiality. |
| [05 — Database ERD](./diagrams/05-database-erd.png) | Principal relational entities and relationships. |
| [06 — RFQ lifecycle](./diagrams/06-rfq-lifecycle.png) | RFQ states and transitions. |
| [07 — Quotation lifecycle](./diagrams/07-quotation-lifecycle.png) | Quotation revisions, buyer actions, and expiry/withdrawal states. |
| [08 — Order lifecycle](./diagrams/08-order-lifecycle.png) | Order execution states and buyer-visible milestones. |
| [09 — CMS and IP workflow](./diagrams/09-cms-and-ip-workflow.png) | CMS publishing controls and IP complaint governance. |
| [10 — Delivery roadmap](./diagrams/10-delivery-roadmap.png) | Phased implementation roadmap. |

## Repository layout

```text
vps/
├── README.md                 # Project overview and entry point
├── docs/
│   ├── README.md             # This documentation index
│   ├── project-plan.md       # Full project requirements and delivery plan
│   └── diagrams/             # Architecture and workflow diagrams
└── backend/                  # NestJS application, tests, and Supabase assets
```

## Important project principles

- VPS is a B2B sourcing and procurement platform, not a B2C retail checkout store.
- Supplier identities, supplier quotations, source costs, and VPS margins are confidential internal data.
- Buyer quotation approval does not independently create a binding order; the VPS commercial control gate must be completed.
- The public website, buyer portal, and internal CRM share one backend and relational data platform.

For implementation details, refer to the [full project plan](./project-plan.md). Backend source code, database migrations, and seed data are maintained under `backend/`.
