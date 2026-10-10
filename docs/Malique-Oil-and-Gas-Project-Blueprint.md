# Malique Oil and Gas Limited
## Project Blueprint — Full-Stack Operations Platform

**Version:** 1.0
**Date:** September 3, 2026
**Status:** Planning Phase

---

## 1. Executive Summary

Malique Oil and Gas Limited operates 2–5 cooking gas (LPG) refilling stations within the same city. The business is expanding into home delivery with dispatch riders and needs a digital platform to unify branch operations, enable online ordering, manage staff, and provide real-time visibility into sales and inventory across all locations.

This blueprint defines a full-stack operations platform built on Next.js 15, React 19, Supabase, and Tailwind CSS — deployed on Vercel. The system serves five user types (Super Admin, Branch Manager, Staff, Dispatch Rider, Customer) across six core modules: Branch Operations, Inventory & Bulk Storage, Home Delivery, Customer Ordering, Staff HR, and Analytics.

The platform is designed to solve three critical business pain points simultaneously: lack of real-time visibility into branch operations, the need to launch home delivery as a new revenue channel, and the absence of an online customer-facing presence.

---

## 2. Product Vision & Business Goals

### Vision
Become the most trusted and efficient LPG distribution company in the region by combining operational excellence with digital-first customer experience.

### Business Goals

**G1 — Operational Visibility:** Real-time dashboard showing sales volumes, inventory levels, and staff activity across all branches. The owner should never have to call a branch to ask "how are things going?"

**G2 — Home Delivery Launch:** Enable customers to order gas refills online or by phone, with dispatch riders delivering to their doorstep. Target: operational within 8 weeks of development start.

**G3 — Customer Acquisition:** Push the business online with a customer-facing ordering portal. Reduce dependency on walk-in traffic and phone calls. Build a customer database with order history and loyalty tracking.

**G4 — Staff Accountability:** Every transaction tied to a specific staff member. Clock-in/clock-out tracking, shift-based sales reconciliation, and performance reviews. Eliminate the "ghost transaction" and "cash skimming" problems documented in the LPG industry.

**G5 — Fraud Prevention:** Automated inventory variance detection, centralized pricing engine, and audit trails. Address the documented case where one station was losing ₦380K/month through measurement manipulation.

---

## 3. User Personas & Role Matrix

### 3.1 Super Admin (Business Owner)
The owner of Malique Oil and Gas. Needs a bird's-eye view of the entire operation — all branches, all revenue, all staff. Makes strategic decisions about pricing, expansion, and staffing.

**Key Needs:** Cross-branch analytics, revenue reports, inventory alerts, staff oversight, pricing control, compliance tracking.

**Device:** Desktop (primary), mobile (occasional checks).

### 3.2 Branch Manager
Runs one specific branch day-to-day. Responsible for inventory levels, staff scheduling, customer satisfaction, and daily sales targets. Reports to the Super Admin.

**Key Needs:** Branch-level dashboard, inventory management, staff shift scheduling, order fulfillment, customer management, daily reconciliation.

**Device:** Desktop at branch (primary).

### 3.3 Staff (Branch Employees)
Work at the counter or filling area. Handle walk-in refills, enter phone orders, manage cylinder inventory, and process payments. Need simple, fast tools that don't slow them down.

**Key Needs:** Quick order entry, clock in/out, view shift schedule, process payments, check inventory levels.

**Device:** Desktop at branch.

### 3.4 Dispatch Rider
Handle home delivery of filled cylinders. Pick up pre-filled cylinders from the branch, deliver to customers, collect payment (if pay-on-delivery), and return empties to the branch.

**Key Needs:** Delivery list with addresses and navigation, status updates (picked up/in transit/delivered), payment collection tracking, route optimization.

**Device:** Mobile phone (primary).

### 3.5 Customer
End users who need cooking gas refills or want to purchase new cylinders. Order online via the website or call the branch directly. Expect quick delivery and transparent pricing.

**Key Needs:** Browse products and prices, place orders, track delivery status, view order history, manage delivery addresses, pay online or on delivery.

**Device:** Mobile phone (primary), desktop (occasional).

### Permission Matrix

