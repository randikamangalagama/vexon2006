# Vexon Studio Management System — Complete Build Guide

**Purpose:** This document is a full specification and developer guide for rebuilding the Vexon Studio Management System as a native Windows desktop application using C# and .NET. Every feature, screen, field, business rule, database table, and behaviour described here exists and is in use in the production system. Nothing has been omitted.

---

## 1. Application Overview

**Application Name:** Vexon Studio Management System  
**Version:** 1.0.0  
**Studio Name:** Vexon Photography / Vexon Studios  
**Location:** Colombo, Sri Lanka  
**Contact (on invoices):** hello@vexonstudios.com · +94 77 000 0000  

**Purpose:**  
A fully offline desktop management system for a photography and videography studio. There is no cloud, no login, no internet requirement. All data lives in a local SQLite database on the user's Windows machine. The application manages clients, orders (bookings), financial records, equipment inventory, service packages, monthly reports, and business analytics.

**Currency:** All monetary values are in Sri Lankan Rupees (Rs.). Under no circumstances should USD or any other currency symbol appear in the UI.

**Partners:** The studio is run by two partners — **Dilshan** and **Tharusha** — who split profits 50/50. The system has a dedicated "Partner Pockets" feature that tracks each partner's profit share, how much has been paid out to them, and what is still pending.

---

## 2. Technology Stack (C# Implementation)

| Layer | Recommended Choice |
|---|---|
| UI Framework | WPF (Windows Presentation Foundation) with MVVM pattern, or WinUI 3 |
| Language | C# 12 / .NET 8 |
| Database | SQLite via `Microsoft.Data.Sqlite` or `System.Data.SQLite` |
| ORM | Entity Framework Core 8 with SQLite provider |
| Charts | LiveCharts2 (WPF) or OxyPlot |
| PDF/Print | Windows PrintDialog + HTML-to-print via WebView2, or FastReport / RDLC |
| DI Container | Microsoft.Extensions.DependencyInjection |
| Packaging | MSIX installer or single-file self-contained .exe |
| App Settings | `appsettings.json` or the registry for DB path override |

---

## 3. Database Location

- **Default path:** `%APPDATA%\VexonStudio\vexon.db`
- **Override:** Environment variable `SQLITE_DB_PATH` or an entry in app settings
- **Schema creation:** The database and all tables must be auto-created on first launch. The user should never need to run any migration command.
- **Foreign keys:** `PRAGMA foreign_keys = ON` must be set on every connection.

---

## 4. Database Schema

All tables use `INTEGER PRIMARY KEY AUTOINCREMENT` as their ID column. All timestamps are stored as Unix epoch integers. All monetary values are stored as `REAL` (double). Boolean values are stored as `INTEGER` (0 or 1).

### 4.1 `clients`

```sql
CREATE TABLE IF NOT EXISTS clients (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL DEFAULT '',
    phone       TEXT NOT NULL,
    address     TEXT,
    notes       TEXT,
    created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);
```

### 4.2 `orders`

```sql
CREATE TABLE IF NOT EXISTS orders (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code          TEXT NOT NULL UNIQUE,
    client_id           INTEGER NOT NULL REFERENCES clients(id),
    service_type        TEXT NOT NULL,        -- 'photography', 'videography', 'both'
    sub_type            TEXT,                 -- e.g. 'Wedding Photography'
    package_name        TEXT,
    event_date          TEXT NOT NULL,        -- 'YYYY-MM-DD'
    event_time          TEXT,                 -- 'HH:MM'
    event_end_time      TEXT,
    editing_deadline    TEXT,
    event_location      TEXT,
    duration            REAL,                 -- hours
    amount              REAL NOT NULL DEFAULT 0,
    deposit_paid        REAL,
    status              TEXT NOT NULL DEFAULT 'pending',
    payment_status      TEXT NOT NULL DEFAULT 'unpaid',
    payment_method      TEXT,                 -- reference / transaction ID
    payment_mode        TEXT NOT NULL DEFAULT 'cash',
    notes               TEXT,
    deliverables        TEXT,
    indoor_outdoor      TEXT,                 -- 'indoor', 'outdoor', 'both'
    camera_equipment    TEXT,
    editing_style       TEXT,
    number_of_subjects  INTEGER,
    shooting_mode       TEXT,
    story_type          TEXT,
    color_grading       TEXT,
    audio_recording     INTEGER DEFAULT 0,    -- boolean
    music_included      INTEGER DEFAULT 0,    -- boolean
    aspect_ratio        TEXT,                 -- '16:9', '9:16', '1:1', '4:3', '21:9'
    created_at          INTEGER NOT NULL DEFAULT (unixepoch())
);
```

