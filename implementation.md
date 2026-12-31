# Gym Management System — In-Depth Implementation Plan

> **One web app, two portals, one shared database.**
> The **Admin Portal** (owner, managers, reception, accountants, trainers) and the **Customer Portal** (members) operate over a single real-time database so any change in one portal reflects immediately in the other.

---

## Table of Contents

1. [System Overview & Architecture](#1-system-overview--architecture)
2. [Recommended Tech Stack](#2-recommended-tech-stack)
3. [Roles & Permissions Matrix (RBAC)](#3-roles--permissions-matrix-rbac)
4. [Core End-to-End Workflows](#4-core-end-to-end-workflows)
5. [Financial Management, Billing, GST & Profit & Loss (P&L)](#5-financial-management-billing-gst--profit--loss-pl)
6. [Packages, Memberships & Service Credits](#6-packages-memberships--service-credits)
7. [Classes, Slots & Waitlist System](#7-classes-slots--waitlist-system)
8. [Face Recognition Check-In & Biometric Privacy](#8-face-recognition-check-in--biometric-privacy)
9. [Staff, Shifts, Payroll & Trainer Commissions](#9-staff-shifts-payroll--trainer-commissions)
10. [Automation Engine & Messaging](#10-automation-engine--messaging)
11. [Growth, Retention & CRM](#11-growth-retention--crm)
12. [Additional Operational Modules (Pro Features)](#12-additional-operational-modules-pro-features)
13. [Database Schema Blueprint](#13-database-schema-blueprint)
14. [API Structure & Real-Time Events](#14-api-structure--real-time-events)
15. [Portal Page Maps (Admin & Customer Sitemaps)](#15-portal-page-maps-admin--customer-sitemaps)
16. [Phased Implementation Roadmap](#16-phased-implementation-roadmap)
17. [Security, Compliance & Edge Cases](#17-security-compliance--edge-cases)
18. [Testing & Production Launch Checklist](#18-testing--production-launch-checklist)

---

## 1. System Overview & Architecture

```mermaid
flowchart TB
    subgraph Clients["Clients (Single Web App / PWA)"]
        AP["Admin Portal<br/>(Owner / Staff / Trainers)"]
        CP["Customer Portal<br/>(Members)"]
        KIOSK["Entrance Check-In Kiosk<br/>(Camera Tablet / Webcam)"]
    end

    subgraph Backend["Application Backend"]
        API["REST / tRPC API Server<br/>(Auth, RBAC, Business Logic)"]
        WS["Real-Time Engine<br/>(WebSockets / SSE)"]
        JOB["Job Scheduler & Queue<br/>(Cron + BullMQ / Redis)"]
        FACE["Face Recognition Service<br/>(Embeddings + Liveness)"]
        PDF["Document Generator<br/>(GST Invoices, Receipts, Payslips)"]
    end

    subgraph Data["Data Layer"]
        DB[("PostgreSQL<br/>(Single Source of Truth + pgvector)")]
        REDIS[("Redis<br/>(Cache, Queues, Rate Limits)")]
        OBJ[("Object Storage<br/>(Photos, KYC Docs, Receipts, PDFs)")]
    end

    subgraph External["External Integrations"]
        WA["WhatsApp Business API"]
        SMS["SMS Gateway (DLT-Compliant)"]
        EMAIL["Email Provider (SES / Resend / SMTP)"]
        PAY["Payment Gateway (Razorpay / Cashfree)"]
    end

    AP <--> API
    CP <--> API
    KIOSK <--> API
    AP <-.-> WS
    CP <-.-> WS
    KIOSK <-.-> WS

    API --> DB
    API --> REDIS
    API --> OBJ
    API --> FACE
    API --> PDF
    API --> PAY

    JOB --> DB
    JOB --> WA
    JOB --> SMS
    JOB --> EMAIL
    JOB --> WS
```

### Core Architectural Principles
- **Single Source of Truth:** All writes go to PostgreSQL inside transactions. No duplicate databases or manual syncing between portals.
- **Immediate Reflection:** Any mutation (payment logged, membership frozen, class booked, check-in alert triggered) publishes a real-time event via WebSockets/SSE so open Admin and Customer tabs update live without a page refresh.
- **Multi-Branch Ready:** Every primary table includes `branch_id` so the gym can start with 1 location and scale to multiple branches without a schema rewrite.
- **Audit-First Design:** Financial records, late-fee waivers, refunds, biometric access, and role changes are append-only/logged with actor ID, timestamp, reason, and before/after snapshot.
- **Idempotency & Concurrency:** Payments, cron reminders, waitlist promotions, and session-pack decrements use idempotency keys and row-level locking (`SELECT ... FOR UPDATE`) to prevent double-charging, duplicate reminders, or overbooking.

---

## 2. Recommended Tech Stack

| Layer | Recommended Choice | Rationale |
|---|---|---|
| **Frontend (Dual Portal)** | Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui | Single codebase with route groups `(admin)` and `(portal)` plus `(kiosk)`, PWA support for members, fast SSR/CSR. |
| **State & Real-Time** | TanStack Query + WebSockets (Socket.IO / Supabase Realtime / Pusher) | Optimistic updates, cache invalidation on real-time events, instant reception alerts. |
| **Backend API** | Next.js API Routes / Route Handlers or NestJS / Fastify | Clean modular services (`members`, `billing`, `accounting`, `classes`, `automation`, `biometrics`). |
| **Database** | PostgreSQL 16 + `pgvector` + Prisma / Drizzle ORM | ACID transactions for money/P&L/bookings, `pgvector` for fast face embedding similarity search. |
| **Queue & Scheduler** | Redis + BullMQ | Reliable cron jobs (daily expiry check, late fees, reminders), retries with exponential backoff, rate-limiting for WhatsApp/SMS. |
| **Object Storage** | S3-compatible (Cloudflare R2 / AWS S3 / MinIO) | Private signed URLs for KYC documents, health declarations, expense receipts, invoices, member photos. |
| **Face Recognition** | Dedicated Python microservice (InsightFace / ArcFace + anti-spoofing) or trusted cloud API | Decoupled CPU/GPU workload; raw photos stay encrypted separately from face embeddings. |
| **PDF Generation** | React-PDF / Playwright / Puppeteer | Crisp GST-compliant tax invoices, credit notes, payment receipts, payslips, and P&L statements. |
| **Payments** | Razorpay / Cashfree (for online Customer Portal payments + UPI links) | Supports UPI, cards, netbanking, webhooks for automatic settlement. Manual cash/UPI/card logging stays built-in. |
| **Messaging** | WhatsApp Cloud API / Gupshup / Interakt, MSG91/Twilio (SMS), Resend/SES (Email) | Template management, delivery webhooks, Indian DLT compliance. |

---

## 3. Roles & Permissions Matrix (RBAC)

Permissions are enforced at the **API/database layer**, never just hidden in the UI. Every staff member logs into the Admin Portal and sees only what their role permits.

| Module / Action | Owner | Manager | Receptionist | Accountant | Trainer / Coach | Member (Customer Portal) |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Dashboard KPIs (Ops)** | Full | Full | Limited | Financial | Own Schedule | Own Summary |
| **Profit & Loss (P&L) & Net Margins** | Full | View (optional) | ❌ | Full | ❌ | ❌ |
| **Members: View / Create / Edit** | Full | Full | Full | View | Assigned Only | Own Profile |
| **Members: Delete / Archive** | Full | ❌ | ❌ | ❌ | ❌ | Request Only |
| **Biometrics: Register / Delete Face** | Full | Full | Register w/ Consent | ❌ | ❌ | View Consent / Revoke |
| **Health Declaration & KYC Docs** | Full | Full | Upload / View | ❌ | Health Alerts Only | Upload Own |
| **Packages: Create / Edit Pricing** | Full | View | ❌ | View | ❌ | View Public Plans |
| **Memberships: Assign / Renew / Upgrade** | Full | Full | Full | ❌ | ❌ | Self-Serve Renew/Upgrade |
| **Memberships: Freeze / Transfer** | Full | Approve | Request | ❌ | ❌ | Request Freeze |
| **Payments: Log (Cash/UPI/Card/Part)** | Full | Full | Log Only (No Edit/Del) | Full | ❌ | Online Pay Own Dues |
| **Payments: Refund / Void / Edit** | Full | Request | ❌ | Approve w/ Note | ❌ | ❌ |
| **Late Fees: Configure Rules** | Full | ❌ | ❌ | View | ❌ | ❌ |
| **Late Fees: Waive** | **Owner Only** | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Expenses: Log (w/ Receipt)** | Full | Full | Petty Cash Only | Full | ❌ | ❌ |
| **Expenses: Approve / Delete** | Full | Up to Limit | ❌ | Review | ❌ | ❌ |
| **Cash Drawer / Shift Handover** | Full | Full | Open / Close Own | Verify | ❌ | ❌ |
| **Staff & Roles Management** | Full | Non-Owner | ❌ | ❌ | ❌ | ❌ |
| **Staff Attendance & Shifts** | Full | Full | Mark Own | View | Mark Own | ❌ |
| **Salaries, Advances & Commissions** | Full | View Team | Own Only | Full (Process) | Own Only | ❌ |
| **Classes & Service Slots** | Full | Full | Book / Manage | ❌ | Assigned Batches | Book / Cancel Own |
| **Check-In Alerts & Manual Override** | Full | Full | Full | ❌ | ❌ | ❌ |
| **Growth CRM (Call List / Win-Back)** | Full | Full | Assigned Calls | ❌ | Assigned Clients | ❌ |
| **Automation & Broadcast Notices** | Full | Send Notices | ❌ | ❌ | ❌ | Manage Opt-In |
| **Audit Logs & Exports** | Full | Limited | ❌ | Financial Logs | ❌ | ❌ |

> **Design Note:** Support **custom permission toggles** on top of base roles so the owner can allow a trusted senior receptionist to approve freezes or view daily collection totals without granting full Manager access.

---

## 4. Core End-to-End Workflows

### 4.1 Member Joining & Onboarding

```mermaid
sequenceDiagram
    actor Staff as Reception / Admin
    participant AP as Admin Portal
    participant DB as PostgreSQL
    participant Face as Face Service
    participant PDF as Invoice Engine
    participant Msg as WhatsApp/Email/SMS
    actor Mem as New Member

    Staff->>AP: Create profile (photo, emergency contact, health form, KYC docs)
    AP->>DB: Save member record (status: onboarding)
    Staff->>AP: Capture signed biometric consent + scan face
    AP->>Face: Send capture for liveness + embedding
    Face-->>DB: Store encrypted embedding + consent timestamp
    Staff->>AP: Assign package (1/3/4/6/12 mo) + start date
    AP->>DB: Calculate expiry date, GST breakup, dues
    Staff->>AP: Log payment (UPI/Card/Cash, full or partial)
    AP->>DB: Record payment + update balance due
    AP->>PDF: Generate sequential GST invoice PDF
    AP->>Msg: Send welcome message, GST invoice & Customer Portal login
    Msg-->>Mem: Login link / OTP + invoice
```

**Checklist captured during onboarding:**
- Personal details: full name, phone (unique/verified), email, DOB, gender, address, occupation.
- Emergency contact: name, relationship, phone.
- Health declaration (PAR-Q): medical conditions, injuries, medications, doctor clearance flag, signed timestamp.
- Documents: ID proof (Aadhaar/PAN/Passport/DL masked & encrypted), waiver form, minor guardian consent (if under 18).
- Profile photo (display) + biometric face registration (only after **written/e-signed consent** is stored).
- Package assignment: start date, auto-computed expiry date, discount/coupon applied (with approval), add-on session packs (PT, massage, physio, steam).
- Payment: full or split/part-payment (with installment due dates), mode (UPI/Card/Cash/Bank Transfer), reference/UTR number.
- Auto-generated GST invoice + portal credentials (magic link or phone OTP login).

---

### 4.2 Daily Face Check-In & Reception Alerts

```mermaid
flowchart TD
    A["Member approaches entrance camera"] --> B["Camera captures frame & checks liveness"]
    B --> C{"Face matched?"}
    C -- "No" --> D["Prompt retry or manual lookup<br/>(Phone / Member ID / QR Code)"]
    D --> E{"Found?"}
    E -- "No" --> F["Show 'Unregistered Visitor' alert at reception"]
    E -- "Yes" --> G["Fetch membership & dues status"]
    C -- "Yes" --> G

    G --> H{"Cooldown check<br/>(last scan < 30 min?)"}
    H -- "Yes" --> I["Log duplicate tap, show 'Already Checked In'"]
    H -- "No" --> J{"Check Status"}

    J -- "Active & Dues Paid" --> K["Mark Attendance<br/>Green welcome screen + name & days left<br/>(Optional: turnstile relay pulse)"]
    J -- "Active w/ Partial Dues Due" --> L["Mark Attendance (configurable)<br/>Amber banner + real-time reception alert"]
    J -- "Expiring Soon (≤ 7 days)" --> M["Mark Attendance<br/>Friendly renewal reminder on screen"]
    J -- "Grace Period (Overdue)" --> N["Alert Reception (Red/Amber)<br/>Show pending dues + late fee<br/>Staff chooses Allow Once or Hold"]
    J -- "Frozen" --> O["Alert Reception<br/>Ask to unfreeze or hold"]
    J -- "Expired / Blocked / Cancelled" --> P["Red Stop Screen + Instant Reception Alert<br/>Show expiry date, dues & quick 'Renew' button"]
```

**Real-time Reception Alert Card includes:**
- Member photo, name, phone, membership status badge.
- Exact reason (`Expired 4 days ago`, `₹2,500 due — overdue`, `Frozen until 12 Jan`).
- One-click actions: **Log Payment**, **Renew Now**, **Allow Once (with reason)**, **Unfreeze**.

---

### 4.3 Customer Portal Workflows
- **Home Overview:** Active plan card, remaining days progress bar, dues banner (if any), next booked class/service slot, streak / monthly visits count.
- **Attendance History:** Calendar heatmap + timestamped check-in/out log.
- **Invoices & Payments:** View/download GST invoices, see payment history, pending installments, late fees, and pay online via UPI/card (immediately updates Admin Portal).
- **Membership Actions:** Self-serve **Renew**, **Upgrade** (shows prorated credit math before payment), and **Request Freeze** (with dates & reason; routes to Admin approval queue).
- **Class Booking (Zumba, Yoga, CrossFit):** Live seat counts, instant booking, cancellation (respecting cutoff window), and **Waitlist** join/auto-promotion notifications.
- **Service Slot Booking & Session Packs:** Book Massage, Physiotherapy, Steam, or Personal Training slots. Shows remaining credits (e.g., `7 / 12 PT sessions left`) and decrements automatically after completion/check-in.
- **Profile & Consent:** Update emergency contact, view health declaration, upload documents, view/revoke biometric face consent, manage WhatsApp/SMS/Email preferences.
- **Notices & Offers:** View holiday timings, gym announcements, new packages, and personalized win-back/renewal offers.

---

## 5. Financial Management, Billing, GST & Profit & Loss (P&L)

This is the financial heart of the Admin Portal, designed so authorized staff can accurately **log every rupee coming in and going out**, and the owner gets a real-time, trustworthy **Profit & Loss (P&L)** view.

### 5.1 Payment Logging (Incoming Money)
Every payment can be logged manually at reception or automatically via online gateway webhook.

**Fields captured on every payment log:**
- **Receipt / Transaction Number** (auto-generated sequential ID).
- **Member / Customer** (or walk-in for POS/day pass).
- **Linked Invoice / Purpose:** Membership plan, upgrade proration, renewal, late fee, PT/spa session pack, locker fee, freeze fee, transfer fee, supplements/merchandise (POS), day pass.
- **Amount Paid** (supports full, partial/installment, and multi-mode **split payments**, e.g., ₹2,000 Cash + ₹3,000 UPI on a ₹5,000 invoice).
- **Payment Mode:** UPI, Card (Debit/Credit), Cash, Bank Transfer (NEFT/IMPS), Cheque, Store Credit.
- **Reference / UTR / Last 4 Digits:** Mandatory for non-cash modes for bank reconciliation.
- **Payment Date & Received By:** Exact timestamp + logged-in staff user ID.
- **Branch / Cash Register:** Ties cash collections to the staff member's active shift drawer.
- **Proof Attachment (Optional):** Screenshot of UPI transfer or card slip.
- **Notes / Internal Remarks.**

**Special Financial Flows:**
- **Part-Payments & Installment Plans:** Define custom schedules (e.g., 50% today, 25% day 15, 25% day 30). Automated reminders trigger before each installment due date.
- **Advance Payments / Wallet Credits:** Overpayments or early deposits sit as member credit for future invoices.
- **Discounts & Coupons:** Flat or percentage discounts with role-based approval caps (e.g., Reception up to 5%, Manager up to 15%, Owner unlimited).
- **Refunds & Credit Notes:** Never delete a paid invoice. Issue a formal **Credit Note / Refund** linked to the original invoice, requiring reason + Accountant/Owner approval.

### 5.2 GST Invoicing & Tax Compliance
- Configurable GST profile: Gym legal name, GSTIN, state code, registered address, bank/UPI QR for invoices.
- **HSN / SAC Codes:** Configure per item type (e.g., gym memberships, PT services, spa/massage, supplements/merchandise with different GST slabs like 5%, 12%, 18%).
- **Tax Split:** Automatic **CGST + SGST** (intra-state) or **IGST** (inter-state) calculation.
- **Sequential Series:** Immutable FY-scoped invoice numbering (e.g., `GYM/26-27/0001`).
- **Inclusive vs Exclusive Pricing:** Global or per-package toggle so displayed prices match business practice.
- **Exports:** Monthly **GSTR-1 / Tax Summary** CSV/Excel export ready to hand to the gym's CA/accountant.

### 5.3 Expense Logging (Outgoing Money)
A dedicated **Expenses & Purchases** module lets authorized staff record every business cost with receipt proof.

**Default Expense Categories (customizable):**
- Facility: Rent, Electricity, Water, Internet, Maintenance & Repairs, Housekeeping/Cleaning.
- Equipment: New Equipment, AMC / Servicing, Spare Parts.
- People: Staff Salaries, Trainer Commissions, Freelance Instructors, Staff Welfare/Uniforms.
- Marketing & Growth: Meta/Google Ads, Flyers/Banners, Referral Payouts, Events.
- Inventory / COGS: Supplements, Beverages, Merchandise, Towels/Consumables.
- Admin & Software: Software/SaaS Subscriptions, Payment Gateway Fees, Bank Charges, Accounting/Legal/CA Fees, Insurance, Licenses.
- Petty Cash / Misc.

**Features:**
- Log vendor name, bill/invoice number, GST paid on purchase (for **Input Tax Credit** tracking), amount, payment mode, category, date, and uploaded bill photo/PDF.
- **Recurring Expenses:** Auto-generate monthly drafts for fixed costs (rent, internet, software, AMC) so P&L is never understated.
- **Approval Workflow:** Reception logs petty cash up to a limit; Accountant/Owner approves larger expenses.
- **Paid vs Payable (Vendor Bills):** Track unpaid vendor bills so the owner sees upcoming payables alongside dues.

### 5.4 Daily Cash Drawer & Shift Handover
Eliminates cash leakage and end-of-day confusion:
1. Shift starts → Staff logs **Opening Cash Float** (e.g., ₹2,000).
2. During shift → Every cash payment logged adds to expected cash; every cash petty-expense or cash refund subtracts from expected cash.
3. Shift ends → Staff counts physical cash and enters **Actual Closing Cash**.
4. System calculates **Variance (Over / Short)** and requires a note if non-zero.
5. Manager/Owner signs off the closing report.

### 5.5 Profit & Loss (P&L) Dashboard & Financial Reports
The Owner and Accountant get a comprehensive, filterable **P&L Statement** (by Today / This Week / This Month / Quarter / Financial Year / Custom Range, and per Branch):

```text
PROFIT & LOSS STATEMENT (Example Structure)
──────────────────────────────────────────────────────────
REVENUE (INCOME)
  + Membership Packages (New & Renewals)         ₹X,XX,XXX
  + Personal Training & Session Packs              ₹XX,XXX
  + Wellness Services (Massage, Physio, Steam)     ₹XX,XXX
  + Day Passes & Drop-Ins                          ₹XX,XXX
  + Retail / Supplements / Merchandise (POS)       ₹XX,XXX
  + Late Fees, Freeze & Transfer Fees              ₹XX,XXX
  + Locker Rentals                                 ₹XX,XXX
  - Discounts & Coupons                          (₹XX,XXX)
  - Refunds / Credit Notes                       (₹XX,XXX)
  ────────────────────────────────────────────────────────
  TOTAL NET REVENUE (Excl. GST)                  ₹X,XX,XXX

COST OF GOODS SOLD (COGS) / DIRECT COSTS
  - Supplements & Merchandise Cost                 ₹XX,XXX
  - Trainer PT / Class Commissions                 ₹XX,XXX
  - Payment Gateway Fees                           ₹XX,XXX
  ────────────────────────────────────────────────────────
  GROSS PROFIT (Gross Margin %)                  ₹X,XX,XXX

OPERATING EXPENSES (OPEX)
  - Staff Salaries & Benefits                      ₹XX,XXX
  - Rent & Lease                                   ₹XX,XXX
  - Utilities (Electricity, Water, Internet)       ₹XX,XXX
  - Equipment Maintenance & AMC                    ₹XX,XXX
  - Marketing & Advertising                        ₹XX,XXX
  - Housekeeping, Supplies & Petty Cash            ₹XX,XXX
  - Software, Legal & Other Admin                  ₹XX,XXX
  ────────────────────────────────────────────────────────
  TOTAL OPERATING EXPENSES                       ₹X,XX,XXX

NET PROFIT / (LOSS) (Net Margin %)               ₹X,XX,XXX
──────────────────────────────────────────────────────────
TAX SUMMARY (Separately Tracked)
  GST Collected (Output)                           ₹XX,XXX
  GST Paid on Expenses (Input Credit)              ₹XX,XXX
  Net GST Payable Estimate                         ₹XX,XXX
```

**Additional Financial Analytics & Views:**
- **Cash Basis vs Accrual Basis Toggle:** See *actual money collected today* vs *revenue earned/amortized over the active membership period* (crucial when selling 12-month plans upfront!).
- **Deferred Revenue Tracker:** Know how much of upfront annual cash is still "unearned" liability.
- **Pending Dues & Aging Report:** Bucketed into `0–7 days`, `8–15 days`, `16–30 days`, `31+ days` overdue with quick WhatsApp reminder buttons.
- **Collection by Payment Mode:** Pie/bar chart of UPI vs Card vs Cash vs Bank Transfer.
- **Revenue by Source / Plan / Trainer:** Identify highest-margin packages and top-performing staff.
- **Month-over-Month (MoM) & Year-over-Year (YoY) Trends:** Compare revenue, expenses, and net profit over time.
- **One-Click Exports:** PDF P&L report, Excel/CSV ledger dump, Daybook (all transactions chronologically), Invoice Register, Expense Register.

### 5.6 Late Fee Management
- Configurable **Grace Period** (e.g., 3 days or 5 days after due date/expiry).
- Configurable **Late Fee Rule:** Flat fee (e.g., ₹200), percentage of due (e.g., 5%), or daily escalating fee (e.g., ₹50/day capped at ₹500).
- Applied **automatically** by the daily scheduler when `today > due_date + grace_period` and `balance_due > 0`.
- Triggers escalating reminders on WhatsApp/SMS/Email.
- **Owner-Only Waiver:** Reception, Managers, and Accountants *cannot* waive late fees. Only the **Owner** role can waive a late fee, and the system requires a **mandatory waiver reason** saved permanently in the audit log.

---

## 6. Packages, Memberships & Service Credits

### 6.1 Package Types
- Standard durations: **1, 3, 4, 6, and 12-month** plans (plus custom days, e.g., 14-day trial, day pass).
- Special plans: Couple/family, corporate, student, off-peak (morning/afternoon-only access).
- Add-on / Standalone **Session Packs**: e.g., 12 PT sessions, 5 massage sessions, 10 physio sessions, 10 steam sessions (with pack validity window).
- Configurable per package: price, GST slab, access hours, allowed classes/services, freeze allowance (max days & fee), transferability, included PT/spa credits.

### 6.2 Membership Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Pending: Assigned (awaiting start date or initial payment)
    Pending --> Active: Start date reached & payment settled/partial allowed
    Active --> ExpiringSoon: ≤ 7 days remaining
    ExpiringSoon --> Active: Renewed / Upgraded
    ExpiringSoon --> GracePeriod: Expiry date passed
    Active --> Frozen: Freeze approved & start date reached
    Frozen --> Active: Freeze ended (expiry auto-extended)
    GracePeriod --> Active: Dues + late fee paid / renewed
    GracePeriod --> Expired: Grace period ended
    Expired --> Active: Win-back / Renewal paid
    Active --> Transferred: Ownership transferred to another member
    Active --> Cancelled: Cancelled / refunded
```

### 6.3 Core Membership Operations
- **Freeze (Hold):** Member requests or staff creates. Enforces min/max freeze days per plan, optional freeze fee, pauses check-in access during freeze, and **automatically extends the expiry date** by the exact number of frozen days.
- **Upgrade & Proration:** Calculates unused value of the current plan `(plan_price / total_days) × remaining_days`, applies it as a credit toward the new plan, calculates net payable + GST difference, and logs the adjustment cleanly.
- **Transfer:** Moves remaining days of a transferable plan to a new/existing member. Captures consent from both parties, charges optional transfer fee, requires new member's KYC + health declaration + face registration, archives old assignment, and records audit trail.
- **Renewal (Early / On-Time / Late):** Early renewals stack cleanly onto the current expiry date (`new_start = old_expiry + 1 day`) so members never lose remaining days.

---

## 7. Classes, Slots & Waitlist System

### 7.1 Group Classes (Zumba, Yoga, CrossFit)
- Recurring weekly templates (e.g., *Yoga — Mon/Wed/Fri 6:30 AM, Studio A, Coach Ananya, Capacity 20*).
- Exception overrides: substitute instructor, holiday cancellation, special workshop.
- Capacity limits enforced strictly with DB row locks.
- **Booking & Cancellation Rules:** e.g., booking opens 7 days ahead, free cancellation up to 2 hours before start; late cancel/no-show flagged (configurable max no-shows before cooldown).
- **Waitlist Automation:**
  1. When a batch is full, members join the FIFO **Waitlist**.
  2. When a booked member cancels, slot #1 on the waitlist is either **auto-enrolled** or given a timed **confirmation window** (e.g., 30 minutes via WhatsApp/push notification).
  3. If unconfirmed within the window, the slot passes to #2 automatically.
- **Trainer Attendance Marking:** Trainers mark `present` / `absent` / `late_cancel` on their mobile-friendly Admin view.

### 7.2 1-on-1 Service Slots (Massage, Physiotherapy, Steam, PT)
- Resource-based conflict detection: prevents double-booking a **trainer/therapist** OR a **room/steam cabin** OR the **member**.
- Linked directly to member's **Session Pack**:
  - Booking reserves 1 session credit (`reserved`).
  - Completion/check-in deducts 1 session credit (`used`).
  - Timely cancellation releases the credit back (`available`).
- Automatically computes **commission trigger** for the trainer/therapist upon completed session.

---

## 8. Face Recognition Check-In & Biometric Privacy

### 8.1 Recognition Pipeline
1. **Enrollment:** Written/e-signed consent recorded first → capture 3–5 angled photos → run quality check (lighting, blur, single face) → generate normalized **face embedding vector** (e.g., 512-dim float array) → encrypt and store in `member_biometrics`.
2. **Check-In:** Entrance camera detects face → runs lightweight **liveness / anti-spoofing** check (rejects printed photos or phone screens) → generates embedding → queries `pgvector` for nearest active match above strict cosine similarity threshold → triggers membership/dues rules.
3. **Cooldown & Anti-Tailgating:** Configurable cooldown (e.g., 30 min) prevents double-attendance logs; optional turnstile/door-strike HTTP/MQTT relay pulse only fires on green status.
4. **Offline Fallback:** If internet drops briefly, kiosk caches a lightweight status snapshot locally and queues attendance logs to sync once connectivity returns.
5. **Non-Biometric Fallback:** Always supports QR code (in Customer Portal), Phone Number, or Member ID lookup at reception for members who decline biometrics or have recognition issues.

### 8.2 Biometric Consent & Privacy (DPDP Act Ready)
- Explicit, timestamped, **written/e-signed consent** before any biometric template is created.
- Separate storage for display photos and encrypted biometric embeddings.
- **Revoke & Purge:** If a member withdraws consent or requests deletion, embeddings are permanently wiped immediately and their account switches to QR/ID check-in.
- Strict RBAC: Only Owner, Manager, and authorized Reception can trigger enrollment; raw embeddings are never exposed to the browser or trainers.

---

## 9. Staff, Shifts, Payroll & Trainer Commissions

- **Staff Profiles:** Role, contact, KYC docs, bank/UPI details, emergency contact, joining date, employment type (full-time, part-time, freelance).
- **Shift Scheduling:** Define shifts (Morning, Evening, Split, Rotational), assign weekly rosters, track leave requests and holidays.
- **Staff Attendance:** Check-in/out via kiosk (face or PIN) or Admin Portal; auto-computes late arrivals, early exits, absences, and overtime.
- **Salary Structure:** Monthly base salary, hourly rate, allowances, PF/ESI/TDS deductions (optional), staff salary advances/loans (with auto-installment deduction).
- **Commission Engine:**
  - **PT / Service Session Commission:** Fixed ₹ or % per completed session (differentiated by trainer tier).
  - **Membership Sales Incentive:** % of package value sold (credited on payment collection, clawed back on refund).
  - **Group Class Payout:** Flat fee per batch conducted + optional per-attendee bonus.
- **Payroll Run:** Monthly draft calculates `Base + Overtime + Commissions + Bonuses - Absence Deductions - Advances` → Owner/Accountant reviews & approves → generates PDF payslips → **posts directly to P&L expenses** (no double-entry!).

---

## 10. Automation Engine & Messaging

A centralized **Scheduler + Job Queue** runs daily (plus event-driven triggers) with full delivery logging and retry logic.

### 10.1 Daily Automated Schedule
| Time (Local) | Job Name | Action |
|---|---|---|
| `00:05` | Membership State Sync | Activate due `pending` plans, end completed `frozen` plans (extending expiry), move expired plans to `grace_period` or `expired`. |
| `00:15` | Late Fee Processor | Identify overdue dues past grace period; apply configured late fee; log audit event. |
| `00:30` | Absence Detection | Flag active members with 0 check-ins in the last **7–10 days**; add to Retention Call List. |
| `08:00` | Expiry & Dues Reminders | Send WhatsApp, SMS & Email at **T-7, T-3, T-1, T-0 (on day), and T+1/T+3/T+7 (after expiry)** + installment due reminders. |
| `08:30` | Birthday & Anniversary Greetings | Send personalized wishes (with optional birthday coupon). |
| `09:00` | Win-Back Campaigns | Send targeted offers to expired members (e.g., 15, 30, 60 days expired). |
| `Every 5 min` | Class / Waitlist Reminders | 2-hour pre-class reminders, waitlist promotion offers, window expiry rollovers. |
| `1st of Month` | Recurring Expense Drafts | Generate draft monthly bills (rent, utilities, AMC, SaaS) for accounting review. |

### 10.2 Messaging Architecture & Guardrails
- **Multi-Channel Fallback:** Prefer WhatsApp → fallback to SMS if undelivered → Email for receipts/invoices/formal notices.
- **Template Management:** Editable message templates with variables (`{{first_name}}`, `{{plan_name}}`, `{{expiry_date}}`, `{{due_amount}}`, `{{late_fee}}`, `{{pay_link}}`).
- **Quiet Hours:** Never send marketing/reminder blasts late at night (e.g., allowed 08:00–21:00 only).
- **Idempotency:** Unique key `(member_id, trigger_type, milestone, date)` prevents sending the same T-3 reminder twice if a job retries.
- **Opt-Out Respect:** Honor per-channel opt-out flags (while still allowing critical transactional receipts).
- **Broadcast Notices:** Owner/Manager can schedule holiday timings, maintenance closures, new packages, and promotional offers to *All*, *Active*, *Expired*, *Specific Plan*, or *Specific Class* segments.
- **Delivery Logs:** View `queued`, `sent`, `delivered`, `read`, `failed` status per message with failure reason.

---

## 11. Growth, Retention & CRM

### 11.1 Absence Call List (Churn Prevention)
- Automatically populates members who are **active** (not frozen) and have **no check-in for 7–10 days** (threshold configurable).
- Auto-assigns calls to Reception or the member's assigned Trainer.
- Displays member name, photo, phone, last visit date, days absent, remaining plan days, and past call notes.
- Staff logs call outcome: `Reached — Coming Back`, `Travelling / Busy`, `Injury / Health`, `Dissatisfied (Escalate)`, `Freeze Requested`, `No Answer`, `Callback Scheduled`.
- Auto-removes member from the list once they check in again or freeze their membership.

### 11.2 Expired Member Win-Back
- Segments expired members by time since expiry (`1–14d`, `15–30d`, `31–60d`, `60+d`) and past spend.
- Sends targeted offers (e.g., *0 joining fee*, *10% off 6-month plan*, *free PT trial session*) with trackable promo codes.
- Measures **conversion rate** and **recovered revenue** directly on the Growth dashboard.

### 11.3 Lead / Enquiry Management (Walk-ins & Ads)
- Capture walk-ins, Instagram/WhatsApp enquiries, phone leads, and referral leads.
- Track pipeline stage: `New` → `Contacted` → `Trial Booked` → `Trial Completed` → `Follow-Up` → `Converted` / `Lost` (with lost reason).
- Convert a lead directly into a full Member profile in one click without re-typing data.

---

## 12. Additional Operational Modules (Pro Features)

Adding these makes the Admin Portal truly complete for day-to-day gym ownership:

1. **POS & Inventory (Supplements / Merch / Drinks):** Track stock quantity, cost price (COGS), selling price, GST slab, expiry dates for supplements, low-stock alerts, and instant counter sales that feed straight into P&L.
2. **Locker Management:** Assign lockers to members, track key deposit (refundable liability), monthly/quarterly rental fee, and auto-flag lockers tied to expired memberships.
3. **Equipment & Asset Register:** Track treadmills, bikes, racks, AC units, steam generators — purchase date, warranty expiry, AMC vendor, scheduled maintenance reminders, and downtime/repair tickets.
4. **Workout Plans & Body Measurements (Optional Trainer Add-on):** Record weight, BMI, body fat %, measurements, progress photos, and assign workout/diet plans visible in the Customer Portal.
5. **Announcements & Notice Board:** Pin urgent alerts (e.g., *AC repair tomorrow 2–4 PM*) to the Customer Portal banner + push/WhatsApp.
6. **Referral Program:** Give each member a referral code; track referred leads and automatically issue wallet credit or free days upon conversion.
7. **Support / Feedback / Complaints Inbox:** Members submit feedback or equipment issue reports from their portal; Admin tracks status (`open` → `in_progress` → `resolved`).
8. **Immutable Audit Log:** Searchable timeline of sensitive actions (who edited what, when, from which IP, old value vs new value).
9. **Backup & Disaster Recovery:** Automated daily encrypted PostgreSQL dumps + weekly restore verification + object storage versioning.

---

## 13. Database Schema Blueprint

Core PostgreSQL schema overview (all operational tables carry `id`, `branch_id`, `created_at`, `updated_at`, and soft-delete where appropriate):

```mermaid
erDiagram
    BRANCH ||--o{ USER : employs
    BRANCH ||--o{ MEMBER : registers
    BRANCH ||--o{ PACKAGE : offers
    BRANCH ||--o{ EXPENSE : incurs

    MEMBER ||--o| MEMBER_BIOMETRIC : has
    MEMBER ||--o{ MEMBER_DOCUMENT : uploads
    MEMBER ||--o{ MEMBERSHIP : holds
    MEMBER ||--o{ ATTENDANCE : logs
    MEMBER ||--o{ INVOICE : billed
    MEMBER ||--o{ SESSION_PACK : owns
    MEMBER ||--o{ CLASS_BOOKING : books
    MEMBER ||--o{ SERVICE_BOOKING : schedules

    PACKAGE ||--o{ MEMBERSHIP : defines
    MEMBERSHIP ||--o{ FREEZE_REQUEST : pauses

    INVOICE ||--o{ INVOICE_ITEM : contains
    INVOICE ||--o{ PAYMENT : settled_by
    INVOICE ||--o{ LATE_FEE : accrues
    INVOICE ||--o{ CREDIT_NOTE : refunded_by

    STAFF ||--o{ SHIFT_ATTENDANCE : tracks
    STAFF ||--o{ PAYROLL_ITEM : paid
    STAFF ||--o{ COMMISSION_LOG : earns

    CLASS_SCHEDULE ||--o{ CLASS_SESSION : generates
    CLASS_SESSION ||--o{ CLASS_BOOKING : fills
    CLASS_SESSION ||--o{ CLASS_WAITLIST : queues
```

### Complete Table List by Domain

| Domain | Tables |
|---|---|
| **Org & Auth** | `branches`, `users`, `roles`, `permissions`, `role_permissions`, `sessions`, `audit_logs` |
| **Members & Biometrics** | `members`, `emergency_contacts`, `health_declarations`, `member_documents`, `biometric_consents`, `member_biometrics` (`vector(512)` encrypted), `leads` |
| **Packages & Memberships** | `packages`, `memberships`, `membership_freezes`, `membership_transfers`, `service_definitions`, `session_packs`, `session_pack_ledger`, `lockers`, `locker_assignments` |
| **Attendance & Kiosk** | `member_attendance`, `checkin_alerts`, `kiosk_devices` |
| **Billing & Accounting** | `invoices`, `invoice_items`, `payments`, `payment_allocations`, `installment_schedules`, `credit_notes`, `late_fee_rules`, `late_fees`, `coupons`, `wallet_ledger`, `expense_categories`, `vendors`, `expenses`, `recurring_expenses`, `cash_shifts` |
| **Inventory / POS** | `products`, `inventory_batches`, `stock_movements`, `pos_sales` |
| **Staff & Payroll** | `staff_profiles`, `shifts`, `staff_schedules`, `staff_attendance`, `leave_requests`, `commission_rules`, `commission_logs`, `staff_advances`, `payroll_runs`, `payroll_items` |
| **Classes & Services** | `studios_rooms`, `class_schedules`, `class_sessions`, `class_bookings`, `class_waitlist`, `service_bookings` |
| **Automation & Growth** | `message_templates`, `notification_jobs`, `notification_logs`, `broadcast_campaigns`, `call_list_items`, `call_logs`, `winback_offers` |
| **Ops & Misc** | `equipment_assets`, `maintenance_tickets`, `feedback_tickets`, `member_measurements`, `workout_plans` |

**Key Indexes & Constraints:**
- Unique: `(branch_id, phone)` on `members`, `(branch_id, invoice_number)` on `invoices`, `(idempotency_key)` on `payments` and `notification_logs`.
- Vector index (HNSW/IVFFlat) on `member_biometrics.embedding` for sub-100ms matching.
- Composite index on `member_attendance (member_id, checked_in_at DESC)` for fast absence call-list queries.
- Composite index on `memberships (branch_id, status, expiry_date)` for daily cron scans.

---

## 14. API Structure & Real-Time Events

### REST / Route Handler Groups
```text
/api/auth/*               Login (Password/OTP/Magic Link), logout, refresh, me
/api/admin/dashboard/*    Live KPIs, collections, check-in summary, alerts
/api/members/*            CRUD, KYC upload, health form, timeline, consent
/api/biometrics/*         Enroll, verify, revoke/delete (strict RBAC)
/api/packages/*           Plans, pricing, GST slabs, session pack defs
/api/memberships/*        Assign, renew, upgrade (proration preview), freeze, transfer
/api/checkin/*            Face scan match, QR/manual lookup, override, alert resolution
/api/billing/*            Invoices, payment logging (split/partial), refunds, credit notes, PDF
/api/late-fees/*          Rules, pending fees, owner-only waiver
/api/accounting/*         Expenses, recurring bills, vendors, cash shifts, P&L, GSTR export
/api/pos/*                Products, stock adjustments, counter sales
/api/staff/*              Profiles, shifts, attendance, leaves, advances, commissions, payroll
/api/classes/*            Schedules, sessions, bookings, cancellations, waitlist
/api/services/*           PT/massage/physio/steam slot availability & bookings
/api/automation/*         Templates, reminder rules, broadcasts, delivery logs
/api/growth/*             Absence call list, call logs, win-back campaigns, leads
/api/portal/*             Member-scoped endpoints (profile, dues, online pay, bookings, history)
/api/webhooks/*           Payment gateway webhooks, WhatsApp/SMS delivery callbacks
```

### Real-Time WebSocket / SSE Channels
- `branch:{id}:alerts` → Fires immediately on expired/unpaid/frozen check-in scan.
- `branch:{id}:attendance` → Live entrance feed on Admin dashboard.
- `branch:{id}:classes:{sessionId}` → Live seat count & waitlist updates on both portals.
- `branch:{id}:finance` → Live revenue/collection counter updates when online or desk payments land.
- `member:{id}:updates` → Pushes instant updates to the Member's open Customer Portal (payment confirmed, freeze approved, waitlist promoted, invoice ready).

---

## 15. Portal Page Maps (Admin & Customer Sitemaps)

### Admin Portal (`/admin/*`)
- **Dashboard:** Today's check-ins, live alerts feed, today's revenue (Cash/UPI/Card), pending dues, expiring in 7 days, quick-action buttons (`+ New Member`, `+ Log Payment`, `+ Log Expense`, `Manual Check-In`).
- **Live Check-In & Alerts:** Full-screen reception monitor showing camera/kiosk events, red/amber alerts, quick resolution actions.
- **Members:** Searchable list, filters (Active/Expiring/Grace/Expired/Frozen/Dues), Member Detail page with tabs: *Overview, Memberships, Payments & Invoices, Attendance, Classes & Packs, Health & Docs, Biometrics, Notes & Call Logs, Audit History*.
- **Packages & Services:** Manage 1/3/4/6/12-mo plans, session packs, coupons, freeze/transfer rules.
- **Billing & Payments:** Log payment modal (supports split mode), Invoices list, Pending Dues & Installments, Refunds & Credit Notes, Late Fees & Owner Waiver Queue.
- **Accounting & P&L:** Profit & Loss Statement (Cash vs Accrual), Expenses & Bills, Recurring Expenses, Vendors, Cash Drawer / Shift Handover, GST Summary & CA Exports.
- **POS & Inventory:** Products, stock in/out, low-stock alerts, quick counter checkout.
- **Classes & Slots:** Weekly timetable (Zumba/Yoga/CrossFit), batch roster & attendance, waitlists, PT/Massage/Physio/Steam calendar.
- **Staff & Payroll:** Staff directory, roles & permissions, shift roster, attendance, leaves, commission ledger, advances, monthly payroll runs & payslips.
- **Growth & Automation:** Absence Call List (7–10 days), Win-Back Campaigns, Leads Pipeline, Reminder Rules & Templates, Broadcast Notices, Message Delivery Logs.
- **Operations:** Lockers, Equipment & Maintenance Tickets, Member Feedback.
- **Settings & Audit:** Branch info, GST config, payment gateway & messaging API keys, kiosk devices, immutable audit logs.

### Customer Portal (`/portal/*`)
- **Home:** Active membership status, days remaining, dues alert, upcoming classes/slots, quick actions.
- **My Membership:** Plan details, renew/upgrade with proration preview, request freeze, session pack balances.
- **Classes & Bookings:** Browse Zumba/Yoga/CrossFit batches, book/cancel/join waitlist; book PT, massage, physio, or steam slots.
- **Attendance:** Calendar view + history log.
- **Invoices & Dues:** GST invoice PDFs, payment receipts, pending installments, online payment button.
- **Progress (Optional):** Body measurements, workout/diet plans.
- **Notices & Offers:** Holiday timings, gym announcements, win-back/renewal coupons.
- **Profile & Privacy:** Photo, emergency contact, health declaration, documents, biometric consent toggle, notification preferences.

### Check-In Kiosk (`/kiosk`)
- Distraction-free full-screen camera interface for entrance tablet/PC.
- Instant color-coded visual & audio feedback (Green = Welcome, Amber = Dues/Expiring, Red = See Reception).
- Optional QR / Phone lookup button when camera can't match.

---

## 16. Phased Implementation Roadmap

### Phase 1 — Foundation, Core Ops & Billing (Weeks 1–4)
- Monorepo / Next.js setup, PostgreSQL + Prisma/Drizzle schema, auth & RBAC.
- Member CRUD, photo, emergency contact, health declaration, KYC doc uploads.
- Packages (1/3/4/6/12 mo), membership assignment, expiry calculation, freeze/upgrade/transfer.
- Payment logging (UPI/Card/Cash, partial & split), sequential GST invoice PDF generation.
- Basic Admin Dashboard + Basic Customer Portal (view plan, attendance, invoices, dues).
- **Exit Criteria:** A member can be onboarded, billed with a GST invoice, and immediately see their plan & invoice in the Customer Portal.

### Phase 2 — Check-In, Classes & Service Slots (Weeks 5–7)
- Face recognition service + `pgvector` matching + written consent capture + revocation.
- Entrance `/kiosk` view + real-time WebSocket reception alert feed + manual QR/Phone fallback.
- Zumba/Yoga/CrossFit batch schedules, capacity locking, cancellations, and FIFO waitlist auto-promotion.
- PT/Massage/Physio/Steam resource-aware booking + session pack countdown ledger.
- **Exit Criteria:** Active members welcome in via face check-in; expired/unpaid members fire instant reception alerts; full classes queue & promote waitlists cleanly.

### Phase 3 — Financial Depth, P&L & Staff Payroll (Weeks 8–10)
- Expense & vendor logging with receipt uploads + recurring expenses + approval workflow.
- Cash drawer shift open/close reconciliation.
- Full **Profit & Loss (P&L)** dashboard (cash vs accrual toggle), GST Input/Output summary, aging report, CA exports.
- Staff profiles, shifts, attendance, commission rules (PT/sales/class), advances, payroll runs & payslips posting to P&L.
- Optional POS / Supplements inventory + Locker management.
- **Exit Criteria:** Every incoming rupee and outgoing expense is tracked; owner can view accurate monthly net profit and approve payroll.

### Phase 4 — Automation, Late Fees & Growth CRM (Weeks 11–12)
- Redis + BullMQ scheduler & WhatsApp/SMS/Email integrations with DLT templates and delivery webhooks.
- Daily reminders (T-7, T-3, T-1, T-0, overdue), birthday wishes, holiday notices, broadcast campaigns.
- Late fee automation (grace period, escalating reminders, **owner-only waiver** with audit trail).
- Absence call list (7–10 days), call outcome logging, win-back offers, lead pipeline.
- Online payment gateway integration (Razorpay/Cashfree) in Customer Portal.
- **Exit Criteria:** End-to-end hands-free daily automation runs reliably with idempotent retries, delivery tracking, and auditability.

### Phase 5 — Hardening, Mobile Polish & Launch (Week 13+)
- PWA polish for Customer Portal and Trainer view.
- Load testing, security audit (RBAC pen-test, biometric encryption check), backup restore drill.
- Staff training, initial member data import, kiosk hardware calibration, parallel run & go-live.

---

## 17. Security, Compliance & Edge Cases

### Key Edge Cases to Handle Explicitly
- **Two simultaneous bookings for the last class seat:** Prevent with transactional row lock (`FOR UPDATE`).
- **Duplicate payment click / webhook retry:** Enforce idempotency key on payment creation and gateway webhooks.
- **Early renewal before expiry:** Stack onto existing `expiry_date + 1 day`, never overwrite remaining days.
- **Refund after commission payout:** Automatically create a negative commission adjustment entry.
- **Member check-in while frozen:** Prompt reception to unfreeze (with remaining days recalculated) or deny entry.
- **Offline kiosk during ISP outage:** Queue check-ins locally in IndexedDB and sync safely on reconnect.
- **Owner-only late fee waiver:** Enforce role check on the backend API and return `403 Forbidden` for every other role; require non-empty `waiver_reason`.
- **Biometric deletion request:** Hard-delete embedding vector immediately while preserving non-biometric invoice/attendance records required for tax law.

### Security Baseline
- HTTPS everywhere, strict CSP & CORS, rate limiting on OTP/login/kiosk APIs.
- Password hashing with Argon2id; short-lived JWT/session cookies (`HttpOnly`, `Secure`, `SameSite`).
- Encrypted-at-rest storage for KYC docs, health declarations, and biometric embeddings; access via short-lived signed URLs.
- Full immutable audit trail on financial mutations, waivers, refunds, and permission changes.

---

## 18. Testing & Production Launch Checklist

- [ ] Unit tests for expiry math, freeze extension, upgrade proration, GST split (CGST/SGST vs IGST), late fee accrual, and commission calculation.
- [ ] Integration tests for split/part-payment allocation, refund/credit note balance updates, and P&L aggregation accuracy (cash vs accrual).
- [ ] Concurrency tests for last-seat class booking and duplicate webhook handling.
- [ ] RBAC authorization tests confirming non-owners receive `403` on late-fee waivers, P&L endpoints (when restricted), and biometric exports.
- [ ] Scheduler idempotency tests ensuring re-running the daily cron sends zero duplicate reminders or double late fees.
- [ ] Real-world kiosk lighting/angle test for face recognition + anti-spoof check + fallback flow.
- [ ] Automated daily DB backup + verified test restore to staging.
- [ ] WhatsApp template approval & Indian SMS DLT registration completed before go-live.