| Capability | Super Admin | Branch Manager | Staff | Rider | Customer |
|---|---|---|---|---|---|
| View all branches | Full | Own branch | Own branch | Own branch | All (read) |
| Manage users | Full | Branch staff | Own profile | Own profile | Own profile |
| Manage products/prices | Full | Branch prices | Read only | — | Read only |
| Manage inventory | Full | Full (own branch) | Read (own branch) | — | — |
| Create/edit orders | Full | Full (own branch) | Create (own branch) | Update status | Own orders |
| Manage deliveries | Full | Full (own branch) | Read (own branch) | Own deliveries | Read own |
| View payments | Full | Read (own branch) | Read (own branch) | — | Own payments |
| Manage attendance | Full | Full (own branch) | Own only | — | — |
| Manage payroll | Full | Full (own branch) | Read own | — | — |
| View analytics | Full (all) | Full (own branch) | Basic (own) | Basic (own) | — |
| Manage settings | Full (global) | Branch settings | Read only | — | — |

---

## 4. Feature Modules

### Module 1: Branch Operations & Monitoring

The nerve center of the platform. Every branch's activity flows through here.

**1.1 Real-Time Branch Dashboard**
A live dashboard showing key metrics for each branch: today's revenue, order count, active deliveries, inventory status, and staff on duty. Super Admin sees all branches side-by-side; Branch Manager sees their own branch in detail.

Metrics displayed: today's revenue, order count (by type: online/phone), average order value, active deliveries, low-stock alerts, staff currently clocked in, bulk tank levels (fill percentage visualized).

**1.2 Point of Sale (Order Entry)**
Staff can quickly create orders for walk-in customers or phone orders. The POS interface shows products and sizes, auto-calculates totals, supports multiple payment methods, and generates receipts.

Order flow: select customer (or create new) → add items (refill/new cylinder/accessory) → select cylinder sizes → apply discount (if authorized) → select payment method → confirm order.

Order numbers auto-generated in format MOQ-YYYYMMDD-XXX (e.g., MOQ-20260903-001).

**1.3 Bulk Storage Monitoring**
Track LPG bulk tank levels at each branch. Record manual dip readings or integrate with wireless tank gauges. Visual tank-level indicators show fill percentage. Alerts when tank drops below threshold (e.g., 20%).

Supports the stock reconciliation formula: Expected Stock = Opening Stock + Deliveries Received - Gas Sold. Variance between expected and actual triggers an alert.

**1.4 Inter-Branch Transfers**
Track movement of gas cylinders and bulk LPG between branches. Each transfer records: sending branch, receiving branch, items/quantities, transporter, date. Helps prevent "lost in transit" discrepancies.

### Module 2: Inventory & Cylinder Management

**2.1 Cylinder Inventory**
Track every cylinder by serial number. Status lifecycle: in_stock → filled → in_transit → with_customer → empty → in_stock (after return/exchange). Track cylinder age, inspection dates, and decommissioning.

**2.2 Product Inventory**
Track filled cylinders by size at each branch. Min/max stock levels with automated low-stock alerts. Real-time quantity updates when orders are confirmed.

**2.3 Pricing Engine**
Centralized pricing with branch-specific overrides. Support for per-kg pricing and per-cylinder pricing. Effective date ranges for price changes (schedule future price updates). Cost price tracking for profit margin calculation.

**2.4 Compliance Tracking**
NMDPRA permit tracking with renewal alerts. Cylinder re-certification scheduling (every 5 years per SON standards). Safety inspection logs. Staff certification records.

### Module 3: Home Delivery System

**3.1 Order Dispatch**
When an online or phone order requires delivery, the system creates a delivery record and assigns it to an available rider. Branch managers can see all pending deliveries and assign riders based on availability and proximity.

**3.2 Rider Mobile Interface**
A mobile-optimized view for dispatch riders showing their assigned deliveries: customer name, address, phone number, cylinder sizes, payment method, and navigation link. Riders update status: picked up → in transit → delivered (or failed with reason).

**3.3 Delivery Tracking**
Real-time delivery status visible to: customer (own orders), branch manager (branch deliveries), super admin (all deliveries). Distance calculation using Haversine formula. Estimated vs. actual delivery time comparison.

**3.4 Delivery Fee Calculation**
Configurable delivery fees: base fee + per-km rate. Zone-based pricing support. Free delivery thresholds (e.g., free delivery for orders above ₦15,000 or 2+ cylinders).