**Order status values:** `pending`, `confirmed`, `in_progress`, `completed`, `fully_completed`, `cancelled`  
**Payment status values:** `unpaid`, `deposit_paid`, `fully_paid`  
**Payment mode values:** `cash`, `bank_transfer`, `cheque`, `online`, `other`

**Order codes** are auto-generated in the format `PHO-XXXXXX` for photography, `VID-XXXXXX` for videography, `MIX-XXXXXX` for both, where XXXXXX is a random 6-character alphanumeric string. They are unique and never change after creation.

### 4.3 `budget_entries`

```sql
CREATE TABLE IF NOT EXISTS budget_entries (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    type         TEXT NOT NULL,        -- 'income' or 'expense'
    category     TEXT NOT NULL,
    description  TEXT NOT NULL,
    amount       REAL NOT NULL,
    date         TEXT NOT NULL,        -- 'YYYY-MM-DD'
    payment_mode TEXT NOT NULL DEFAULT 'cash',
    reference    TEXT,
    order_id     INTEGER,              -- optional link to an order
    pocket_name  TEXT,                 -- 'Dilshan' or 'Tharusha' (partner pocket)
    created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);
```

**Income categories:** Photography Services, Videography Services, Portrait Sessions, Wedding Package, Corporate Package, Print Sales, Licensing/Rights, Consultation Fee, Rush Fee, Other  
**Expense categories:** Equipment, Software/Subscriptions, Travel/Fuel, Marketing/Ads, Contractors/Freelancers, Office/Studio Rent, Utilities, Insurance, Props/Supplies, Education/Training, Other

### 4.4 `equipment`

```sql
CREATE TABLE IF NOT EXISTS equipment (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    name              TEXT NOT NULL,
    brand             TEXT,
    model             TEXT,
    category          TEXT NOT NULL DEFAULT 'other',
    serial_number     TEXT,
    purchase_date     TEXT,
    purchase_price    REAL,
    status            TEXT NOT NULL DEFAULT 'available',
    condition         TEXT DEFAULT 'excellent',
    next_maintenance  TEXT,            -- 'YYYY-MM-DD'
    notes             TEXT,
    is_owned          INTEGER NOT NULL DEFAULT 1,   -- 1=owned, 0=wishlist
    created_at        INTEGER NOT NULL DEFAULT (unixepoch())
);
```

**Equipment categories:** `camera_body`, `lens`, `lighting`, `audio`, `drone`, `stabilizer`, `memory_storage`, `computer`, `accessories`, `other`  
**Status values:** `available`, `in_use`, `maintenance`, `needs_repair`, `retired`  
**Condition values:** `excellent`, `good`, `fair`, `poor`  
**`is_owned = 0`** means the item is on the wishlist (not yet purchased).

### 4.5 `packages`

```sql
CREATE TABLE IF NOT EXISTS packages (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    service_type TEXT NOT NULL,    -- 'photography', 'videography', 'both'
    sub_type     TEXT,
    name         TEXT NOT NULL,
    price        REAL NOT NULL DEFAULT 0,
    description  TEXT,
    is_active    INTEGER NOT NULL DEFAULT 1,
    created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);
```

### 4.6 `monthly_reports`

```sql
CREATE TABLE IF NOT EXISTS monthly_reports (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    year             INTEGER NOT NULL,
    month            INTEGER NOT NULL,
    generated_at     INTEGER NOT NULL DEFAULT (unixepoch()),
    total_income     REAL DEFAULT 0,
    total_expenses   REAL DEFAULT 0,
    net_profit       REAL DEFAULT 0,
    total_orders     INTEGER DEFAULT 0,
    completed_orders INTEGER DEFAULT 0,
    report_data      TEXT,             -- JSON blob of the full report
    UNIQUE(year, month)
);
```

---

## 5. Navigation & Screens

The application has a persistent left sidebar with navigation links to all sections. The sidebar uses a dark theme (near-black background). The currently active section is highlighted.

**Sidebar navigation items (in order):**
1. Dashboard
2. Orders
3. Clients
4. Calendar
5. Budget & Finance
6. Equipment
7. Service Packages
8. Monthly Report
9. Insights
10. Data & Backup

---

## 6. Screen-by-Screen Specification

---

### 6.1 Dashboard

The dashboard is the home screen. It displays a real-time overview of the studio's performance.

**KPI Cards (top row, 4 cards):**
- **This Month Revenue** — Sum of `amount` from orders where `event_date` is in the current month. Shows count of orders this month below.
- **Pending Orders** — Count of orders where `status = 'pending'`. Shows count of confirmed orders below.
- **Photography** — Total count of all orders where `service_type = 'photography'`.
- **Videography** — Total count of all orders where `service_type = 'videography'`.

