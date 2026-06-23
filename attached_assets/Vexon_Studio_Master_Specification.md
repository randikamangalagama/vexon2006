# Vexon Studio Management System — Complete Master Specification
### Build Guide for C# Windows Desktop Application

---

## TABLE OF CONTENTS

1. [Project Overview](#1-project-overview)
2. [Recommended Technology Stack (C#)](#2-recommended-technology-stack-c)
3. [Application Architecture](#3-application-architecture)
4. [Database Schema — Complete SQLite DDL](#4-database-schema--complete-sqlite-ddl)
5. [Module 1 — Dashboard](#5-module-1--dashboard)
6. [Module 2 — Orders](#6-module-2--orders)
7. [Module 3 — Clients](#7-module-3--clients)
8. [Module 4 — Calendar](#8-module-4--calendar)
9. [Module 5 — Budget / Financial Control Centre](#9-module-5--budget--financial-control-centre)
10. [Module 6 — Reports](#10-module-6--reports)
11. [Module 7 — Equipment](#11-module-7--equipment)
12. [Module 8 — Packages](#12-module-8--packages)
13. [Module 9 — Insights](#13-module-9--insights)
14. [Module 10 — Media Gallery](#14-module-10--media-gallery)
15. [Module 11 — Data & Backup](#15-module-11--data--backup)
16. [Cross-Cutting Business Logic](#16-cross-cutting-business-logic)
17. [Notifications System](#17-notifications-system)
18. [UI / UX Design Guidelines](#18-ui--ux-design-guidelines)
19. [Global Search](#19-global-search)
20. [PDF / Print Generation](#20-pdf--print-generation)

---

## 1. Project Overview

**Application Name:** Vexon Studio Management System
**Studio Name:** Vexon Photography / Vexon Studios
**Version:** 1.0.0
**Target Platform:** Windows 10/11 Desktop (offline, standalone)
**Database:** SQLite (single local file, no cloud, no internet required)
**Currency:** Sri Lankan Rupees (Rs.) — never USD or any other currency

### Purpose

Vexon Studio Management System is a complete professional management platform for a photography and videography studio. It is operated by two business partners — **Dilshan** and **Tharusha** — who share profits 50/50. The system manages every aspect of studio operations:

- Taking and tracking orders (photography and videography bookings)
- Managing client records
- Tracking payments, deposits, and balances
- Managing internal funds across four allocated "pockets" (Savings, Equipment, Expenses, Profit)
- Viewing a booking calendar
- Generating monthly financial reports
- Managing studio equipment inventory
- Managing reusable service packages
- Analysing business performance via Insights
- Browsing a local media gallery linked to orders
- Exporting and importing database backups

### Key Principles

- **100% offline.** The app works with zero internet connection. No cloud database, no API calls, no external services.
- **Single SQLite file.** All data lives in one file: `vexon.db`, stored in `%APPDATA%\VexonStudio\vexon.db` on Windows. Users can override this path via an environment variable.
- **Schema auto-created.** On first launch, all tables are created automatically using `CREATE TABLE IF NOT EXISTS`. No separate migration tool is needed.
- **Sri Lankan Rupees only.** All monetary values are stored as `REAL` and displayed with the `Rs.` prefix, formatted to 2 decimal places (e.g., `Rs. 25,000.00`).
- **Two partners.** The system is designed for exactly two partners: Dilshan and Tharusha. The Partners Pool (profit pocket) is split 50/50 between them.

---

## 2. Recommended Technology Stack (C#)

| Layer | Recommended Choice | Notes |
|---|---|---|
| **UI Framework** | WPF (Windows Presentation Foundation) | Best for rich, dark-themed desktop UIs |
| **UI Design Pattern** | MVVM (Model-View-ViewModel) | Clean separation of logic and UI |
| **SQLite Library** | `Microsoft.Data.Sqlite` or `System.Data.SQLite` | Both support WAL mode and foreign keys |
| **ORM (optional)** | Entity Framework Core with SQLite provider | Or write raw SQL — schema is straightforward |
| **Charts** | LiveCharts2 (WPF) or OxyPlot | For bar/line charts on Dashboard and Reports |
| **Calendar** | Custom WPF calendar or `Calendar` control | Monthly grid with event highlights |
| **PDF/Print** | `PrintDialog` + `FlowDocument` or `PDFsharp` | For invoice/bill generation |
| **JSON Backup** | `System.Text.Json` or `Newtonsoft.Json` | For export/import serialization |
| **Styling** | Custom WPF ResourceDictionaries | Dark theme, matching colour palette |
| **Navigation** | Frame/Page navigation or UserControl swapping | Sidebar-driven navigation |

### Project Structure (suggested)

```
VexonStudio/
├── App.xaml / App.xaml.cs
├── MainWindow.xaml              ← Shell with sidebar + content frame
├── Database/
│   ├── VexonDatabase.cs         ← SQLite connection, schema init, CRUD helpers
│   └── Models/                  ← C# model classes matching DB tables
├── ViewModels/
│   ├── DashboardViewModel.cs
│   ├── OrdersViewModel.cs
│   ├── ClientsViewModel.cs
│   ├── CalendarViewModel.cs
│   ├── BudgetViewModel.cs
│   ├── ReportsViewModel.cs
│   ├── EquipmentViewModel.cs
│   ├── PackagesViewModel.cs
│   ├── InsightsViewModel.cs
│   ├── GalleryViewModel.cs
│   └── DataBackupViewModel.cs
├── Views/
│   ├── DashboardView.xaml
│   ├── OrdersView.xaml
│   ├── OrderDetailView.xaml
│   ├── OrderNewView.xaml
│   ├── ClientsView.xaml
│   ├── ClientDetailView.xaml
│   ├── CalendarView.xaml
│   ├── BudgetView.xaml
│   ├── ReportsView.xaml
│   ├── EquipmentView.xaml
│   ├── PackagesView.xaml
│   ├── InsightsView.xaml
│   ├── GalleryView.xaml
│   └── DataBackupView.xaml
├── Services/
│   ├── OrderService.cs
│   ├── ClientService.cs
│   ├── BudgetService.cs
│   ├── FundsService.cs          ← Fund movements, splits, balances
│   ├── ReportService.cs
│   ├── EquipmentService.cs
│   ├── PackageService.cs
│   ├── SearchService.cs
│   ├── NotificationService.cs
│   └── BackupService.cs
├── Converters/                  ← IValueConverters for XAML bindings
├── Controls/                    ← Reusable custom controls
└── Resources/
    ├── Colours.xaml
    ├── Fonts.xaml
    └── Icons/
```

---

## 3. Application Architecture

### Shell Layout

The main window is divided into two areas:

1. **Left Sidebar** (fixed width ~220 px) — Contains:
   - Studio logo/name at the top ("vexon studios" with stylised dot animation)
   - Navigation menu items (icon + label):
     - Dashboard
     - Orders
     - Clients
     - Calendar
     - Budget
     - Reports
     - Media Gallery
     - Equipment
     - Packages
     - Insights
     - Data & Backup
   - **API Status indicator** at the very bottom (green dot + "ok" label — shows "SQLite connected" in the C# version)

2. **Top Bar** (full width) — Contains:
   - Global search bar (centred, placeholder: "Search orders, clients…")
   - Notification bell icon (top-right corner)

3. **Main Content Area** — The right portion that changes based on which module is selected.

### Database Initialisation

On application startup, open (or create) the SQLite file and run all `CREATE TABLE IF NOT EXISTS` statements in a single transaction. Enable WAL mode and foreign keys:

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
```

Then insert default settings if they don't exist:

```sql
INSERT OR IGNORE INTO settings (key, value) VALUES ('savings_split_pct',  '25');
INSERT OR IGNORE INTO settings (key, value) VALUES ('equipment_split_pct','25');
INSERT OR IGNORE INTO settings (key, value) VALUES ('expenses_split_pct', '25');
```

---

## 4. Database Schema — Complete SQLite DDL

Run all statements below at startup using `CREATE TABLE IF NOT EXISTS` so existing databases are never damaged.

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ─── CLIENTS ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS clients (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    email      TEXT    NOT NULL DEFAULT '',
    phone      TEXT    NOT NULL,
    address    TEXT,
    notes      TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- ─── ORDERS ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code         TEXT    NOT NULL UNIQUE,
    client_id          INTEGER NOT NULL REFERENCES clients(id),
    service_type       TEXT    NOT NULL,   -- 'photography' | 'videography'
    sub_type           TEXT,               -- 'wedding' | 'portrait' | 'engagement' etc.
    event_date         TEXT    NOT NULL,   -- YYYY-MM-DD
    event_time         TEXT,               -- HH:MM
    event_end_time     TEXT,               -- HH:MM
    editing_deadline   TEXT,               -- YYYY-MM-DD
    event_location     TEXT,
    duration           REAL,               -- in hours
    amount             REAL    NOT NULL DEFAULT 0,
    deposit_paid       REAL,
    status             TEXT    NOT NULL DEFAULT 'pending',
    -- status values: 'pending' | 'confirmed' | 'in_progress' |
    --                'completed' | 'fully_completed' | 'cancelled'
    payment_status     TEXT    NOT NULL DEFAULT 'unpaid',
    -- payment_status: 'unpaid' | 'deposit_paid' | 'fully_paid'
    payment_method     TEXT,               -- 'bank_transfer' | 'cash' | 'cheque'
    payment_mode       TEXT    NOT NULL DEFAULT 'cash',
    notes              TEXT,
    deliverables       TEXT,
    package_name       TEXT,
    -- Photography-specific fields:
    indoor_outdoor     TEXT,               -- 'indoor' | 'outdoor' | 'both'
    camera_equipment   TEXT,
    editing_style      TEXT,
    number_of_subjects INTEGER,
    shooting_mode      TEXT,
    -- Videography-specific fields:
    color_grading      TEXT,
    audio_recording    INTEGER DEFAULT 0,  -- BOOLEAN (0/1)
    music_included     INTEGER DEFAULT 0,  -- BOOLEAN (0/1)
    aspect_ratio       TEXT,               -- '16:9' | '9:16' | '4:3' | '1:1'
    story_type         TEXT,
    created_at         INTEGER NOT NULL DEFAULT (unixepoch())
);

-- ─── BUDGET ENTRIES ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS budget_entries (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    type         TEXT    NOT NULL,   -- 'income' | 'expense'
    category     TEXT    NOT NULL,   -- 'deposit' | 'balance' | 'equipment' | 'salary' | 'travel' etc.
    description  TEXT    NOT NULL,
    amount       REAL    NOT NULL,
    date         TEXT    NOT NULL,   -- YYYY-MM-DD
    payment_mode TEXT    NOT NULL DEFAULT 'cash',  -- 'cash' | 'bank_transfer' | 'cheque'
    reference    TEXT,
    order_id     INTEGER REFERENCES orders(id),    -- optional link to an order
    pocket_name  TEXT,                             -- which fund pocket this relates to
    created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);

-- ─── EQUIPMENT ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS equipment (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT    NOT NULL,
    brand            TEXT,
    model            TEXT,
    category         TEXT    NOT NULL DEFAULT 'other',
    -- categories: 'camera' | 'lens' | 'lighting' | 'audio' | 'support' |
    --             'storage' | 'computer' | 'drone' | 'other'
    serial_number    TEXT,
    purchase_date    TEXT,   -- YYYY-MM-DD
    purchase_price   REAL,
    status           TEXT    NOT NULL DEFAULT 'available',
    -- status: 'available' | 'in_use' | 'maintenance' | 'retired'
    condition        TEXT    DEFAULT 'excellent',
    -- condition: 'excellent' | 'good' | 'fair' | 'poor'
    next_maintenance TEXT,   -- YYYY-MM-DD
    notes            TEXT,
    is_owned         INTEGER NOT NULL DEFAULT 1,   -- 1=owned, 0=wishlist
    created_at       INTEGER NOT NULL DEFAULT (unixepoch())
);

-- ─── MONTHLY REPORTS ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS monthly_reports (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    year             INTEGER NOT NULL,
    month            INTEGER NOT NULL,
    generated_at     INTEGER NOT NULL DEFAULT (unixepoch()),
    total_income     REAL    DEFAULT 0,
    total_expenses   REAL    DEFAULT 0,
    net_profit       REAL    DEFAULT 0,
    total_orders     INTEGER DEFAULT 0,
    completed_orders INTEGER DEFAULT 0,
    report_data      TEXT,   -- full JSON blob with breakdown details
    UNIQUE(year, month)
);

-- ─── PACKAGES ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS packages (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    service_type TEXT    NOT NULL,   -- 'photography' | 'videography'
    sub_type     TEXT,
    name         TEXT    NOT NULL,   -- e.g. 'Silver', 'Gold', 'Premium'
    price        REAL    NOT NULL DEFAULT 0,
    description  TEXT,
    is_active    INTEGER NOT NULL DEFAULT 1,   -- BOOLEAN
    created_at   INTEGER NOT NULL DEFAULT (unixepoch())
);

-- ─── FUND MOVEMENTS (Budget Manager — internal pockets) ───────────────────────
CREATE TABLE IF NOT EXISTS fund_movements (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    from_account    TEXT,    -- NULL for external income; pocket name for transfers/withdrawals
    to_account      TEXT,    -- pocket name: 'savings'|'equipment'|'expenses'|'profit'|'cash'|'bank'
    amount          REAL    NOT NULL,
    description     TEXT    NOT NULL DEFAULT '',
    movement_type   TEXT    NOT NULL DEFAULT 'transfer',
    -- movement_type values:
    --   'payment_in'       → external money received (deposit or balance)
    --   'split_pending'    → auto-created split awaiting user confirmation
    --   'split_confirmed'  → confirmed allocation to a pocket
    --   'transfer'         → manual move between pockets
    status          TEXT    NOT NULL DEFAULT 'confirmed',
    -- status: 'pending' | 'confirmed'
    payment_ref_id  INTEGER,   -- links split rows back to their parent payment_in row
    date            TEXT    NOT NULL DEFAULT (date('now')),   -- YYYY-MM-DD
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── SETTINGS ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- Default fund split percentages
INSERT OR IGNORE INTO settings (key, value) VALUES ('savings_split_pct',  '25');
INSERT OR IGNORE INTO settings (key, value) VALUES ('equipment_split_pct','25');
INSERT OR IGNORE INTO settings (key, value) VALUES ('expenses_split_pct', '25');
-- Note: profit_split_pct is always calculated as remainder:
-- profit% = 100 - savings% - equipment% - expenses%
```

### Relationships Summary

```
clients (1) ──────────────── (many) orders
orders  (1) ──────────────── (many) budget_entries  [via order_id, optional]
fund_movements (self-ref)  : split rows reference their payment_in via payment_ref_id
```

---

## 5. Module 1 — Dashboard

### Purpose

The Dashboard is the home screen, shown immediately on launch. It gives a quick snapshot of the studio's current health: how many orders are active, revenue figures, and recent activity.

### Layout

The Dashboard is a scrollable page divided into sections:

**Section A — KPI Cards (top row, 4 cards)**

| Card | Value | Colour |
|---|---|---|
| Total Orders | Count of all orders in DB | Blue/Indigo |
| This Month's Revenue | SUM of income `budget_entries` for current month | Green |
| Active Bookings | Orders with status = 'confirmed' or 'in_progress' | Orange |
| Total Clients | COUNT of all clients | Purple |

**Section B — Monthly Revenue Chart**

A bar chart showing revenue by month for the **current calendar year** (January–December on X-axis, Rs. amount on Y-axis). Data source: sum of `budget_entries.amount` WHERE `type = 'income'`, grouped by month.

**Section C — Recent Orders (last 10)**

A list/card list of the 10 most recently created orders showing:
- Order code badge
- Client name
- Event type (sub_type)
- Event date
- Amount (Rs.)
- Status badge (colour-coded)
- Payment status badge

Clicking any recent order navigates to that order's detail page.

### Queries

```sql
-- KPI: Total orders
SELECT COUNT(*) FROM orders;

-- KPI: This month revenue
SELECT COALESCE(SUM(amount), 0) FROM budget_entries
WHERE type = 'income'
  AND strftime('%Y-%m', date) = strftime('%Y-%m', 'now');

-- KPI: Active bookings
SELECT COUNT(*) FROM orders
WHERE status IN ('confirmed', 'in_progress');

-- KPI: Total clients
SELECT COUNT(*) FROM clients;

-- Monthly revenue chart (current year)
SELECT strftime('%m', date) AS month, SUM(amount) AS revenue
FROM budget_entries
WHERE type = 'income' AND strftime('%Y', date) = strftime('%Y', 'now')
GROUP BY month;

-- Recent orders
SELECT o.*, c.name AS client_name
FROM orders o JOIN clients c ON o.client_id = c.id
ORDER BY o.created_at DESC LIMIT 10;
```

---

## 6. Module 2 — Orders

### Purpose

Manage all photography and videography bookings. Orders are the core entity of the system — every payment, budget entry, and fund movement traces back to an order.

### 6.1 Orders List Page

**Layout:**
- Page title: "Orders" + subtitle: "Manage your photography and videography bookings."
- Top-right button: **"+ New Order"** (opens order creation form)
- Search bar: full-width, placeholder "Search by Order ID, Client Name, Location…"
- Two filter dropdowns: **All Services** (Photography / Videography) | **All Statuses**
- Order cards/rows below, one per order

**Each order row/card shows:**
- Service type icon (camera icon for photography, video camera for videography) with colour-coded background
- Client name (bold)
- Order code (small badge, e.g. `# VX-MP3X5TUC-D8L`)
- Sub-type label (e.g. "Engagement Video", "Wedding Photography")
- Event date (calendar icon + date)
- Location (map pin icon + location text)
- Amount (Rs. formatted, right-aligned, bold)
- Payment status badge: **Fully Paid** (green) | **Deposit Paid** (yellow) | **Unpaid** (red)
- Status badge: **COMPLETED** (green) | **CONFIRMED** (blue) | **PENDING** (grey) | **CANCELLED** (red) | **IN PROGRESS** (orange)

**Filtering logic:**
- Search matches: order_code, client name, event_location, sub_type (case-insensitive)
- Service filter: photography or videography
- Status filter: all statuses listed above

**Sorting:** Default is newest first (by `created_at DESC`).

### 6.2 New Order Form

This is the most complex form in the system. It creates both a client and an order in a single atomic operation.

**Form Sections:**

**Section 1 — Client Selection**
- Search existing clients by name/phone (autocomplete dropdown)
- OR enter new client details:
  - Full Name (required)
  - Phone Number (required)
  - Email Address (optional)
  - Address (optional)

**Section 2 — Service Type**
- Two large toggle buttons: **Photography** | **Videography**
- Sub-type selector (changes based on service type):
  - Photography sub-types: Wedding, Pre-Wedding, Engagement, Portrait, Corporate, Product, Event, School, Graduation, Other
  - Videography sub-types: Wedding, Engagement, Prewedding, Music Video, Corporate, Short Film, Documentary, Event Coverage, Commercial, Other

**Section 3 — Package Selection (optional)**
- Dropdown list of active packages filtered by the selected service type
- Selecting a package auto-fills the Amount field

**Section 4 — Event Details**
- Event Date (date picker, required)
- Event Time (time picker, HH:MM)
- Event End Time (time picker, HH:MM)
- Event Location (text field)
- Duration (number field, in hours)
- Editing Deadline (date picker)

**Section 5 — Financial Details**
- Total Amount (Rs., required)
- Deposit Paid (Rs., optional — if entered, auto-creates a budget entry and fund movement)
- Payment Mode: Cash | Bank Transfer | Cheque

**Section 6 — Service-Specific Fields**

*Photography only:*
- Indoor / Outdoor / Both
- Camera Equipment (free text)
- Editing Style (free text)
- Number of Subjects (integer)
- Shooting Mode (free text)

*Videography only:*
- Colour Grading (free text)
- Audio Recording (checkbox, Yes/No)
- Music Included (checkbox, Yes/No)
- Aspect Ratio: 16:9 | 9:16 | 4:3 | 1:1
- Story Type (free text)

**Section 7 — Additional Details**
- Notes (multi-line text)
- Deliverables (multi-line text, e.g. "200 edited photos, 1 highlight reel")

**On Submit — Business Logic:**

1. If client is new → INSERT into `clients` table
2. Generate unique order code: `VX-` + random base-36 timestamp + `-` + 3 random chars (e.g. `VX-MP3X5TUC-D8L`). Must be UNIQUE — retry if collision.
3. INSERT into `orders` table
4. If `deposit_paid > 0`:
   - INSERT into `budget_entries`: type=`income`, category=`deposit`, description=`"Deposit - {order_code}"`, amount=deposit_paid, date=today, order_id=new order id
   - Call **Log Order Payment** function (see Section 16) with amount=deposit_paid
5. Return success with new order ID

### 6.3 Order Detail Page

**Layout — Full detail view of one order:**

**Header:**
- Order code (large badge)
- Status badge (colour-coded, dropdown to change)
- Payment status badge (dropdown to change)
- Edit button | Delete button
- **"Mark as Fully Paid"** button (shown when payment_status ≠ 'fully_paid')
- **"Print Bill"** button (generates printable invoice — see Section 20)

**Info Cards:**
- Client card: name, phone, email, link to client profile
- Event Details: date, time, end time, location, duration
- Financial: total amount, deposit paid, balance due (= amount - deposit_paid)
- Service-specific fields depending on service_type
- Notes & Deliverables
- Package used

**Mark as Fully Paid — Business Logic:**

When the user clicks "Mark as Fully Paid":
1. Calculate balance = `amount - deposit_paid`
2. If balance > 0:
   - INSERT into `budget_entries`: type=`income`, category=`balance`, description=`"Balance - {order_code}"`, amount=balance, date=today, order_id=order_id
   - Call **Log Order Payment** function with amount=balance
3. UPDATE `orders` SET `payment_status='fully_paid'`, `status='completed'` WHERE id=order_id

### 6.4 Order Status Values

| Status | Meaning |
|---|---|
| `pending` | Booking enquiry, not yet confirmed |
| `confirmed` | Booking confirmed, event upcoming |
| `in_progress` | Event is happening / editing in progress |
| `completed` | Job done, may have outstanding payment |
| `fully_completed` | Job done AND fully paid |
| `cancelled` | Cancelled booking |

| Payment Status | Meaning |
|---|---|
| `unpaid` | No payment received |
| `deposit_paid` | Deposit received, balance pending |
| `fully_paid` | Full amount received |

---

## 7. Module 3 — Clients

### 7.1 Clients List Page

**Layout:**
- Page title: "Clients"
- Search bar: searches name, phone, email
- Client cards/rows showing: name, phone, email, total orders count, total spend (Rs.)
- **"+ New Client"** button

**Query:**
```sql
SELECT c.*, COUNT(o.id) AS order_count,
       COALESCE(SUM(o.amount), 0) AS total_spend
FROM clients c
LEFT JOIN orders o ON o.client_id = c.id
WHERE c.name LIKE '%?%' OR c.phone LIKE '%?%' OR c.email LIKE '%?%'
GROUP BY c.id
ORDER BY c.created_at DESC;
```

### 7.2 Client Detail Page

**Layout:**
- Client name (large heading)
- Contact details: phone, email, address
- Notes field
- **Edit / Delete** buttons
- **Order History section:** list of all orders for this client, showing date, service type, amount, status

**Query for order history:**
```sql
SELECT * FROM orders WHERE client_id = ? ORDER BY event_date DESC;
```

### 7.3 New/Edit Client Form

Fields:
- Full Name (required)
- Phone Number (required, must be unique — check before INSERT)
- Email Address (optional)
- Address (optional, multi-line)
- Notes (optional, multi-line)

---

## 8. Module 4 — Calendar

### Purpose

A visual monthly calendar showing all booked events, colour-coded by service type.

### Layout

- Month/Year selector at the top (Previous / Next month navigation)
- Full monthly grid (7 columns = days of week, rows = weeks)
- Each day cell shows:
  - Day number
  - If orders exist on that date: coloured dot/badge per order, showing client name + service type icon
- Clicking a day with orders opens a popup/panel listing that day's orders with links to detail pages

### Query

```sql
SELECT o.*, c.name AS client_name
FROM orders o JOIN clients c ON o.client_id = c.id
WHERE strftime('%Y', o.event_date) = ?   -- year param
  AND strftime('%m', o.event_date) = ?   -- month param (01–12)
  AND o.status NOT IN ('cancelled')
ORDER BY o.event_time ASC;
```

Group results by `event_date` (YYYY-MM-DD) into a dictionary for quick lookup when rendering the calendar grid.

### Colour Coding

- Photography events: Blue/indigo dot
- Videography events: Purple dot
- Multiple events on same day: stacked dots

---

## 9. Module 5 — Budget / Financial Control Centre

This is the most complex and most important module. Read every section carefully.

### 9.1 Overview

The Budget Manager is titled **"Financial Control Centre"** in the UI. It is a dual-tracking financial system:

1. **`budget_entries` table** — High-level income/expense ledger. Every payment in or out of the studio is logged here. Used for monthly summaries and expense reporting.

2. **`fund_movements` table** — The internal "envelope budgeting" system. Every payment received is automatically split across four fund pockets. This is what the Budget Manager primarily displays.

### 9.2 The Four Fund Pockets

| Pocket Name (DB key) | Display Name | Sub-label | Colour | Purpose |
|---|---|---|---|---|
| `savings` | SAVINGS ACCOUNT | Long-term reserves | Green/Teal |Studio growth, emergencies |
| `equipment` | EQUIPMENT & EMERGENCY | Equipment & reserve fund | Orange | Gear upgrades, unexpected costs |
| `expenses` | EXPENSES CASH | Main Cash · Operational | Purple/Violet | Day-to-day costs: salaries, travel, bills |
| `profit` | PARTNERS POOL | Dilshan & Tharusha · 50/50 | Rose/Red | Profit to be split equally between partners |

**Important:** Only these 4 pockets count toward balances. The `cash` and `bank` labels used in `to_account` on `payment_in` records are metadata about how money arrived — they are NOT pockets and do NOT appear in balance calculations.

### 9.3 Page Header — Summary Cards (always visible)

Three stat cards at the very top, spanning full width:

| Card | Value | Colour | Sub-label |
|---|---|---|---|
| MONTHLY INCOME | Sum of all `payment_in` movements for selected month | Green | "All time · from orders" (or filtered month) |
| MONTHLY EXPENSES | Sum of `budget_entries` WHERE type='expense' for selected month | Red/Dark | "Operational costs" |
| NET RESULT | Monthly Income − Monthly Expenses | Blue/Dark | "Income − Expenses" |

There is a **"Filter by Month"** button at the top-right. When a month is selected, all three cards and the Accounts tab filter to that month. Default = all time.

### 9.4 The Five Tabs

#### TAB 1 — Accounts

**Callout bar (full width):**
- Label: "TOTAL INCOME RECEIVED · ALL TIME" (or "· THIS MONTH" if filtered)
- Value: Sum of all `payment_in` amounts from `fund_movements`
- Right side: Split breakdown legend — "Savings 25%, Equipment 25%, Expenses 25%, Partners 25%"
- Sub-label: "Distributed across the 4 fund accounts below when accepted"

**Four account cards (2×2 grid):**
Each card shows:
- Pocket name (coloured label at top)
- Sub-label
- Percentage badge (e.g. "25%") at top-right
- **Current balance** (large Rs. amount)

**Balance Calculation Logic:**
```
For each pocket P in [savings, equipment, expenses, profit]:
  balance[P] = SUM(amount WHERE to_account=P AND status='confirmed')
             - SUM(amount WHERE from_account=P AND status='confirmed')

For profit pocket additionally:
  balance[profit] -= SUM(amount WHERE from_account='profit_dilshan' AND status='confirmed')
  balance[profit] -= SUM(amount WHERE from_account='profit_tharusha' AND status='confirmed')
```

SQL:
```sql
-- Credits to a pocket
SELECT COALESCE(SUM(amount), 0) FROM fund_movements
WHERE to_account = 'savings' AND status = 'confirmed';

-- Debits from a pocket
SELECT COALESCE(SUM(amount), 0) FROM fund_movements
WHERE from_account = 'savings' AND status = 'confirmed';
```

#### TAB 2 — Payments

This tab lists all `payment_in` records with their associated splits.

**Pending Alert Banner** (shown only when pending splits exist):
- Red/orange banner: "X pending splits need confirmation"
- "Confirm All" button: confirms ALL pending splits in one click

**Payment list:**
Each payment row shows:
- Date
- Description (e.g. "Deposit: VX-MP3X5TUC-D8L")
- Amount (Rs.)
- Status badge: Confirmed / Pending splits

Expanding a payment shows its 4 split rows:
- Savings: Rs. X (25%)
- Equipment: Rs. X (25%)
- Expenses: Rs. X (25%)
- Partners: Rs. X (25%)
- Each split has individual Accept button (or they're all confirmed if parent is confirmed)

**Confirming splits:**
```sql
UPDATE fund_movements
SET status = 'confirmed', movement_type = 'split_confirmed'
WHERE payment_ref_id = ? AND status = 'pending';
```

**Query for payments with splits:**
```sql
-- Get all payment_in records
SELECT * FROM fund_movements
WHERE movement_type = 'payment_in'
ORDER BY date DESC, created_at DESC;

-- For each payment, get its splits:
SELECT * FROM fund_movements
WHERE payment_ref_id = ? ;
```

#### TAB 3 — Transfers

Manual transfers between pockets. Allows the user to move money from one pocket to another.

**Form:**
- From pocket (dropdown: Savings / Equipment / Expenses / Partners Pool)
- To pocket (dropdown)
- Amount (Rs.)
- Description (text)
- Date (date picker, default today)
- Submit button: "Record Transfer"

**On Submit:**
```sql
INSERT INTO fund_movements
(from_account, to_account, amount, description, movement_type, status, date)
VALUES (?, ?, ?, ?, 'transfer', 'confirmed', ?);
```

**Transfer history table below the form:**
Shows all `movement_type='transfer'` records, most recent first.

#### TAB 4 — Partners

Shows each partner's share of the profit pocket.

**Logic:**
```
profit_credited   = SUM(amount FROM fund_movements WHERE to_account='profit' AND status='confirmed')
dilshan_share     = profit_credited / 2
tharusha_share    = profit_credited / 2

dilshan_withdrawn  = SUM(amount FROM fund_movements WHERE from_account='profit_dilshan' AND status='confirmed')
tharusha_withdrawn = SUM(amount FROM fund_movements WHERE from_account='profit_tharusha' AND status='confirmed')

dilshan_pending   = dilshan_share - dilshan_withdrawn
tharusha_pending  = tharusha_share - tharusha_withdrawn
```

**Layout for each partner card:**
- Partner name (e.g. "Dilshan")
- Total Share: Rs. X
- Already Taken: Rs. X
- Not Yet Taken: Rs. X (highlighted)
- "Record Withdrawal" button

**Recording a withdrawal:**
```sql
INSERT INTO fund_movements
(from_account, to_account, amount, description, movement_type, status, date)
VALUES ('profit_dilshan', NULL, ?, 'Dilshan withdrawal', 'transfer', 'confirmed', ?);
-- OR for Tharusha:
-- from_account = 'profit_tharusha'
```

**Withdrawal history** for each partner shown below their card.

#### TAB 5 — Report

A printable financial summary for a selected month. Shows:
- Total income received
- Total expenses
- Net result
- Pocket-by-pocket breakdown
- A pie/bar chart of splits

Print button triggers the system print dialog.

#### TAB 6 — Settings

Controls the fund split percentages.

**Three sliders or number inputs:**
- Savings: default 25%
- Equipment: default 25%
- Expenses: default 25%
- Partners (auto-calculated, read-only): = 100 - Savings - Equipment - Expenses

**Validation:** The three editable values must sum to ≤ 100. Partners gets the remainder. Show error if values are invalid.

**Save button:**
```sql
UPDATE settings SET value = ? WHERE key = 'savings_split_pct';
UPDATE settings SET value = ? WHERE key = 'equipment_split_pct';
UPDATE settings SET value = ? WHERE key = 'expenses_split_pct';
```

### 9.5 Automatic Payment Logging (Critical Business Logic)

This is triggered automatically whenever money is received from an order — either a deposit at order creation or a balance payment at mark-paid.

**Function: `LogOrderPayment(amount, paymentMode, description, date)`**

```
Step 1: Read split percentages from settings table
  savingsPct   = SELECT value FROM settings WHERE key='savings_split_pct'    → default 25
  equipmentPct = SELECT value FROM settings WHERE key='equipment_split_pct'  → default 25
  expensesPct  = SELECT value FROM settings WHERE key='expenses_split_pct'   → default 25
  profitPct    = 100 - savingsPct - equipmentPct - expensesPct               → default 25

Step 2: Calculate split amounts
  savingsAmt   = ROUND(amount * savingsPct / 100, 2)
  equipmentAmt = ROUND(amount * equipmentPct / 100, 2)
  expensesAmt  = ROUND(amount * expensesPct / 100, 2)
  profitAmt    = amount - savingsAmt - equipmentAmt - expensesAmt   ← gets rounding remainder

Step 3: Insert the parent payment_in record (CONFIRMED)
  INSERT INTO fund_movements
  (from_account, to_account, amount, description, movement_type, status, date)
  VALUES (NULL, 'cash' OR 'bank', amount, description, 'payment_in', 'confirmed', date)
  → save inserted ID as paymentRefId

Step 4: Insert 4 pending split records (PENDING)
  INSERT INTO fund_movements (from_account, to_account, amount, description, movement_type, status, payment_ref_id, date)
  VALUES (NULL, 'savings',   savingsAmt,   'Split: savings',   'split_pending', 'pending', paymentRefId, date)

  INSERT INTO fund_movements (from_account, to_account, amount, description, movement_type, status, payment_ref_id, date)
  VALUES (NULL, 'equipment', equipmentAmt, 'Split: equipment', 'split_pending', 'pending', paymentRefId, date)

  INSERT INTO fund_movements (from_account, to_account, amount, description, movement_type, status, payment_ref_id, date)
  VALUES (NULL, 'expenses',  expensesAmt,  'Split: expenses',  'split_pending', 'pending', paymentRefId, date)

  INSERT INTO fund_movements (from_account, to_account, amount, description, movement_type, status, payment_ref_id, date)
  VALUES (NULL, 'profit',    profitAmt,    'Split: profit',    'split_pending', 'pending', paymentRefId, date)
```

**When this is called:**
1. When creating a new order **and** `deposit_paid > 0` → call with amount=deposit_paid
2. When marking an order as **fully paid** → call with amount=(total_amount - deposit_paid)

**Result:** The user will see 4 new "pending" splits in the Payments tab of the Budget Manager. They review them and click Confirm (or Confirm All) to finalise. Only confirmed movements affect pocket balances.

---

## 10. Module 6 — Reports

### Purpose

Generate, save, and view monthly financial performance summaries.

### Layout

- Month/Year selector at the top
- **"Generate Report"** button
- If a report exists for the selected month, display it; otherwise show a "no report yet" state

### Report Contents

Once generated, a report shows:

**KPI Row:**
- Total Income (Rs.)
- Total Expenses (Rs.)
- Net Profit (Rs.)
- Total Orders
- Completed Orders
- New Clients this month

**Income Breakdown by Category** (bar or pie chart):
- Deposits received
- Balance payments received
- Other income

**Expense Breakdown by Category** (bar or pie chart):
- Equipment purchases
- Salaries
- Travel
- Utilities
- Other

**Print Report** button — prints the entire report section.

### Generate Report Logic

```sql
-- Income for the month
SELECT COALESCE(SUM(amount), 0) FROM budget_entries
WHERE type='income' AND strftime('%Y-%m', date) = '2026-04';

-- Expenses for the month
SELECT COALESCE(SUM(amount), 0) FROM budget_entries
WHERE type='expense' AND strftime('%Y-%m', date) = '2026-04';

-- Orders in the month
SELECT COUNT(*) FROM orders
WHERE strftime('%Y-%m', event_date) = '2026-04';

-- Completed orders
SELECT COUNT(*) FROM orders
WHERE strftime('%Y-%m', event_date) = '2026-04'
  AND status IN ('completed', 'fully_completed');

-- New clients
SELECT COUNT(*) FROM clients
WHERE strftime('%Y-%m', datetime(created_at, 'unixepoch')) = '2026-04';
```

**Save the report:**
```sql
INSERT INTO monthly_reports
(year, month, total_income, total_expenses, net_profit, total_orders, completed_orders, report_data)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(year, month) DO UPDATE SET
  total_income = excluded.total_income,
  total_expenses = excluded.total_expenses,
  net_profit = excluded.net_profit,
  total_orders = excluded.total_orders,
  completed_orders = excluded.completed_orders,
  report_data = excluded.report_data,
  generated_at = unixepoch();
```

The `report_data` column stores the full breakdown as a JSON string for detailed display.

---

## 11. Module 7 — Equipment

### Purpose

Manage studio gear inventory. Tracks owned equipment and a wishlist of items to purchase.

### 11.1 Equipment List

**Two tabs:**
- **Owned Equipment** (is_owned = 1)
- **Wishlist** (is_owned = 0)

**Each equipment card shows:**
- Name + Brand + Model
- Category badge (Camera / Lens / Lighting / Audio / etc.)
- Status badge: Available (green) | In Use (blue) | Maintenance (orange) | Retired (grey)
- Condition badge: Excellent / Good / Fair / Poor
- Serial Number (if present)
- Purchase Date and Purchase Price (Rs.)
- Next Maintenance Date (highlighted in orange if overdue or within 30 days)
- Notes

**Filters:** by category, by status

**"+ Add Equipment"** button opens form.

### 11.2 Add / Edit Equipment Form

Fields:
- Name (required)
- Brand (optional)
- Model (optional)
- Category (dropdown: Camera / Lens / Lighting / Audio / Support / Storage / Computer / Drone / Other)
- Serial Number (optional)
- Purchase Date (date picker)
- Purchase Price (Rs., optional)
- Status (dropdown)
- Condition (dropdown)
- Next Maintenance Date (date picker)
- Is Owned? (checkbox — if unchecked, goes to Wishlist)
- Notes (multi-line)

### Maintenance Alert

If `next_maintenance` is within 30 days (including overdue), show an orange warning badge on the equipment card and include it in the Notifications panel.

---

## 12. Module 8 — Packages

### Purpose

Manage reusable service packages (pricing tiers) for Photography and Videography. When creating an order, the user can select a package to auto-fill the price.

### Layout

- Two sections: **Photography Packages** | **Videography Packages**
- Each package shown as a card with:
  - Package name (e.g. "Gold Package")
  - Sub-type (e.g. "Wedding")
  - Price (Rs.)
  - Description
  - Active/Inactive toggle switch
  - Edit | Delete buttons

**"+ Add Package"** button.

### Add / Edit Package Form

- Service Type (Photography / Videography)
- Sub-type (optional, e.g. Wedding / Portrait)
- Package Name (required)
- Price (Rs., required)
- Description (multi-line, optional)
- Active (checkbox, default checked)

**Query:**
```sql
SELECT * FROM packages WHERE service_type = ? AND is_active = 1 ORDER BY price ASC;
```

---

## 13. Module 9 — Insights

### Purpose

Advanced business intelligence and analysis. Presents the studio's data from two analytical "perspectives."

### Two Perspectives (Tabs or Sections)

**1. Economist View**
Focuses on financial trends:
- Revenue growth month-over-month (%)
- Average order value
- Most profitable service type (photography vs videography)
- Busiest months of the year
- Revenue forecast (simple average-based projection)

**2. Analyst View**
Focuses on operational performance:
- Order completion rate (completed / total)
- Client retention rate (clients with >1 order)
- Most popular sub-types
- Average turnaround time (event_date to editing_deadline)
- Equipment utilisation insights

### Visual Components

- **Radar chart:** multi-axis comparison of performance metrics
- **Pie chart:** service type split (photography % vs videography %)
- **Bar chart:** orders per month for current year
- **Priority cards:** top insights presented as numbered action items

All data is derived from the existing `orders`, `clients`, and `budget_entries` tables — no extra tables needed.

---

## 14. Module 10 — Media Gallery

### Purpose

A local file browser that links physical folders on the computer to orders in the system. This lets the studio browse photos/videos for each shoot without leaving the app.

### How It Works

1. The user selects a root folder (e.g. `D:\Shoots\`) using a native folder picker dialog.
2. The app lists all sub-folders inside the root.
3. Each sub-folder name is matched against known `order_code` values (e.g. a folder named `VX-MP3X5TUC-D8L` maps to that order).
4. Image files (JPG, PNG, WEBP, GIF) inside matching folders are displayed in a grid.
5. Video files (MP4, MOV, AVI) are shown as thumbnails with a play button.
6. Clicking an image opens a lightbox/full-screen viewer.
7. Clicking a video launches it in the system default player (`Process.Start`).

### Implementation Notes (C# / WPF)

- Use `FolderBrowserDialog` or `OpenFolderDialog` for folder selection.
- Use `Directory.GetFiles(path, "*.*", SearchOption.TopDirectoryOnly)` to enumerate files.
- Filter by extension: `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.mp4`, `.mov`, `.avi`, `.mkv`
- Use `BitmapImage` for image thumbnails (load async to avoid UI freeze).
- Match folder names to order codes using a simple lookup dictionary built from the `orders` table.

---

## 15. Module 11 — Data & Backup

### Purpose

Export the entire database to a JSON backup file, import from a previous backup, and optionally clear all data.

### Layout

Three cards:

**Card 1 — Export Backup**
- Description: "Download all your clients, orders, budget entries, and equipment as a single JSON file."
- Button: **"Download Backup"**
- On click: generate JSON and save via `SaveFileDialog` with default filename `VexonBackup_{YYYY-MM-DD}.json`

**Card 2 — Smart Import**
- Description: "Restore from a backup file. Duplicate records are automatically detected and skipped."
- Button: **"Select Backup File"**
- On click: open `OpenFileDialog` (filter: *.json), parse the file, run the import logic
- After import: show results dialog — "Imported: X clients, Y orders, Z budget entries. Skipped: N duplicates."

**Card 3 — Clear Database**
- Description: "Permanently deletes ALL records. Export a backup first."
- Button disabled until a backup has been exported in this session (safety lock)
- On click: show confirmation dialog requiring the user to type `CLEAR_VEXON_DATA`
- On confirm: DELETE all rows from all tables (in correct FK order: fund_movements, budget_entries, orders, clients, equipment, monthly_reports)

### Export JSON Structure

```json
{
  "exportedAt": "2026-05-13T10:00:00.000Z",
  "version": "2.0",
  "data": {
    "clients":       [ { ...client fields... } ],
    "orders":        [ { ...order fields, clientPhone, clientEmail... } ],
    "budget":        [ { ...budget_entry fields... } ],
    "equipment":     [ { ...equipment fields... } ],
    "fundMovements": [ { ...fund_movement fields... } ],
    "settings":      [ { "key": "savings_split_pct", "value": "25" }, ... ]
  }
}
```

**Order export fields** must include `clientPhone` and `clientEmail` (denormalised from the clients table) so orders can be re-linked when importing into a fresh database even if client IDs differ.

### Import Logic — Deduplication Rules

**Clients:** Check for existing record by phone (case-insensitive) OR email. If found → skip, but record `oldId → newId` mapping.

**Orders:** Check by `order_code`. If already exists → skip, but still record `oldOrderId → newOrderId` mapping.

**Budget Entries:** Check by composite key: `description + date + amount`. If match found → skip.

**Equipment:** Check by `serial_number` (if present) OR by `name + brand + model`. If match → skip.

**Fund Movements:** Check by composite key: `movement_type + from_account + to_account + amount + date + description`. If match → skip.

**Settings:** Always `INSERT OR REPLACE` — imported settings overwrite current ones.

**Critical:** When inserting budget entries, look up the `order_id` field in the `orderIdMap` (old → new) before inserting. If the old order ID is not in the map (order was skipped or doesn't exist), insert with `order_id = NULL`. This prevents foreign key constraint failures.

**Clear order (correct FK sequence):**
```sql
DELETE FROM fund_movements;
DELETE FROM budget_entries;
DELETE FROM orders;
DELETE FROM clients;
DELETE FROM equipment;
DELETE FROM monthly_reports;
```

---

## 16. Cross-Cutting Business Logic

### 16.1 Order Code Generation

Format: `VX-{BASE36_TIMESTAMP}-{3_RANDOM_CHARS}`

Example: `VX-MP3X5TUC-D8L`

```csharp
string GenerateOrderCode()
{
    var timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    var base36 = ToBase36(timestamp).ToUpper();
    var random = RandomString(3).ToUpper();
    return $"VX-{base36}-{random}";
}

string ToBase36(long value)
{
    const string chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    var result = "";
    while (value > 0) { result = chars[(int)(value % 36)] + result; value /= 36; }
    return result;
}

string RandomString(int length)
{
    const string chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    var rng = new Random();
    return new string(Enumerable.Range(0, length).Select(_ => chars[rng.Next(chars.Length)]).ToArray());
}
```

Always verify uniqueness after generation — retry if collision:
```sql
SELECT COUNT(*) FROM orders WHERE order_code = ?;
```

### 16.2 Currency Formatting

All monetary values displayed as: `Rs. 25,000.00`

```csharp
string FormatRupees(decimal amount)
    => $"Rs. {amount:N2}";
// Uses en-US number format for comma separators and 2 decimal places
```

Never use USD or any other currency symbol anywhere in the application.

### 16.3 Date Handling

- All dates stored as text in `YYYY-MM-DD` format (ISO 8601)
- `created_at` stored as Unix epoch integer (`unixepoch()`)
- Display dates in `dd MMM yyyy` format (e.g. "13 May 2026")
- Display times in `hh:mm tt` format (e.g. "10:30 AM")

---

## 17. Notifications System

The notification bell icon in the top-right corner shows a count badge when alerts exist. Clicking it opens a side panel listing all current notifications.

### Notification Types

**1. Upcoming Events (within 7 days)**
- Query: `SELECT * FROM orders WHERE event_date BETWEEN date('now') AND date('now', '+7 days') AND status NOT IN ('cancelled', 'fully_completed')`
- Message: "{Client Name} — {sub_type} on {date}"
- Icon: Calendar (blue)

**2. Editing Deadlines (within 5 days)**
- Query: `SELECT * FROM orders WHERE editing_deadline BETWEEN date('now') AND date('now', '+5 days') AND status NOT IN ('cancelled', 'fully_completed')`
- Message: "Editing due for {order_code} by {deadline}"
- Icon: Clock (orange)

**3. Outstanding Balance Payments**
- Query: `SELECT * FROM orders WHERE status = 'completed' AND payment_status = 'deposit_paid'`
- Message: "{Client Name} — Balance of Rs. X outstanding"
- Icon: Money (red)

**4. Equipment Maintenance Due**
- Query: `SELECT * FROM equipment WHERE next_maintenance <= date('now', '+30 days') AND status != 'retired'`
- Message: "{name} maintenance due on {date}"
- Icon: Wrench (orange)

**5. Monthly Report Not Generated**
- If current date is between the 1st and 5th of the month, and last month's report doesn't exist in `monthly_reports`:
- Message: "Generate {last month} report"
- Icon: Chart (green)

All notifications are generated fresh on demand (no separate notifications table needed).

---

## 18. UI / UX Design Guidelines

### Colour Palette

| Name | Hex Code | Usage |
|---|---|---|
| Background (deepest) | `#0A0D14` | App background, sidebar |
| Surface | `#0F1420` | Card backgrounds |
| Surface raised | `#141926` | Elevated cards |
| Border | `#1E2535` | Card borders, dividers |
| Border highlight | `#2A3347` | Hover borders |
| Text primary | `#E2E8F0` | Main text |
| Text secondary | `#94A3B8` | Sub-labels, captions |
| Text muted | `#64748B` | Placeholder text |
| Accent green | `#10B981` | Income, success, savings |
| Accent orange | `#F59E0B` | Equipment, warnings |
| Accent blue | `#3B82F6` | Photography, info |
| Accent purple | `#8B5CF6` | Expenses, videography |
| Accent rose | `#F43F5E` | Partners pool, errors |
| Accent indigo | `#6366F1` | Dashboard KPIs |

### Typography

- **Font Family:** Inter (or Segoe UI as fallback — built into Windows)
- **Heading:** 20–28px, weight 600–700
- **Sub-heading:** 14–16px, weight 500–600, uppercase tracking for section labels
- **Body:** 14px, weight 400
- **Caption/Badge:** 11–12px, weight 500–600

### Dark Theme

The entire application uses a **dark theme** only. No light mode. Background is near-black, cards are slightly lighter surfaces, text is light grey.

### Status Badge Colours

| Status | Background | Text |
|---|---|---|
| COMPLETED / Fully Paid | `#065F46` / `#10B981` | White |
| CONFIRMED / Deposit Paid | `#1E3A5F` / `#3B82F6` | White |
| PENDING / Unpaid | `#374151` / `#9CA3AF` | White |
| IN PROGRESS | `#7C2D12` / `#F59E0B` | White |
| CANCELLED | `#450A0A` / `#EF4444` | White |

### Card Design

All cards have:
- Background: `#0F1420`
- Border: `1px solid #1E2535`
- Border-radius: `12px`
- Padding: `20–24px`
- Subtle `box-shadow` for elevation

### Interactive Elements

- Hover effects: border colour brightens (`#2A3347`), background lightens slightly
- Focus rings: coloured glow matching the relevant accent colour
- Buttons: rounded corners (8px), solid fill or outline styles
- Primary action button: Solid fill with accent colour (e.g. green for "Save", orange for "Confirm")
- Destructive action button: Red fill, requires extra confirmation

### Layout

- **Sidebar width:** 220px (fixed)
- **Top bar height:** 60px
- **Content area:** Remaining width, scrollable
- **Card grid:** 2-column grid for medium-width panels, 4-column for stat cards
- **Maximum content width:** ~1200px centred in the content area

---

## 19. Global Search

Accessible from the search bar in the top bar (always visible). Shortcut: `Ctrl+K`.

### Behaviour

- Typing shows a live dropdown with results
- Results are grouped: **Clients** (up to 20) and **Orders** (up to 30)
- Each client result shows: name + phone
- Each order result shows: order code + client name + event date + service type
- Clicking a result navigates to that record's detail page
- Pressing Escape closes the dropdown

### Query

```sql
-- Clients
SELECT id, name, phone, email FROM clients
WHERE name LIKE '%?%' OR phone LIKE '%?%' OR email LIKE '%?%'
LIMIT 20;

-- Orders
SELECT o.id, o.order_code, o.service_type, o.sub_type, o.event_date, c.name AS client_name
FROM orders o JOIN clients c ON o.client_id = c.id
WHERE o.order_code LIKE '%?%'
   OR c.name LIKE '%?%'
   OR o.event_location LIKE '%?%'
   OR o.sub_type LIKE '%?%'
LIMIT 30;
```

---

## 20. PDF / Print Generation

### Invoice / Bill

Accessible from the Order Detail page via the **"Print Bill"** button.

**Invoice Layout:**

```
┌─────────────────────────────────────────────────┐
│  VEXON STUDIOS                    [Order Code]   │
│  Professional Photography & Videography          │
│                                                  │
│  INVOICE                         Date: DD/MM/YY  │
│                                                  │
│  Bill To:                                        │
│  [Client Name]                                   │
│  [Phone] | [Email]                               │
│                                                  │
│  ─────────────────────────────────────────────── │
│  Service: [sub_type] [service_type]              │
│  Event Date: [date]   Location: [location]       │
│  Package: [package_name]                         │
│  Deliverables: [deliverables]                    │
│                                                  │
│  ─────────────────────────────────────────────── │
│  TOTAL AMOUNT:             Rs. [amount]          │
│  DEPOSIT PAID:             Rs. [deposit_paid]    │
│  BALANCE DUE:              Rs. [balance]         │
│  ─────────────────────────────────────────────── │
│  Payment Mode: [cash/bank transfer]              │
│                                                  │
│  Thank you for choosing Vexon Studios!           │
└─────────────────────────────────────────────────┘
```

**Implementation in C#:**
Use `PrintDialog` with a `FlowDocument` or `FixedDocument` to render the invoice layout, then send to the default printer. Alternatively, use `PDFsharp` library to generate a PDF file which the user can then print or save.

---

## Appendix A — Enumeration Values Reference

### service_type
`photography` | `videography`

### photography sub_type
`wedding` | `pre_wedding` | `engagement` | `portrait` | `corporate` | `product` | `event` | `school` | `graduation` | `other`

### videography sub_type
`wedding` | `engagement` | `prewedding` | `music_video` | `corporate` | `short_film` | `documentary` | `event_coverage` | `commercial` | `other`

### order status
`pending` | `confirmed` | `in_progress` | `completed` | `fully_completed` | `cancelled`

### payment_status
`unpaid` | `deposit_paid` | `fully_paid`

### payment_mode / payment_method
`cash` | `bank_transfer` | `cheque`

### equipment category
`camera` | `lens` | `lighting` | `audio` | `support` | `storage` | `computer` | `drone` | `other`

### equipment status
`available` | `in_use` | `maintenance` | `retired`

### equipment condition
`excellent` | `good` | `fair` | `poor`

### budget_entry type
`income` | `expense`

### budget_entry category (income)
`deposit` | `balance` | `other_income`

### budget_entry category (expense)
`equipment` | `salary` | `travel` | `utilities` | `marketing` | `maintenance` | `other`

### fund_movements movement_type
`payment_in` | `split_pending` | `split_confirmed` | `transfer`

### fund_movements status
`pending` | `confirmed`

### fund_movements to_account / from_account (fund pockets)
`savings` | `equipment` | `expenses` | `profit` | `profit_dilshan` | `profit_tharusha` | `cash` | `bank`

### settings keys
`savings_split_pct` | `equipment_split_pct` | `expenses_split_pct`

---

## Appendix B — Key Business Rules Summary

1. **Order codes are always unique.** Format: `VX-{BASE36_TIMESTAMP}-{3_RANDOM_CHARS}`. Retry on collision.
2. **Every deposit or balance payment auto-creates 4 pending fund splits.** The user must confirm them before they affect pocket balances.
3. **Only confirmed fund_movements affect balances.** Pending splits are visible but don't count.
4. **The Partners Pool is always the remainder** after Savings + Equipment + Expenses percentages are subtracted from 100%.
5. **Partners Pool is split exactly 50/50** between Dilshan and Tharusha. Withdrawals are tracked per-partner via `profit_dilshan` / `profit_tharusha` accounts.
6. **Budget entries store the RAW amount** of income/expenses. Fund movements store the SPLIT allocation. Both tables are updated on every payment — they serve different purposes.
7. **Deleting a client is only allowed** if they have no associated orders (FK constraint). Show a friendly error if blocked.
8. **All monetary values are in Sri Lankan Rupees (Rs.).** Format: `Rs. X,XXX.XX`.
9. **Database file lives at** `%APPDATA%\VexonStudio\vexon.db` on Windows. Create the directory if it doesn't exist.
10. **Smart import never creates duplicates.** Deduplication runs before every insert. The result dialog always shows how many were skipped.
11. **When importing, budget entry `order_id` must be remapped** from old order IDs to new ones. If the order doesn't exist in the new database, set `order_id = NULL`.
12. **The "Clear Database" action requires typing `CLEAR_VEXON_DATA`** as confirmation. The button is disabled until the user has exported a backup in the current session.
13. **Monthly reports are saved to the database** (`monthly_reports` table). They can be regenerated at any time — regenerating overwrites the stored report for that month.

---

*End of Vexon Studio Management System — Master Specification v1.0*
*Built for Vexon Photography / Vexon Studios — Two partners: Dilshan & Tharusha*