**3.5 Rider Settlement**
Track cash collected by riders during pay-on-delivery transactions. End-of-shift reconciliation: total deliveries made, total cash collected, total POS transactions. Remittance tracking.

### Module 4: Customer-Facing Portal

**4.1 Public Website**
A professional, mobile-first website showcasing Malique's services: product catalog with current prices, branch locations with maps and operating hours, online ordering, about us / company information, and contact/support.

**4.2 Customer Registration & Login**
Email + password registration via Supabase Auth. Profile management: name, phone, delivery addresses (multiple), default branch. Order history with reorder capability.

**4.3 Online Ordering**
Customers select their branch, browse products, choose cylinder sizes, enter delivery address, select payment method (online or pay-on-delivery), and place orders. Real-time order status tracking.

**4.4 Payment Integration**
Paystack or Flutterwave for online card payments and bank transfers. Support for pay-on-delivery (cash or POS). Transfer receipt upload for manual verification. Payment status tracking (pending/success/failed/refunded).

**4.5 Loyalty Program**
Customers earn loyalty points on every order (configurable: e.g., 1 point per ₦100 spent). Points displayed in customer profile. Future: redeem points for discounts.

### Module 5: Staff HR & Management

**5.1 Attendance (Clock In/Out)**
Staff clock in at the start of their shift and clock out at the end. System records: clock-in time, clock-out time, break start/end, total hours computed automatically. Status: present, late, absent, half-day. Unique constraint: one record per user per day.

**5.2 Shift Management**
Branch managers define shifts (morning, afternoon, night, full-day) with start/end times and minimum staff requirements. Staff assigned to shifts. Attendance linked to shift type.

**5.3 Leave Management**
Staff submit leave requests (annual, sick, emergency, maternity, unpaid) with date range and reason. Branch manager approves/rejects. Leave balance tracking.

**5.4 Performance Reviews**
Monthly performance reviews capturing: total sales generated, total orders created, attendance rate, customer rating (if rated), manager notes, and overall score. Data auto-populated from orders and attendance tables.

**5.5 Payroll**
Monthly payroll with: basic salary, allowances, deductions, overtime hours/pay, bonus, and auto-calculated net pay. Status workflow: draft → approved → paid. Linked to attendance and performance data.

### Module 6: Analytics & Reporting

**6.1 Sales Reports**
Daily/weekly/monthly revenue by branch, by product category, by payment method. Trend charts showing revenue over time. Comparison between branches.

**6.2 Inventory Reports**
Stock levels across all branches. Low-stock alerts. Variance analysis (expected vs. actual). Bulk consumption trends. Cylinder utilization rates.

**6.3 Delivery Reports**
Average delivery time, delivery success rate, deliveries per rider, distance analytics. Failed delivery reasons.

**6.4 Staff Reports**
Attendance summaries, performance rankings, payroll summaries. Leave utilization.

**6.5 Activity Audit Trail**
Every significant action logged: who did what, when, from which IP. Filterable by user, branch, action type, date range. Critical for fraud investigation and compliance.

---

## 5. Technical Architecture

### 5.1 Monorepo Structure (Turborepo + pnpm)