**Monthly Revenue Bar Chart:**
- X-axis: Jan through Dec (abbreviations)
- Y-axis: Revenue in Rs. (formatted as `Rs. Xk`)
- Data: For each month, sum of `amount` from orders with `event_date` in that month and year
- Bar color: primary accent (amber/gold)

**Recent Orders Panel:**
- Shows the 6 most recently created orders
- Each row shows: client name, sub-type (category), amount (Rs.), status badge
- Clicking a row navigates to that order's detail screen

**Income, Expenses & Profit Line Chart (annual):**
- Three lines: Income (green), Expenses (red), Profit (amber dashed)
- Data from `budget_entries` grouped by month
- Y-axis formatted as `Rs. Xk`

**Partner Pockets Section:**
Partners are **Dilshan** and **Tharusha**.

The section has a month/year picker (defaults to current month). For each partner, a card shows:
- **Profit Share** — 50% of net profit for the selected month (net profit = total income − total expenses from `budget_entries`)
- **Received** — Sum of `budget_entries.amount` where `pocket_name = partnerName` and `type = 'income'` for that month
- **Pending** — Profit Share minus Received (minimum 0)

Each partner card has:
- An **Add** button that opens a dialog to record a direct deposit into that partner's pocket. Fields: Amount (Rs.), Payment Mode (Cash / Bank Transfer / Cheque / Online / Other), Reference (optional). This creates a `budget_entries` record with `type = 'income'`, `pocket_name = partnerName`.
- A **Print** button that generates a printable pocket receipt for the partner for that month, showing their profit share, received amount, and pending amount. The receipt is styled professionally with the Vexon Studios branding.

---

### 6.2 Orders List

**Header:** "Orders" title + "New Order" button (top right)

**Filter bar:**
- Search input: searches by order code, client name, or event location
- Service type dropdown: All Services / Photography / Videography / Photo + Video
- Status dropdown: All Statuses / Pending / Confirmed / In Progress / Completed / Cancelled