```
malique-oil-gas/
├── apps/
│   ├── web/                    # Customer-facing website (Next.js 15, port 3000)
│   │   ├── app/
│   │   │   ├── (public)/       # Landing page, about, contact, branch locator
│   │   │   ├── (auth)/         # Login, register, forgot password
│   │   │   ├── (customer)/     # Customer dashboard, orders, profile
│   │   │   └── api/            # API routes for Paystack webhooks, etc.
│   │   └── ...
│   │
│   ├── admin/                  # Super Admin + Branch Manager dashboard (Next.js 15, port 3001)
│   │   ├── app/
│   │   │   ├── (auth)/         # Staff login
│   │   │   ├── dashboard/      # Main dashboard with analytics
│   │   │   ├── branches/       # Branch management
│   │   │   ├── orders/         # Order management
│   │   │   ├── inventory/      # Inventory & bulk storage
│   │   │   ├── deliveries/     # Delivery management
│   │   │   ├── customers/      # Customer management
│   │   │   ├── staff/          # Staff management, attendance
│   │   │   ├── hr/             # Leave, payroll, performance
│   │   │   ├── reports/        # Analytics & reporting
│   │   │   ├── settings/       # System settings
│   │   │   └── compliance/     # NMDPRA permits, certifications
│   │   └── ...
│   │
│   └── rider/                  # Dispatch Rider mobile app (Next.js 15 PWA, port 3002)
│       ├── app/
│       │   ├── (auth)/         # Rider login
│       │   ├── deliveries/     # Active deliveries list
│       │   ├── delivery/[id]/  # Individual delivery detail + navigation
│       │   ├── history/        # Delivery history
│       │   ├── earnings/       # Earnings and settlement
│       │   └── profile/        # Rider profile
│       └── ...
│
├── packages/
│   ├── database/               # Prisma schema, migrations, client
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   └── src/
│   │       └── client.ts       # PrismaClient singleton
│   │
│   ├── shared-types/           # TypeScript types shared across apps
│   │   └── src/
│   │       ├── roles.ts        # Role definitions
│   │       ├── orders.ts       # Order types
│   │       └── ...
│   │
│   ├── shared-utils/           # Utility functions
│   │   └── src/
│   │       ├── format.ts       # Currency formatting (₦), date formatting
│   │       ├── validation.ts   # Zod schemas
│   │       └── constants.ts    # App-wide constants
│   │
│   └── ui/                     # Shared UI component library
│       └── src/
│           ├── components/     # shadcn/ui components
│           └── styles/         # Shared Tailwind config, CSS
│
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
└── .npmrc
```

### 5.2 Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | Next.js 15 (App Router) | SSR/SSG for SEO on customer site, RSC for performance, API routes for webhooks |
| **UI Library** | React 19 | Latest React with Server Components, Actions, and improved Suspense |
| **Styling** | Tailwind CSS 3.4 | Utility-first, consistent design system, rapid development |
| **Components** | shadcn/ui | Beautiful, accessible, customizable components built on Radix UI |
| **Charts** | Recharts | React-native charting for dashboards and analytics |
| **Icons** | lucide-react | Consistent, lightweight icon set |
| **Database** | Supabase (PostgreSQL) | Auth + Database + Storage + Realtime in one platform |
| **ORM** | Prisma 5.x | Type-safe database access, excellent migration tooling |
| **Auth** | Supabase Auth | Email/password, JWT-based, RLS integration |
| **Storage** | Supabase Storage | Product images, receipts, avatars |
| **Realtime** | Supabase Realtime | Live order updates, inventory alerts, notifications |
| **Payments** | Paystack | Nigerian-first payment gateway (cards, bank, USSD, mobile money) |
| **Maps** | Leaflet + OpenStreetMap | Free map display for branch locations and delivery tracking |
| **Forms** | React Hook Form + Zod | Type-safe form validation |
| **Deployment** | Vercel | Zero-config Next.js deployment, edge functions, preview deployments |
| **Monorepo** | Turborepo + pnpm | Fast builds, shared packages, dependency management |

### 5.3 Database Architecture

The database is designed for Supabase with full Row Level Security (RLS). The schema includes:

**20 Core Tables:**
branches, users, customers, products, product_prices, inventory, bulk_storage, orders, order_items, cylinders, deliveries, payments, attendance, shifts, leave_requests, performance_reviews, payroll, notifications, activity_logs, settings

**16 Enum Types** for type-safe status fields (user_role, order_status, delivery_status, payment_method_type, etc.)

**50+ RLS Policies** implementing the role-based permission matrix directly at the database level. No matter what the application code does, the database enforces access rules.

**11 Helper Functions** including order number generation, distance calculation, attendance hour computation, and RLS context helpers.

**6 Business Logic Triggers** for automated workflows: customer stats updates, inventory decrements, low-stock notifications, order status notifications, location point sync, and delivery distance calculation.

**5 Convenience Views** for common queries: current prices, full order details, daily sales, staff performance, and inventory status.

The complete SQL schema (2,000+ lines) is ready to run in Supabase SQL Editor. See: `malique_schema.sql`

### 5.4 API & Data Flow

**Customer-Facing (web app):**
- Direct Supabase client calls from Next.js Server Components and Client Components
- RLS ensures customers only see their own data
- Paystack webhook endpoint at `/api/webhooks/paystack` for payment confirmation

**Admin Dashboard (admin app):**
- Supabase client with auth session
- RLS enforces branch-scoped access for managers, cross-branch for super admins
- Realtime subscriptions for live dashboard updates (new orders, inventory changes)