**Orders list (one row per order):**
- Service type icon (camera for photography, video camera for videography, stacked for both)
- Client name (large, bold)
- Order code (monospace, small, with # icon)
- Sub-type (e.g. "Wedding Photography")
- Event date (formatted as "May 13, 2026")
- Event location (if set)
- Amount (Rs., large, right-aligned)
- Payment status (coloured text: red=Unpaid, yellow=Deposit Paid, green=Fully Paid)
- Status badge

Clicking any row navigates to the Order Detail screen.

---

### 6.3 New Order Form

A single-page form with two tabs at the top: **Existing Client** and **New Client**.

**Existing Client tab:**
- Client search input (filters the dropdown)
- Client dropdown (shows name and phone)

**New Client tab (creates client and order together):**
- Full Name (required)
- Phone (required)
- Email
- Address
- Notes

**Order fields (same on both tabs):**

*Service Type* — Three large buttons: Photography | Videography | Photo + Video. Selecting one clears the sub-type.

*Category (sub-type)* — Dropdown. Options depend on service type:
- Photography: Wedding Photography, Pre-Wedding Shoot, Engagement Session, Birthday Photography, Baby Photoshoot, Portrait Session, Event Photography, Commercial Photography, Graduation Photography, Corporate Photography, Product Photography, Family Photography
- Videography: Wedding Film, Pre-Wedding Video, Engagement Video, Event Videography, Music Video, Corporate Video, Commercial Video, Documentary, Short Film, Birthday Party Film, Travel Film, Brand Video
- Both: all of the above combined

*Package Name* — Free text input. If active packages exist for the selected service type, a "Quick-fill from saved package" dropdown appears above the text field. Selecting a package auto-fills the Package Name field AND the Amount field.

*Schedule section:*
- Event Date (required) — date picker
- Editing Deadline — date picker
- Start Time — time input
- End Time — time input
- Duration (hours) — number input (step 0.5)
- Location / Venue — text input

*Financials section (Rs.):*
- Total Amount (required)
- Deposit (Rs.)
- Payment Mode (Cash / Bank Transfer / Cheque / Online / Other)
- Payment Status (Unpaid / Deposit Paid / Fully Paid)

*Photography Details* (shown only when service type is photography or both):
- Setting (Indoor / Outdoor / Both)
- Editing Style (free text, e.g. "Light & Airy, Moody")
- Number of Subjects
- Camera / Equipment (free text, e.g. "Sony A7IV, 85mm")

*Videography Details* (shown only when service type is videography or both):
- Shooting Mode (free text, e.g. "Cinematic, Drone")
- Story Type (free text)
- Color Grading (free text)
- Aspect Ratio (16:9 Widescreen / 9:16 Vertical / 1:1 Square / 4:3 Standard / 21:9 Cinematic)
- Audio Recording (checkbox)
- Music Included (checkbox)

*Deliverables & Notes:*
- Expected Deliverables (multiline text, e.g. "100 edited photos, 5-min highlight video")
- Internal Notes (multiline text)

On submit, the order is created with `status = 'confirmed'` and navigates to the Order Detail screen.

---

### 6.4 Order Detail Screen

**Header:**
- Client name (large), order code (monospace with # icon), status badge
- Sub-type and package name (if set) below

**Action buttons (top right):**
- **Mark Complete** — sets `status = 'completed'` (shown when not yet completed)
- **Mark Paid** — opens a dialog to mark the full balance as paid. Dialog fields: Payment Mode, Reference (optional), Partner Pocket (optional — if set, also creates a `budget_entries` income record linked to that pocket)
- **Fully Complete** — sets `status = 'fully_completed'` (shown only when status is completed AND payment_status is fully_paid)
- **PDF Receipt** — generates and opens a print dialog for the invoice (see Section 7)
- **Status dropdown** — inline dropdown to change status at any time
- **Edit button** — opens an edit dialog for the order details
- **Delete button** — confirmation dialog, then permanently deletes the order

**Status banner:** When `status = 'fully_completed'`, a green banner reads "Fully Completed — All event work delivered and full payment received."

**Main content (two-column layout):**

Left column (2/3 width):
- *Project Details card:* Category, Package, Event Date, Time (start → end), Editing Deadline (shown in red if overdue and not completed), Location, Duration
- *Photography Specs card* (if photography): Setting, Equipment, Editing Style, Subjects
- *Videography Specs card* (if videography): Shooting Mode, Color Grading, Aspect Ratio, Audio Recording, Music Included
- *Deliverables card* (if set)
- *Notes card* (if set)

Right column (1/3 width):
- *Financial Summary card:*
  - Total Amount: Rs. X
  - Deposit Paid: Rs. X (green)
  - Balance Due: Rs. X (large, amber)
  - Payment Mode
  - Payment Status (coloured badge)
- *Client card:*
  - Client avatar (initials, 2 letters)
  - Client name (link to client detail)
  - Phone, Email, Address

**Edit dialog** fields: Event Date, Start Time, End Time, Editing Deadline, Location, Duration, Notes, Deliverables, Package Name, Total Amount, Deposit Paid, Payment Mode, Payment Status.

---

### 6.5 Clients List

**Header:** "Clients" title + "New Client" button

**Search bar:** filters by name, phone, or email

**Clients list (one row per client):**
- Avatar (2-letter initials in a rounded square)
- Name (bold)
- Phone and email below
- Total number of orders
- Total lifetime value (Rs.)
- "View" link

**New Client form fields:**
- Full Name (required)
- Phone (required)
- Email
- Address
- Notes

---

### 6.6 Client Detail Screen

**Header:**
- Large avatar (2-letter initials)
- Client name, "Client since [Month Year]"
- Edit button (opens edit dialog), Create Order button, Delete button (with confirmation)

**Left column:**
- *Contact Info card:* Email (as mailto link), Phone, Address
- *Overview card:* Total Orders (count), Lifetime Value (Rs. sum of all order amounts), Notes

**Right column (full height):**
- *Order History card:* List of all orders for this client. Each row shows service type icon, sub-type, event date, amount, status badge. Clicking a row navigates to the order.

**Edit dialog fields:** Name, Email, Phone, Address, Notes.

---

### 6.7 Calendar View

**Layout:** Two-column. Left: monthly calendar. Right: event list for selected date.

**Calendar:**
- Standard monthly calendar grid
- Dates with at least one order are highlighted with a bold underline in the primary accent colour
- Navigating months fetches booking data for that month

**Event list (right panel):**
- Shows all orders on the selected date
- Each entry: start time (or "TBD"), duration, client name, sub-type, location, status badge
- Clicking an entry navigates to the order detail

---

### 6.8 Budget & Finance

**Header:** "Budget & Finance" + month/year pickers + "Export PDF" button + "Add Entry" button

**KPI cards (top):**
- Total Income — green
- Total Expenses — red
- Net Profit — amber/primary
- Cash In — sum of income entries with `payment_mode = 'cash'`
- Bank In — sum of income entries with `payment_mode = 'bank_transfer'`

All cards scoped to the selected month/year.

**Filter bar:**
- Search input
- Type filter: All / Income / Expense
- Payment mode filter: All / Cash / Bank Transfer / Cheque / Online

**Transactions list (left, 2/3 width):**
Each entry shows:
- Arrow icon (up=income, green; down=expense, red)
- Description (bold)
- Category badge, payment mode badge, date, reference (if set)
- Amount (+Rs. green for income, −Rs. red for expense)
- Print icon — prints a single-entry receipt
- Edit icon — opens edit dialog
- Delete icon

**Income by Category (right sidebar):**
- List of income categories with amounts and a percentage progress bar

**Expense by Category (right sidebar):**
- List of expense categories with amounts

**Add/Edit Entry dialog fields:**
- Type (Income / Expense) — disabled when editing
- Date
- Amount (Rs.)
- Category (context-sensitive list based on type)
- Description
- Payment Mode
- Reference / Transaction ID (optional)

**Export PDF:**
Generates a printable budget report for the selected month: studio name, month, summary boxes (Total Income, Total Expenses, Net Profit), full transactions table with columns: Date, Type, Category, Description, Payment Mode, Reference, Amount.

---

### 6.9 Equipment Manager

**Header:** "Equipment Manager" + two buttons: "Add Equipment" and "Add to Wishlist"

**KPI cards:**
- Total Items (count of owned items)
- Portfolio Value (Rs. sum of `purchase_price` for owned items)
- Maintenance Due (count of owned items where `next_maintenance` ≤ today + 14 days)
- Needs Attention (count of owned items where `status = 'needs_repair'` or `status = 'maintenance'`)

**Maintenance alert banner:** If any items have maintenance due within 14 days, a yellow alert banner lists them by name and date.

**Filter bar:**
- Search (by name or brand)
- Category dropdown (all categories)
- Status dropdown

**Tabs:**
- **Gear Inventory** — owned items (`is_owned = 1`)
- **Wishlist / To Purchase** — unowned items (`is_owned = 0`)

**Equipment card (per item):**
- Name (bold), brand and model (small)
- Status badge (colour-coded: green=Available, blue=In Use, yellow=Maintenance, orange=Needs Repair, grey=Retired)
- "Maintenance Due" badge (if applicable)
- Category label, condition (colour: green=Excellent, primary=Good, yellow=Fair, red=Poor)
- Serial number (monospace)
- Purchase price (Rs.)
- Next maintenance date
- Notes (italic)
- Edit and Delete buttons

**Add/Edit Equipment dialog fields:**
- Name (required)
- Brand
- Model
- Category (dropdown)
- Serial Number
- Purchase Date
- Purchase Price (Rs.)
- Status (for owned items only)
- Condition (for owned items only)
- Next Maintenance Date (for owned items only)
- Notes

---

### 6.10 Service Packages

**Header:** "Service Packages" + "Add Package" button

**Filter tabs:** All | Photography | Videography | Photography & Video

**Package cards (grid, 3 columns):**
- Package name (bold)
- Sub-type (small, below name)
- Service type badge (colour-coded: blue=Photography, purple=Videography, amber=Both)
- Price (large, Rs., primary colour)
- Description (truncated to 2 lines)
- Active/Inactive toggle with icon
- Edit and Delete buttons

**Add/Edit Package dialog fields:**
- Service Type (required)
- Sub-type / Category (free text)
- Package Name (required)
- Price (Rs., required)
- Description / What's included (multiline)
- Active checkbox (when checked, package appears in the New Order quick-fill dropdown)

**How packages connect to orders:**  
When creating a new order, if active packages exist for the selected service type, a "Quick-fill from saved package" dropdown appears. Selecting a package auto-fills the Package Name field and the Amount field with the package's price.

---

### 6.11 Monthly Report

**Header:** "Monthly Report" + month/year pickers + "Generate" button + "Download PDF" button (if report exists)

**End-of-month banner:** On the last day of the month, a notice prompts the user to generate and download the monthly report.

**Report generation:**  
Clicking "Generate" computes and saves a snapshot into `monthly_reports` (inserting or replacing). The snapshot captures:
- Total income (from `budget_entries` for that month)
- Total expenses (from `budget_entries` for that month)
- Net profit
- Total orders (event_date in that month)
- Completed orders
- New clients registered that month
- Full list of orders (as JSON)
- Full list of budget entries (as JSON)

**KPI cards (if report exists):**
- Total Income (green)
- Total Expenses (red)
- Net Profit (amber/primary)
- Orders (count)
- Completed (count, green)
- New Clients (count)

**Orders This Month table:** Order code, client name, sub-type, event date, status, amount.

**Transactions table:** Date, type, category, description, payment mode, amount.

**Download PDF:**
Generates a printable report: studio name, "Monthly Performance Report — [Month]", generation date, KPI boxes, orders table, transactions table.

---

### 6.12 Insights (Business Analytics)

**Header:** "Insights" + year picker + Refresh button

This screen performs deep analysis on all data and presents actionable insights across multiple tabs.

**Data loaded:** All orders, all clients, all budget entries. Monthly totals are computed locally (no server aggregation).

**Summary KPI cards (top):**
- Total Annual Revenue (Rs.)
- Total Profit (Rs.)
- Profit Margin (%)
- Total Orders
- Avg Order Value (Rs.)
- Client Retention (%)

With trend indicators (up/down arrows with % change vs previous period).

**Tabs:**

**Tab 1: Overview**
- Monthly Income/Expense/Profit area or line chart (full year)
- Service type pie chart (photography vs videography vs both — by count and revenue)
- Top 3 clients by lifetime revenue
- Order completion rate progress bar
- Unpaid revenue alert (Rs. outstanding across all orders)

**Tab 2: Economist**
Expert financial analysis in insight cards. Each card has:
- An icon, title, priority badge (Critical / Attention / Positive / Strategic / Note), time horizon badge (Immediate / This Quarter / Long-Term / Ongoing)
- Analysis text (3–5 sentences, context-aware and specific to the actual numbers)
- "Action" line with a concrete recommendation

Categories of insights:
- *Revenue Position* — classifies the studio's revenue stage (early-stage <100k, growing <500k, established 500k+) with market context
- *Profit Margin Analysis* — compares margin to 20–35% creative industry benchmark, calculates impact of a 12% price increase
- *Revenue Concentration Risk* — flags if top 3 clients represent >80% of revenue
- *Seasonal Pattern* — identifies peak and slow months, flags cash flow gaps
- *Month-over-Month Growth* — calculates average growth rate, flags if flat or negative

**Tab 3: Analyst**
Operational and client analysis:
- *Completion Rate* — orders completed vs total, flags cancellation rate
- *Average Order Value* — compares to thresholds (entry <5k, solid 5k–15k, premium 15k+), recommends add-ons
- *Client Retention* — repeat client %, compares to 25–35% industry benchmark
- *Customer Lifetime Value* — average spend of repeat clients
- *Break-Even Analysis* — how many orders per month needed to cover expenses

**Tab 4: Marketing**
- *Top Performing Service* — which service type generates most revenue
- *Booking Lead Time* — how far in advance clients typically book (derived from order creation date vs event date)
- Referral and repeat booking insights

**Business Health Score:**
A computed score from 0–100 based on:
- Profit margin (+25 if ≥50%, +15 if ≥30%, +5 if ≥10%, −5 if negative)
- Client retention (+12 if ≥30%, +6 if ≥15%)
- Completion rate (+10 if ≥90%, +5 if ≥70%)
- Outstanding payments (−8 if unpaid >30% of annual income)
- Revenue concentration (−8 if top 3 clients >80% of revenue and 3+ clients exist)
- Active months (+5 if ≥8 months with income)

Score displayed as a progress bar with label: 0–40 = Critical, 41–60 = Developing, 61–80 = Healthy, 81–100 = Excellent.

All insights are data-driven and update automatically when more data is added. If insufficient data exists, each card displays an appropriate message explaining what data is needed.

---

### 6.13 Data & Backup

**Header:** "Data & Backup"

**Safety notice banner:** "Export your database regularly — especially before resetting or reinstalling the app."

**Three cards:**

*Export Backup:*
- Button: "Download Backup"
- Downloads a JSON file named `vexon-backup-YYYY-MM-DD-HHmm.json`
- The JSON contains: `exportedAt`, `version: "2.0"`, and `data` with sub-keys: `clients`, `orders`, `budget`, `equipment`
- Each order in the export includes `clientPhone` and `clientEmail` (needed for re-import matching)
- After export, shows a green confirmation with the export timestamp
- The Clear Database button is locked until an export has been done in the current session

*Smart Import:*
- "Select Backup File" button opens a file picker (JSON only)
- Parses the JSON and imports all records using duplicate-detection rules:
  - Clients: matched by phone number OR email — duplicates are skipped but their old-ID → new-ID mapping is recorded
  - Orders: matched by order code — duplicates are skipped. Client ID is resolved using the ID map built during client import, then by phone/email match, then skipped if no match found
  - Budget entries: matched by description + date + amount — duplicates are skipped
  - Equipment: matched by serial number (if set), or name + brand + model — duplicates are skipped
- After import, shows results: X clients, X orders, X transactions, X equipment, X duplicates skipped

*Clear Database:*
- Permanently deletes ALL records from all tables
- Only enabled after an export has been done in the current session
- Requires a confirmation dialog ("This Cannot Be Undone")
- After clearing, resets the auto-increment sequences

---

## 7. Invoice / PDF Receipt

Generated from the Order Detail screen. Opens as a print dialog. Designed for A4 paper.

**Content:**
- Watermark: "VEXON STUDIOS" in large faint text diagonally across the page
- "PAID" stamp (diagonal, green, 13% opacity) if payment status is fully_paid
- **Header:** "vexon studios" logo text (lowercase, with the last "o" in blue), tagline "Photography & Videography", contact info (email, phone, city)
- **Invoice number block (top right):** Order code, "Invoice No" (INV-00001 format, zero-padded to 5 digits), Issue Date, Event Date, Editing Deadline (if set)
- **Gold accent bar** (horizontal gradient from amber to transparent)
- **Bill To block:** Client name (bold), email, phone, address
- **Project Details block:** Sub-type, Package Name (if set), Service type label, Event Date and Time, Location, Duration
- **Service table:** One row — package name or sub-type, Qty: 1, Amount: Rs. X. Includes deliverables and notes as sub-text.
- **Totals block (right-aligned):** Subtotal, Deposit Paid (in green, if any), Balance Due (large, bold)
- **Payment info bar:** Payment Mode, Payment Status badge, Total Contract, Reference (if set)
- **Footer:** Terms & Conditions (standard 5 clauses), Signature line
- **Page footer:** Studio contact info

**Terms & Conditions (verbatim):**
1. All outstanding balances are due in full before delivery of final edited files and media.
2. Deposits are non-refundable once event coverage has commenced.
3. Editing timelines are subject to the agreed schedule and scope.
4. Raw/unedited files are not included unless explicitly agreed in writing.
5. Vexon Studios retains the right to use shoot imagery for portfolio purposes unless otherwise agreed.

---

## 8. Print Features

The following screens have print/PDF export functionality:

| Screen | What is printed |
|---|---|
| Order Detail | Professional invoice (see Section 7) |
| Budget & Finance | Monthly budget report (summary + full transactions table) |
| Budget Entry | Single entry receipt (amount, type, category, description, date, payment mode, reference) |
| Partner Pocket | Monthly pocket receipt for one partner (profit share, received, pending) |
| Monthly Report | Full monthly performance report (KPIs + orders table + transactions table) |

All prints open a native print dialog. All documents carry the Vexon Studios branding.

---

## 9. Business Rules & Logic

### 9.1 Order Status Flow
```
pending → confirmed → in_progress → completed → fully_completed
                                               ↘ cancelled (from any status)
```
- `fully_completed` requires BOTH `status = 'completed'` AND `payment_status = 'fully_paid'`
- Status can be set directly via a dropdown at any time (no enforced state machine beyond the UI logic above)

### 9.2 Partner Profit Calculation
For a given month/year:
- `net_profit` = sum of all income budget entries for that month − sum of all expense budget entries for that month
- `profit_share` per partner = `net_profit × 0.5`
- `total_received` per partner = sum of `budget_entries.amount` where `pocket_name = partnerName` and `type = 'income'` for that month
- `pending_receivable` = MAX(0, `profit_share` − `total_received`)

### 9.3 Balance Due
`balance_due = amount - deposit_paid` (minimum 0 for display purposes)

### 9.4 Order Code Generation
Format: `{PREFIX}-{6 random alphanumeric characters}` where PREFIX is:
- `PHO` for photography
- `VID` for videography
- `MIX` for both

The code is generated at order creation time and must be unique (retry if collision).

### 9.5 Mark Fully Paid
When the user clicks "Mark Paid" on an order:
1. Sets `payment_status = 'fully_paid'` on the order
2. Optionally creates a `budget_entries` income record: type=income, category="Photography Services" or "Videography Services", description="Balance payment — {order_code}", amount=balance_due, date=today, payment_mode=selected, reference=reference, order_id=order.id, pocket_name=selected partner (if any)

### 9.6 Duplicate Detection on Import
The import system must never create a duplicate. Rules:
- Clients: phone match (case-insensitive) OR email match (case-insensitive)
- Orders: order_code exact match
- Budget entries: `description + date + amount` triple match
- Equipment: serial_number match (if set) OR `name + brand + model` triple match

When a client is skipped as duplicate, the system still records the old backup ID → existing DB ID mapping so that the client's orders can still be linked correctly.

---

## 10. Color Scheme & Visual Design

The application uses a **dark theme** throughout. Recommended palette:

| Element | Color |
|---|---|
| Background | `#09090b` (near-black) |
| Card background | `#18181b` |
| Border | `#27272a` |
| Primary accent | `#f59e0b` (amber/gold) |
| Muted text | `#888` |
| Income / success | `#10b981` (emerald green) |
| Expense / danger | `#ef4444` (red) |
| Warning | `#f59e0b` (amber) |
| Photography icon | Primary amber |
| Videography icon | `#8b5cf6` (purple) |
| Both (Photo+Video) | `#10b981` (emerald) |

Status badge colors:
- `pending` — outline/grey
- `confirmed` — secondary/grey
- `in_progress` — secondary/grey
- `completed` — primary/default
- `fully_completed` — emerald green (`#16a34a`)
- `cancelled` — destructive red

Payment status text colors:
- `unpaid` — red
- `deposit_paid` — yellow/amber
- `fully_paid` — emerald green

---

## 11. API / Data Access Layer

When implementing in C# with EF Core, create a service layer (not direct DB calls from the UI). Suggested services:

- `ClientService` — CRUD + search + order count per client
- `OrderService` — CRUD + status updates + calendar queries + recent orders + code generation
- `BudgetService` — CRUD + monthly summary + pocket calculations + category breakdowns
- `EquipmentService` — CRUD + maintenance alerts
- `PackageService` — CRUD + active packages by service type
- `ReportService` — generate and retrieve monthly reports
- `AdminService` — export, import, clear

Each service should return plain C# model objects (not EF entities directly).

---

## 12. Export / Backup File Format

The JSON backup file has the following structure:

```json
{
  "exportedAt": "2026-05-13T06:00:00.000Z",
  "version": "2.0",
  "data": {
    "clients": [
      {
        "id": 1,
        "name": "Chamara Perera",
        "email": "chamara@example.com",
        "phone": "0771234567",
        "address": "Colombo 03",
        "notes": null,
        "createdAt": "2025-01-15T10:30:00Z"
      }
    ],
    "orders": [
      {
        "id": 1,
        "orderCode": "PHO-A1B2C3",
        "clientId": 1,
        "clientName": "Chamara Perera",
        "clientPhone": "0771234567",
        "clientEmail": "chamara@example.com",
        "serviceType": "photography",
        "subType": "Wedding Photography",
        "packageName": "Gold Package",
        "eventDate": "2025-02-14",
        "eventTime": "09:00",
        "eventEndTime": "17:00",
        "editingDeadline": "2025-03-01",
        "eventLocation": "Cinnamon Grand, Colombo",
        "duration": 8,
        "amount": 85000,
        "depositPaid": 30000,
        "status": "fully_completed",
        "paymentStatus": "fully_paid",
        "paymentMode": "bank_transfer",
        "notes": null,
        "deliverables": "300 edited photos, 10 min highlight video",
        "indoorOutdoor": "both",
        "cameraEquipment": "Sony A7IV, 85mm f/1.4",
        "editingStyle": "Light & Airy",
        "numberOfSubjects": 2,
        "shootingMode": null,
        "storyType": null,
        "colorGrading": null,
        "audioRecording": false,
        "musicIncluded": false,
        "aspectRatio": "16:9",
        "createdAt": "2025-01-20T08:00:00Z"
      }
    ],
    "budget": [
      {
        "id": 1,
        "type": "income",
        "category": "Wedding Package",
        "description": "Wedding payment — Chamara Perera",
        "amount": 85000,
        "date": "2025-02-14",
        "paymentMode": "bank_transfer",
        "reference": "TXN-9982",
        "orderId": 1,
        "pocketName": null,
        "createdAt": "2025-02-14T10:00:00Z"
      }
    ],
    "equipment": [
      {
        "id": 1,
        "name": "Sony A7 IV",
        "brand": "Sony",
        "model": "ILCE-7M4",
        "category": "camera_body",
        "serialNumber": "SN-00123",
        "purchaseDate": "2024-06-01",
        "purchasePrice": 480000,
        "status": "available",
        "condition": "excellent",
        "nextMaintenance": "2026-06-01",
        "notes": null,
        "isOwned": true,
        "createdAt": "2024-06-01T12:00:00Z"
      }
    ]
  }
}
```

---

## 13. Keyboard Shortcuts (Recommended)

| Shortcut | Action |
|---|---|
| `Ctrl+N` | New Order |
| `Ctrl+P` | Print / PDF (on relevant screens) |
| `Ctrl+E` | Export Backup |
| `Escape` | Close dialog |
| `F5` | Refresh current screen |

---

## 14. Error Handling

- If the SQLite database file cannot be created or opened, show a clear error dialog with the file path and ask the user to check permissions.
- All forms must validate required fields before submission.
- Import errors must show the specific error message, not just "Import failed."
- Deletion of a client that has orders must warn the user that all associated orders will also be deleted (cascade delete).
- If an editing deadline has passed and the order is not yet completed, highlight the deadline in red on the order detail screen.

---

## 15. What Does NOT Exist in This System

To be clear about scope, the following features are intentionally absent:
- No user authentication or login
- No multi-user / multi-computer sync
- No cloud storage
- No email sending
- No SMS notifications
- No online payment integration
- No media file management (photos/videos are not stored in the app)
- No inventory stock levels (equipment is gear tracking only, not consumables)

---

*This document fully describes the Vexon Studio Management System as built and in active use. Implement every detail described here to recreate an identical system.*