**Rider App (rider app):**
- Supabase client with auth session
- RLS restricts to own deliveries
- Realtime subscription for new delivery assignments
- Mobile-optimized with PWA capabilities for offline resilience

---

## 6. UI/UX Strategy & Design System

### 6.1 Design Philosophy

The platform needs to feel professional and trustworthy (it handles money and business operations) while remaining accessible to staff with varying levels of tech literacy. The design language should communicate reliability, clarity, and efficiency.

**Principles:**
- **Clarity over cleverness** — Every screen should be immediately understandable. No hidden features or confusing navigation.
- **Speed of use** — Staff at the counter need to process orders in under 30 seconds. The POS interface must be fast.
- **Mobile-first for riders** — Dispatch riders use phones in bright sunlight. Large touch targets, high contrast, minimal scrolling.
- **Data density for admins** — The admin dashboard should show maximum information without clutter. Think Bloomberg terminal, not Instagram.

### 6.2 Brand Direction

**Color Palette:**
- Primary: Deep navy blue (#0A1628) — trust, professionalism, stability
- Accent: Warm amber/gold (#D4A853) — energy, warmth (gas/flame association), premium feel
- Success: Emerald green (#10B981) — for positive metrics, delivered orders
- Warning: Coral (#F97316) — for low stock, pending items
- Error: Red (#EF4444) — for critical alerts, failed payments
- Neutral: Slate grays (#F8FAFC to #1E293B) — backgrounds, text, borders

**Typography:**
- Headings: Inter (clean, modern, highly legible)
- Body: Inter (same family for consistency)
- Numbers/Data: JetBrains Mono (monospace for financial figures, order numbers)

**Component Style:**
- Rounded corners (8px default, 12px for cards)
- Subtle shadows for depth (not flat, not heavy)
- Consistent spacing system (4px base unit: 4, 8, 12, 16, 24, 32, 48)
- Dark mode support for admin dashboard (staff may use it in low-light conditions)

### 6.3 Key UI Patterns

**Admin Dashboard Layout:**
- Fixed sidebar navigation (collapsible to icons)
- Top bar with: branch selector (or "All Branches"), search, notifications bell, user menu
- Main content area with responsive grid
- KPI cards at top of every dashboard page (revenue, orders, inventory alerts, active deliveries)

**POS Interface:**
- Two-column layout: left = product grid with size selectors, right = order summary
- Quick-add buttons for common sizes (12.5kg is the most popular)
- Customer search/creation inline
- Payment method selector with large buttons
- Receipt preview before confirmation

**Rider Mobile Interface:**
- Card-based delivery list (swipeable)
- Each card: customer name, address (truncated), cylinder sizes, payment badge (paid/pending)
- Tap to expand: full address, phone number (tap-to-call), navigation button (opens Google Maps)
- Status update buttons at bottom: "Picked Up" → "In Transit" → "Delivered"
- Large, thumb-friendly buttons

**Customer Website:**
- Clean, modern landing page with hero, product showcase, branch locator, how-it-works
- Order flow: select branch → choose product/size → enter delivery address → payment → confirmation
- Order tracking page with status timeline
- Mobile-first responsive design

---

## 7. Development Phases & Sprint Plan

### Phase 1: Foundation (Weeks 1–2)
**Goal:** Monorepo setup, database, authentication, and basic layout.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 1.1 | Turborepo + pnpm setup, shared packages (database, shared-types, shared-utils, ui), Tailwind + shadcn/ui config | Working monorepo with all apps bootable |
| Sprint 1.2 | Supabase project setup, run SQL schema, configure Auth (email/password), Prisma client setup | Database live, auth working |
| Sprint 1.3 | Admin app: auth pages (login), layout shell (sidebar + topbar), role-based routing | Admin can log in and see empty dashboard |
| Sprint 1.4 | Web app: public layout, auth pages, customer registration flow | Customer can register and log in |
| Sprint 1.5 | Rider app: auth pages, layout shell, PWA manifest | Rider can log in on mobile |

**Milestone:** All three apps deployed to Vercel (preview URLs), authentication working end-to-end, database schema live.

### Phase 2: Branch Operations (Weeks 3–4)
**Goal:** Core branch management, product catalog, and order entry.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 2.1 | Branch CRUD (admin), branch selector, branch-specific settings | Super admin can manage branches |
| Sprint 2.2 | User management: invite staff, assign roles and branches, profile management | Staff accounts created and assigned |
| Sprint 2.3 | Product catalog: products, sizes, branch-specific pricing | Products visible across all apps |
| Sprint 2.4 | POS interface: order creation, item selection, payment method, receipt | Staff can create orders |
| Sprint 2.5 | Order management: order list, status updates, order detail view | Orders trackable through lifecycle |

**Milestone:** Staff can log in, create orders for walk-in/phone customers, and process payments.

### Phase 3: Inventory & Storage (Weeks 5–6)
**Goal:** Full inventory tracking, bulk storage monitoring, cylinder management.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 3.1 | Inventory dashboard: stock levels by branch, low-stock alerts, visual indicators | Real-time inventory visibility |
| Sprint 3.2 | Bulk storage: tank management, manual readings, fill percentage visualization | Tank levels monitored |
| Sprint 3.3 | Cylinder tracking: serial numbers, status lifecycle, inspection dates | Every cylinder traceable |
| Sprint 3.4 | Stock operations: receive stock, inter-branch transfers, stock adjustments | Inventory movements tracked |
| Sprint 3.5 | Automated triggers: inventory decrement on order confirm, low-stock notifications | System auto-manages inventory |

**Milestone:** Full inventory visibility, automated stock tracking, low-stock alerts working.

### Phase 4: Home Delivery (Weeks 7–8)
**Goal:** Delivery system operational, rider app functional.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 4.1 | Delivery creation from orders, rider assignment, delivery fee calculation | Deliveries dispatchable |
| Sprint 4.2 | Rider app: delivery list, delivery detail, status updates, navigation | Riders can manage deliveries on mobile |
| Sprint 4.3 | Realtime delivery tracking: status updates visible to customer and admin | Live delivery tracking |
| Sprint 4.4 | Rider settlement: cash collection tracking, end-of-shift reconciliation | Financial accountability for riders |
| Sprint 4.5 | Delivery analytics: average time, success rate, distance stats | Delivery performance measurable |

**Milestone:** Home delivery fully operational. Riders can receive assignments, update status, and reconcile payments.

### Phase 5: Customer Portal (Weeks 9–10)
**Goal:** Customer-facing ordering, online payments, order tracking.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 5.1 | Public website: landing page, product showcase, branch locator, about/contact | Professional online presence |
| Sprint 5.2 | Customer ordering flow: browse → select → address → payment → confirm | Customers can order online |
| Sprint 5.3 | Paystack integration: card payments, bank transfer, webhook handling | Online payments working |
| Sprint 5.4 | Customer dashboard: order history, order tracking, address management, profile | Customers can manage their account |
| Sprint 5.5 | Pay-on-delivery flow, transfer receipt upload, payment verification | All payment methods supported |

**Milestone:** Customers can order online, pay via Paystack or on delivery, and track their orders.

### Phase 6: Staff HR (Weeks 11–12)
**Goal:** Complete HR module: attendance, shifts, leave, performance, payroll.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 6.1 | Attendance: clock in/out UI, shift association, daily attendance view | Staff can clock in/out |
| Sprint 6.2 | Shift management: define shifts, assign staff, shift calendar | Branch managers can schedule |
| Sprint 6.3 | Leave management: request submission, approval workflow, leave balance | Leave requests handled digitally |
| Sprint 6.4 | Performance reviews: auto-populated metrics, manager review form, scoring | Monthly performance tracking |
| Sprint 6.5 | Payroll: salary computation, allowances/deductions, approval workflow, payslip | Monthly payroll processed |

**Milestone:** Full HR module operational. Staff attendance, leave, performance, and payroll managed through the platform.

### Phase 7: Analytics & Polish (Weeks 13–14)
**Goal:** Comprehensive reporting, compliance module, final polish.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 7.1 | Sales analytics: revenue charts, branch comparison, trend analysis, export | Data-driven decision making |
| Sprint 7.2 | Inventory reports: consumption trends, variance analysis, cylinder utilization | Inventory optimization |
| Sprint 7.3 | Compliance module: NMDPRA permit tracking, renewal alerts, document storage | Regulatory compliance managed |
| Sprint 7.4 | Notification system: in-app notifications, email notifications for key events | Everyone informed automatically |
| Sprint 7.5 | Final polish: loading states, error handling, edge cases, performance optimization | Production-ready platform |

**Milestone:** Platform is production-ready with full analytics, compliance tracking, and polished UX.

### Phase 8: Launch & Stabilization (Weeks 15–16)
**Goal:** Deploy to production, train staff, monitor and fix issues.

| Sprint | Tasks | Deliverable |
|---|---|---|
| Sprint 8.1 | Production deployment: custom domain, SSL, environment config, seed data | Platform live at maliqueoilgas.com |
| Sprint 8.2 | Staff training: create training materials, conduct training sessions | Staff comfortable using the system |
| Sprint 8.3 | Monitoring: error tracking, performance monitoring, user feedback collection | Issues caught and resolved quickly |
| Sprint 8.4 | Bug fixes and adjustments based on real-world usage | Platform stabilized |

**Milestone:** Platform live and operational. All branches using the system.

---

## 8. Deployment & Infrastructure

### 8.1 Vercel Deployment

| App | Domain | Purpose |
|---|---|---|
| web | maliqueoilgas.com (or customer.maliqueoilgas.com) | Customer-facing website |
| admin | admin.maliqueoilgas.com | Staff/admin dashboard |
| rider | rider.maliqueoilgas.com | Dispatch rider mobile app |

**Vercel Configuration:**
- Preview deployments for every PR (staging environment)
- Production branch: main
- Environment variables: Supabase URL, anon key, Paystack keys
- Edge runtime for API routes where possible (faster response times)

### 8.2 Supabase Configuration

**Project Settings:**
- Region: closest to Nigeria (eu-west-1 or us-east-1 for lowest latency)
- Database: PostgreSQL 15+ with PostGIS extension
- Auth: email/password, JWT expiry 7 days for admin/staff, 30 days for customers
- Storage: 4 buckets (avatars, products, receipts, activity)
- Realtime: enabled for orders, deliveries, notifications, inventory tables

**Backups:**
- Supabase automatic daily backups (included in Pro plan)
- Point-in-time recovery available

### 8.3 Domain & DNS

```
maliqueoilgas.com              → Vercel (web app)
admin.maliqueoilgas.com        → Vercel (admin app)
rider.maliqueoilgas.com        → Vercel (rider app)
api.maliqueoilgas.com          → Supabase (if custom API needed)
```

### 8.4 Environment Variables

**web app:**
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY (server-side only)
- PAYSTACK_PUBLIC_KEY
- PAYSTACK_SECRET_KEY
- PAYSTACK_WEBHOOK_SECRET

**admin app:**
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY

**rider app:**
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY

---

## 9. Cost Estimates

### Monthly Operating Costs

| Service | Plan | Cost (USD/month) | Notes |
|---|---|---|---|
| Vercel | Pro | $20 | 3 apps, preview deployments |
| Supabase | Pro | $25 | 8GB database, 250MB storage, unlimited API |
| Domain (.com) | Annual | ~$12/year (~$1/month) | maliqueoilgas.com |
| Paystack | Transaction | 1.5% + ₦100 per transaction | Only on successful payments |
| **Total** | | **~$46/month** | Excluding payment processing fees |

### One-Time Setup Costs

| Item | Cost | Notes |
|---|---|---|
| Domain registration | ~$12 | First year |
| Supabase setup | $0 | Included in Pro plan |
| Vercel setup | $0 | Included in Pro plan |

### Development Timeline Cost

| Phase | Duration | Cumulative |
|---|---|---|
| Phase 1: Foundation | 2 weeks | Week 2 |
| Phase 2: Branch Ops | 2 weeks | Week 4 |
| Phase 3: Inventory | 2 weeks | Week 6 |
| Phase 4: Delivery | 2 weeks | Week 8 |
| Phase 5: Customer Portal | 2 weeks | Week 10 |
| Phase 6: HR | 2 weeks | Week 12 |
| Phase 7: Analytics & Polish | 2 weeks | Week 14 |
| Phase 8: Launch | 2 weeks | Week 16 |
| **Total** | **16 weeks (4 months)** | |

---

## 10. Risk Assessment & Mitigation

### Risk 1: Data Loss or Corruption
**Probability:** Low | **Impact:** Critical
**Mitigation:** Supabase automatic daily backups. Point-in-time recovery. No VCS on project files (move unwanted changes to Recycle Bin, never delete). All destructive database operations wrapped in transactions.

### Risk 2: Payment Integration Failures
**Probability:** Medium | **Impact:** High
**Mitigation:** Paystack has excellent Nigerian market coverage. Webhook retry mechanism for failed notifications. Manual payment verification as fallback (staff confirms transfer receipt). Multiple payment methods supported so one failure doesn't block all orders.

### Risk 3: Staff Resistance to Adoption
**Probability:** Medium | **Impact:** High
**Mitigation:** Simple, intuitive UI designed for low-tech-literacy users. Training phase built into sprint plan (Phase 8). Start with one branch as pilot before rolling out to all. POS interface designed for speed (under 30 seconds per order).

### Risk 4: Inventory Discrepancies (Theft/Fraud)
**Probability:** High (industry-wide problem) | **Impact:** High
**Mitigation:** Automated variance detection (expected vs. actual stock). Every transaction tied to specific staff member via audit trail. Centralized pricing (staff can't change prices). Real-time monitoring dashboard for owner. Shift-based reconciliation reports.

### Risk 5: Supabase Latency from Nigeria
**Probability:** Low | **Impact:** Medium
**Mitigation:** Supabase Pro includes CDN and edge functions. Choose closest region. Supabase client has built-in caching. For the admin dashboard (used during business hours), latency is acceptable. Customer-facing pages use Next.js ISR (Incremental Static Regeneration) for fast load times.

### Risk 6: Scope Creep
**Probability:** High | **Impact:** Medium
**Mitigation:** This blueprint defines the MVP scope. New feature requests go into a backlog for post-launch consideration. Each phase has clear deliverables and milestones. No phase starts until the previous phase's milestone is met.

---

## 11. Key Performance Indicators (Post-Launch)

### Business KPIs
- **Daily Revenue per Branch** — tracked in real-time, compared against targets
- **Order Volume** — online vs. phone vs. walk-in ratio (target: 30% online within 3 months)
- **Delivery Success Rate** — target: 95%+ on-time delivery
- **Customer Retention** — repeat order rate (target: 60%+ within 6 months)
- **Inventory Variance** — target: less than 1% unexplained loss

### Technical KPIs
- **Page Load Time** — target: under 2 seconds (LCP)
- **Uptime** — target: 99.9% (Supabase Pro SLA)
- **Error Rate** — target: less than 0.1% of transactions
- **Order Processing Time** — target: under 30 seconds from creation to confirmation

---

## 12. Appendix

### A. LPG Cylinder Sizes Reference (Nigeria)

| Size | Target Market | Approx. New Cylinder Price | Refill Price Range |
|---|---|---|---|
| 3 kg | Students, single occupants | ₦12,000–15,000 | ₦4,700–5,000 |
| 5 kg | Small households | ₦18,000–22,000 | ₦7,500–8,500 |
| 6 kg | Popular residential | ₦20,000–25,000 | ₦9,000–10,000 |
| 12.5 kg | Most common — average households | ₦35,000–45,000 | ₦19,000–21,000 |
| 25 kg | Large households, small businesses | ₦55,000–70,000 | ₦38,000–40,000 |
| 50 kg | Commercial kitchens, industrial | ₦95,000–120,000 | ₦75,000–80,000 |

### B. NMDPRA Compliance Checklist
- Site Suitability Approval (per branch)
- Engineering Design Approval
- Construction Permit
- License to Operate (annual renewal)
- Cylinder re-certification (every 5 years per SON standards)
- Staff LPG handling certification
- Emergency response plan (per branch)
- Insurance documentation

### C. Database Schema Summary
- 20 tables, 16 enum types, 50+ RLS policies
- 11 helper functions, 6 business logic triggers
- 5 convenience views, 80+ indexes
- Full schema file: `malique_schema.sql` (2,000+ lines, ready for Supabase SQL Editor)

### D. Competitive Landscape
Existing players in Nigerian LPG delivery: Refill.NG, NaijaGasOnline, Smart Energies, HydroGas. Most are platform/aggregator models. Malique's advantage: own stations + own delivery fleet = better margins and quality control. The ERP system gives operational visibility that competitors lack.

---

*This blueprint is a living document. As development progresses, each section should be updated to reflect actual decisions and outcomes.*
