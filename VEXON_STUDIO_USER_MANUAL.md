# Vexon Studio Management System
## Complete User Manual & Technical Reference

---

## Table of Contents

1. [Software Overview](#1-software-overview)
2. [Technical Specifications](#2-technical-specifications)
3. [System Architecture](#3-system-architecture)
4. [Getting Started](#4-getting-started)
5. [Feature Breakdown](#5-feature-breakdown)
   - 5.1 [Dashboard](#51-dashboard)
   - 5.2 [Order Management](#52-order-management)
   - 5.3 [Client Management](#53-client-management)
   - 5.4 [Calendar View](#54-calendar-view)
   - 5.5 [Budget Manager](#55-budget-manager)
   - 5.6 [Monthly Reports](#56-monthly-reports)
   - 5.7 [Media Gallery](#57-media-gallery)
   - 5.8 [Equipment Manager](#58-equipment-manager)
   - 5.9 [Business Insights](#59-business-insights)
   - 5.10 [Data & Backup](#510-data--backup)
   - 5.11 [Notifications](#511-notifications)
   - 5.12 [Global Search](#512-global-search)
6. [Operating Instructions](#6-operating-instructions)
   - 6.1 [Creating a New Order](#61-creating-a-new-order)
   - 6.2 [Managing Order Lifecycle](#62-managing-order-lifecycle)
   - 6.3 [Recording Payments](#63-recording-payments)
   - 6.4 [Managing Clients](#64-managing-clients)
   - 6.5 [Budget Entry Management](#65-budget-entry-management)
   - 6.6 [Partner Pockets (Dilshan & Tharusha)](#66-partner-pockets-dilshan--tharusha)
   - 6.7 [Generating PDF Reports & Receipts](#67-generating-pdf-reports--receipts)
   - 6.8 [Equipment Tracking](#68-equipment-tracking)
   - 6.9 [Media Gallery Usage](#69-media-gallery-usage)
   - 6.10 [Data Backup & Restore](#610-data-backup--restore)
7. [Database Schema Reference](#7-database-schema-reference)
8. [API Endpoint Reference](#8-api-endpoint-reference)
9. [Desktop Application (Tauri)](#9-desktop-application-tauri)
10. [Code Audit Summary](#10-code-audit-summary)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Software Overview

**Vexon Studio Management System** is a full-featured, professional business management platform built exclusively for **Vexon Photography** operating at **Vexon Studios**. It replaces manual spreadsheets and disconnected apps with a single, integrated system designed around a photography and videography studio's day-to-day workflow.

### What It Does

The system centralises every aspect of studio operations into one dark-themed, cinematic web application:

- **Takes Orders** — Create and manage photography and videography bookings with service-specific detail fields (shooting mode, colour grading, audio recording, aspect ratio, etc.)
- **Tracks Clients** — Maintains a searchable client database with full order history per client
- **Manages Money** — Records all income and expenses, tracks deposits vs. balances due, and automatically creates budget entries when payments are recorded
- **Splits Profit** — Calculates each partner's (Dilshan & Tharusha) 50/50 share of net profit and tracks what each has been paid from their pocket
- **Schedules Work** — Visual calendar showing every booked shoot date with order details on click
- **Tracks Equipment** — Full inventory of owned and rented gear, maintenance schedules, and condition status
- **Generates Documents** — Professional PDF receipts, budget reports, and monthly performance reports via the browser's print dialog
- **Surfaces Insights** — Business intelligence dashboard with revenue trends, client retention metrics, expense analysis, and actionable recommendations
- **Backs Up Data** — One-click JSON export of the entire database and smart import (deduplication prevents double-entries)
- **Alerts You** — Smart notification system for upcoming events, editing deadlines, and unpaid balances

All currency is displayed and recorded in **Sri Lankan Rupees (Rs.)**.

---

## 2. Technical Specifications

| Category | Technology |
|---|---|
| **Monorepo Tool** | pnpm Workspaces |
| **Runtime** | Node.js 24 |
| **Package Manager** | pnpm |
| **Language** | TypeScript 5.9 (strict mode) |
| **Frontend Framework** | React 19 + Vite 6 |
| **Backend Framework** | Express 5 |
| **Database** | PostgreSQL (Replit managed) |
| **ORM** | Drizzle ORM |
| **Validation** | Zod v4 + drizzle-zod |
| **API Contract** | OpenAPI 3.0 (contract-first) |
| **API Client** | Orval (auto-generated React Query hooks) |
| **State Management** | TanStack Query (React Query) v5 |
| **UI Components** | shadcn/ui |
| **Styling** | Tailwind CSS v4 |
| **Charts** | Recharts |
| **Date Handling** | date-fns |
| **Routing** | Wouter |
| **Logging** | Pino + pino-http |
| **Desktop Wrapper** | Tauri v2 (Rust) |
| **Build Tool** | esbuild (API server) + Vite (frontend) |

### Service Ports

| Service | Port | Proxy Path |
|---|---|---|
| Frontend (React/Vite) | 18370 | `/` |
| API Server (Express) | 8080 | `/api` |

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Reverse Proxy (localhost:80)                  │
│              Routes / → Frontend  │  /api → API Server          │
└──────────────────────┬──────────────────────┬───────────────────┘
                       │                      │
          ┌────────────▼────────────┐  ┌──────▼──────────────┐
          │   React + Vite          │  │  Express 5 API       │
          │   artifacts/vexon-      │  │  artifacts/api-      │
          │   studio/               │  │  server/             │
          │                         │  │                      │
          │  • Wouter routing        │  │  Routes:            │
          │  • TanStack Query        │  │  /api/orders        │
          │  • shadcn/ui             │  │  /api/clients       │
          │  • Recharts              │  │  /api/budget        │
          │  • PDF print API         │  │  /api/dashboard     │
          └─────────────────────────┘  │  /api/equipment     │
                                       │  /api/reports       │
          ┌─────────────────────────┐  │  /api/notifications │
          │   Shared Libraries      │  │  /api/search        │
          │                         │  │  /api/admin         │
          │  lib/db            ◄────┼──┤  • Drizzle ORM      │
          │  lib/api-spec           │  │  • Zod validation   │
          │  lib/api-client-react   │  │  • Pino logging     │
          │  lib/api-zod            │  └──────────┬──────────┘
          └─────────────────────────┘             │
                                       ┌──────────▼──────────┐
                                       │  PostgreSQL Database │
                                       │                      │
                                       │  Tables:             │
                                       │  • clients           │
                                       │  • orders            │
                                       │  • budget_entries    │
                                       │  • equipment         │
                                       │  • monthly_reports   │
                                       └─────────────────────┘
```

**Data Flow:** The frontend calls the API exclusively through auto-generated React Query hooks (from `lib/api-client-react`). These hooks are generated from the OpenAPI spec in `lib/api-spec`. The API validates all inputs with Zod schemas (from `lib/api-zod`) and interacts with PostgreSQL via Drizzle ORM (from `lib/db`).

---

## 4. Getting Started

### Prerequisites

- Node.js 24+
- pnpm
- PostgreSQL database (configured via `DATABASE_URL` environment variable)

### Environment Variables

| Variable | Description | Required |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `SESSION_SECRET` | Secret for session signing | Yes |
| `PORT` | Service port (set by Replit per artifact) | Auto |
| `BASE_PATH` | URL base path (set by Replit per artifact) | Auto |

### Running in Development

```bash
# Install all dependencies
pnpm install

# Push database schema
pnpm --filter @workspace/db run push

# Start the API server
pnpm --filter @workspace/api-server run dev

# Start the frontend (in a separate terminal)
pnpm --filter @workspace/vexon-studio run dev

# Full typecheck across all packages
pnpm run typecheck

# Regenerate API client from OpenAPI spec
pnpm --filter @workspace/api-spec run codegen
```

---

## 5. Feature Breakdown

### 5.1 Dashboard

**Location:** `/` (default home screen)

The Dashboard is the central command view for the studio. It loads immediately on startup and shows a real-time snapshot of business health.

**Metric Cards (top row):**
- **This Month Revenue** — Total income from completed/fully-completed orders this calendar month
- **Pending Orders** — Count of orders in `pending` status with confirmed count sub-label
- **Photography** — Total photography session count (all time)
- **Videography** — Total videography project count (all time)

**Monthly Revenue Chart:** Bar chart of revenue per month for the current year, based on completed order amounts. Hovering a bar shows exact revenue and order count.

**Monthly Financial Chart:** Line chart overlaying income vs. expenses vs. profit per month for the current year, sourced from budget entries.

**Partner Pockets:** Live view of Dilshan's and Tharusha's profit share calculations, showing what each has received from their pocket, their calculated 50% share, and the pending receivable amount. Includes a "+" button to quickly log a pocket payment directly from the dashboard.

**Recent Orders:** The 10 most recently created orders with client name, order type, amount, and status badge. Clicking any row navigates to the full order detail.

**Pocket Receipt Printing:** Each partner pocket has a print button that generates a professional PDF receipt showing the partner's name, profit share breakdown, and all pocket entries for the selected month/year.

---

### 5.2 Order Management

**Location:** `/orders`

The order system is the core of the application. It handles both photography and videography bookings with fields specific to each service type.

**Order List View (`/orders`):**
- Lists all orders sorted by event date
- Filter by: status (pending/confirmed/in_progress/completed/fully_completed/cancelled), service type, month, year
- Search by: order code, client name, sub-type, location
- Each row shows: client name, order code, service type icon, event date, status badge, payment status badge, and total amount

**Order Status Flow:**
```
Pending → Confirmed → In Progress → Completed → Fully Completed
                                              ↗
                                   (mark paid)
```

**Payment Status Flow:**
```
Unpaid → Deposit Paid → Fully Paid
```

**Order Detail View (`/orders/:id`):**
Full read-only detail view showing all order fields, with action buttons:
- **Edit** — Opens inline edit form for date, time, location, amounts, notes, deliverables
- **Change Status** — Dropdown to change order lifecycle status
- **Mark as Paid** — Opens payment dialog to record full balance payment
- **Mark Fully Complete** — Sets status to `fully_completed` AND payment to `fully_paid` in one action
- **Print Receipt** — Generates a professional PDF invoice
- **Delete** — Permanent deletion with confirmation dialog

**Photography-Specific Fields:**
Indoor/Outdoor setting, Camera equipment used, Editing style, Number of subjects, Shooting mode

**Videography-Specific Fields:**
Colour grading preference, Audio recording (Yes/No), Music included (Yes/No), Aspect ratio (16:9/9:16/1:1/4:3), Story type, Shooting mode

**Shared Fields:**
Package name, Deliverables description, Event start/end time, Editing deadline, Duration (hours), Notes

**Order Codes:**
Auto-generated unique codes in the format `VX-TIMESTAMP-RANDOM` (e.g. `VX-LQ2A4-K7M`). These are immutable once created.

---

### 5.3 Client Management

**Location:** `/clients`

A searchable database of all studio clients.

**Client List View:**
- Card grid layout showing name, email, phone, address, join date
- Real-time search by name, email, or phone number
- Create new client button

**Client Detail View (`/clients/:id`):**
- Full profile with all contact information
- Complete order history for that client — all past and upcoming orders listed with status and amount
- Edit client information inline via dialog
- Delete client (with safeguard confirmation)

**Client Fields:**
- Full Name / Company Name (required)
- Email Address (required)
- Phone Number (required)
- Physical Address (optional)
- Notes / preferences (optional)

---

### 5.4 Calendar View

**Location:** `/calendar`

Visual monthly calendar showing all booked shoot dates.

**Features:**
- Standard calendar grid with amber underline on booked dates
- Click any date to see all orders scheduled for that day in the right panel
- Month navigation (previous/next arrows)
- Each day panel shows: client name, order code, service type icon (camera/video), event time, location, and status badge
- Clicking an order on the day panel navigates to the full order detail

---

### 5.5 Budget Manager

**Location:** `/budget`

Complete income and expense ledger for the studio.

**Summary Cards:**
- Total Income, Total Expenses, Net Profit
- Cash Income vs. Bank Transfer Income breakdown
- Cash Expenses vs. Bank Transfer Expenses breakdown

**Filtering:**
Filter entries by: month, year, type (income/expense), payment mode, partner pocket name, or keyword search across description, category, and reference fields.

**Transaction Table:**
Each row shows: date, type badge, category, description, payment mode, reference, and amount. Income entries are green, expenses are red.

**Creating Entries:**
Click the "+" button to open the entry form:
- Type: Income or Expense
- Category: Pre-populated list relevant to the selected type (e.g. "Wedding Package", "Equipment", "Travel/Fuel")
- Description: Free text
- Amount (Rs.)
- Date
- Payment Mode: Cash, Bank Transfer, Cheque, Online, Other
- Reference: (optional) cheque number, transaction ID, etc.
- Order ID: (optional) link to a specific order

**Editing & Deletion:**
Each entry has edit (pencil) and delete (trash) icons.

**Print Budget Report:**
Generates a PDF of all entries for the selected month with income/expense summary at the top.

**Partner Pockets Section:**
Dedicated view for Dilshan's and Tharusha's individual pockets. See section 5.1 and 6.6 for details.

---

### 5.6 Monthly Reports

**Location:** `/reports`

Formal monthly performance reports with export to PDF.

**Report Contents:**
- KPI summary: Total Income, Total Expenses, Net Profit, Total Orders, Completed Orders, New Clients
- Full orders table for the month (order code, client, service, date, status, amount)
- Budget entries table (income and expense transactions for the month)
- Expense breakdown by category
- Income breakdown by category

**Generating a Report:**
1. Select the year and month from the dropdowns
2. Click "Generate & Save" — this saves the report to the database
3. Previously generated reports are retrieved instantly without recalculation

**Printing:**
Click the print/download button to open the browser print dialog with a formatted A4-style report layout.

---

### 5.7 Media Gallery

**Location:** `/gallery`

A local file browser for the studio's photo and video archive. Uses the browser's **File System Access API** — no files are uploaded to any server; everything stays on your local disk.

**Setup:**
1. Click "Open Folder" and select your main media directory (e.g. the folder where all client project folders are stored)
2. The gallery scans all subdirectories and indexes every image, video, RAW file, and document
3. The folder selection is remembered across browser sessions via IndexedDB

**File Types Supported:**
- **Images:** JPG, JPEG, PNG, WebP, GIF, BMP, AVIF, TIFF
- **Videos:** MP4, MOV, AVI, MKV, WebM, M4V, MTS, M2TS
- **RAW Files:** CR2, CR3, NEF, ARW, DNG, ORF, RW2, RAF, PEF, RAW
- **Other:** All other file types shown as document icon

**Browsing:**
- Thumbnail grid for images/videos
- Filter by file type (All, Images, Videos, RAW, Other)
- Search by filename
- Sort by name or file size
- Stats bar shows total file count, image count, video count, RAW count, and total disk size

**Lightbox Viewer:**
Click any image/video to open the full-screen lightbox with left/right navigation arrows and file metadata (name, type, size).

**Opening Files:**
Each file has an "Open" button that uses the File System Access API to launch it in the system's default application.

---

### 5.8 Equipment Manager

**Location:** `/equipment`

Full inventory management for all studio gear — owned and rented.

**Equipment Categories:**
Camera Body, Lens, Lighting, Audio, Drone, Stabilizer/Gimbal, Memory & Storage, Computer/Editing, Accessories, Other

**Status Values:**
- **Available** — Ready to use (green)
- **In Use** — Currently deployed on a shoot (blue)
- **Maintenance** — Scheduled service (yellow)
- **Needs Repair** — Requires service before use (orange)
- **Retired** — No longer in service (grey)

**Condition Ratings:**
Excellent, Good, Fair, Poor

**Equipment Fields:**
Name (required), Brand, Model, Category, Serial Number, Purchase Date, Purchase Price (Rs.), Status, Condition, Next Maintenance Date, Notes, Owned / Rented toggle

**Tabs:**
- **All** — Complete inventory
- **Needs Attention** — Equipment due for maintenance (within 30 days) or needing repair
- **Rented** — Items not owned by the studio

**Actions:**
Add, Edit, Delete per item. Maintenance-due items are highlighted with an amber warning banner.

---

### 5.9 Business Insights

**Location:** `/insights`

Advanced analytics and business intelligence dashboard. All data is computed from live orders and budget entries.

**Tabs:**

**Overview Tab:**
- Revenue vs. expense area chart (month by month)
- Service type breakdown doughnut chart (photography vs. videography)
- Revenue by sub-type bar chart (Wedding, Corporate, Portrait, etc.)
- Key metrics: Total Revenue, Avg Order Value, Total Profit, Expense Ratio %, Client Retention %, Client Lifetime Value

**Clients Tab:**
- Best clients ranked by total revenue
- Client acquisition vs. retention metrics
- Repeat client percentage

**Financial Tab:**
- Monthly profit trend line chart
- Break-even analysis (how many orders per month needed to cover expenses)
- Expense category breakdown table with percentages
- Cash vs. bank income split analysis

**Insights Tab:**
AI-style written insights with priority flags (Critical / Attention / Positive / Strategic):
- Revenue performance assessment
- Expense ratio analysis with top expense category
- Booking cadence and peak season identification
- Pricing recommendations based on avg order value
- Client retention health check
- Unpaid balance warning
- Seasonal booking pattern analysis

Each insight card shows: priority badge, time horizon (Immediate / This Quarter / Long-Term / Ongoing), analysis text, and a specific recommended action.

---

### 5.10 Data & Backup

**Location:** `/data`

Full database export/import and data clearing.

**Export (Backup):**
Downloads the entire database as a timestamped JSON file:
`vexon-backup-YYYY-MM-DD-HHmm.json`

Contains: all clients, all orders, all budget entries, all equipment records.

**Import (Restore):**
Upload a previously exported JSON file. The import is **smart** — it deduplicates before inserting:
- Clients: skipped if same phone or email already exists
- Orders: skipped if same order code already exists
- Budget entries: skipped if same description + date + amount combination already exists
- Equipment: skipped if same serial number already exists (or same name+brand+model for items without serial numbers)

Import result shows: how many records were imported vs. skipped per category.

**Clear All Data:**
Permanently deletes all records from all tables. Requires typing the confirmation token `CLEAR_VEXON_DATA` to prevent accidental deletion. This action cannot be undone — always export a backup first.

---

### 5.11 Notifications

**Location:** Bell icon (top right header)

Real-time alert panel checking for time-sensitive items.

**Notification Types:**
- **Upcoming Event** — Any non-cancelled, non-completed order with an event date within the next 7 days. Priority escalates: `>2 days` = Medium, `≤2 days` = High, `Today` = Critical
- **Editing Deadline** — Orders with an editing deadline within the next 5 days that are not yet completed. Same priority escalation
- **Balance Unpaid** — Completed orders where the client has a balance still outstanding. Priority: High
- **Monthly Report Ready** — Appears in the first 3 days of the month if the previous month's report has not yet been generated. Priority: Medium

Notifications are sorted: Critical → High → Medium → Low. Each notification links to the relevant order.

---

### 5.12 Global Search

**Location:** Search bar in the top header

Full-text search across orders and clients simultaneously.

**Searches:**
- Orders by: order code, client name, service sub-type, event location
- Clients by: name, email, phone

Results appear as a dropdown as you type (debounced at 300ms, minimum 2 characters). Clicking a result navigates directly to that order or client profile.

---

## 6. Operating Instructions

### 6.1 Creating a New Order

**Step 1 — Navigate to Orders**
Click "Orders" in the left sidebar, then click the "Create Order" button (top right).

**Step 2 — Select Service Type**
Choose from three cards:
- **Photography** — Unlocks photography-specific fields
- **Videography** — Unlocks videography-specific fields
- **Both** — Photography and videography combined booking

**Step 3 — Select or Create Client**
Use the tabs at the top:
- **Existing Client** — Type to search your client database. Select the matching client.
- **New Client** — Fill in Name, Email, Phone (and optionally Address). A new client record is created automatically when the order is saved.

**Step 4 — Order Details**
Fill in:
- Sub-type (e.g. "Wedding Photography", "Corporate Video")
- Package name (e.g. Gold, Silver, Bronze, Platinum)
- Event Date (date picker with booked dates highlighted in amber)
- Event Time and End Time (optional)
- Editing Deadline (optional)
- Event Location
- Duration in hours
- Total Amount (Rs.)
- Deposit Paid (Rs.)
- Payment Mode and Payment Status

**Step 5 — Service-Specific Fields**
For Photography: indoor/outdoor, camera equipment, editing style, number of subjects, shooting mode.
For Videography: colour grading, audio recording, music, aspect ratio, story type, shooting mode.

**Step 6 — Notes & Deliverables**
Add any client notes and describe the deliverables (e.g. "300+ edited photos, wedding album, USB drive").

**Step 7 — Save**
Click "Create Order". The system generates a unique order code and redirects to the order detail page.

---

### 6.2 Managing Order Lifecycle

Orders move through these statuses. Update them from the order detail page using the "Status" dropdown:

| Status | Meaning |
|---|---|
| `Pending` | Enquiry received, not yet confirmed |
| `Confirmed` | Booking confirmed, deposit may be received |
| `In Progress` | Shoot done, editing underway |
| `Completed` | Editing done, deliverables sent |
| `Fully Completed` | Payment settled, everything done |
| `Cancelled` | Booking cancelled |

**Quick Action — Mark Fully Complete:**
Click the "Mark Fully Complete" button on any completed order. This simultaneously sets status to `fully_completed` AND payment status to `fully_paid` in a single click.

---

### 6.3 Recording Payments

**Recording a Deposit:**
When creating or editing an order, enter the deposit amount in the "Deposit Paid" field and set Payment Status to `Deposit Paid`.

**Recording Full Balance Payment:**
1. Open the order detail page
2. Click "Mark as Paid"
3. A dialog appears showing the exact balance due (Amount − Deposit)
4. Select the payment mode (Cash, Bank Transfer, Cheque, Online, Other)
5. Optionally enter a reference (cheque number, transaction ID)
6. Optionally assign to a partner's pocket (Dilshan or Tharusha)
7. Click "Record Payment"

**What happens automatically:**
- Order payment status updates to `Fully Paid`
- A budget income entry is created automatically with the balance amount, linked to this order
- The entry is categorised as "Photography Services" or "Videography Services" based on the order type

---

### 6.4 Managing Clients

**Adding a New Client (standalone):**
1. Click "Clients" → "New Client"
2. Fill in Name, Email, Phone, Address (optional), Notes (optional)
3. Click "Save Client"

**Viewing Client History:**
Click any client card to open their profile. Scroll down to see all orders associated with that client — past and upcoming — with amounts and status.

**Editing Client Details:**
On the client profile page, click "Edit" to open an inline dialog. Update any field and click Save.

**Deleting a Client:**
On the client profile, click "Delete". A confirmation dialog appears. Note: deleting a client does not delete their associated orders — orders remain with the original client data embedded.

---

### 6.5 Budget Entry Management

**Adding an Income Entry:**
1. Go to "Budget"
2. Click the "+" button
3. Set Type to "Income"
4. Select category (Photography Services, Wedding Package, etc.)
5. Enter description, amount, date, and payment mode
6. Optionally link to an order or assign to a pocket
7. Click "Add Entry"

**Adding an Expense Entry:**
Same process, set Type to "Expense" and select an expense category (Equipment, Travel/Fuel, Marketing, etc.)

**Filtering Entries:**
Use the filter controls above the transaction table to narrow by month, year, type, payment mode, or keyword.

**Editing/Deleting:**
Hover over any row to reveal the edit (pencil) and delete (trash) action buttons.

---

### 6.6 Partner Pockets (Dilshan & Tharusha)

The pocket system tracks how net profit is distributed between the two studio partners.

**How It Works:**
1. The system calculates **Net Profit** = Total Income − Total Expenses for the selected period
2. Each partner's **Profit Share** = Net Profit ÷ 2
3. **Total Received** = Sum of income budget entries tagged to that partner's pocket
4. **Pending Receivable** = Profit Share − Total Received (capped at 0 minimum)

**Logging a Pocket Payment:**
Two ways:

*From the Dashboard:*
- Click the "+" icon on the partner's pocket card
- Enter amount, date, description, and payment mode

*From the Budget page → "Pockets" tab:*
- Use the entry form with the pocket name pre-selected

*From an Order Payment:*
- When using "Mark as Paid" on an order, select the partner's pocket name in the payment dialog — the income entry will automatically be tagged to that pocket

**Pocket Receipt:**
Click the print icon on any pocket card to generate a formatted PDF receipt showing the partner's share breakdown and all individual pocket entries for the period.

---

### 6.7 Generating PDF Reports & Receipts

All PDF generation uses the browser's built-in print dialog. There are no external PDF libraries or servers involved.

**Order Receipt / Invoice:**
On the order detail page, click "Print Receipt". A formatted invoice opens in a new browser window with:
- Vexon Studios header
- Order code, client name, contact details
- Service type and description
- Itemised amount breakdown: total, deposit paid, balance due
- Payment status
- Deliverables
- Notes

**Budget Report:**
On the Budget page, click the printer icon (top right). A formatted monthly report opens with summary totals and a full transaction table.

**Monthly Performance Report:**
On the Reports page, generate a report and click the download/print button. Includes all KPIs, orders table, and budget entries for the month.

**Partner Pocket Receipt:**
On the Dashboard or Budget page, click the print icon on a pocket card.

---

### 6.8 Equipment Tracking

**Adding Equipment:**
1. Go to "Equipment" → click "Add Equipment"
2. Fill in name, brand, model, and category (required)
3. Add serial number, purchase date, purchase price (optional but recommended)
4. Set status (Available by default) and condition
5. Set a next maintenance date if applicable
6. Toggle "Owned by Studio" — leave off for rented equipment
7. Click "Save"

**Updating Status:**
Click the edit (pencil) icon on any equipment card to update its status (e.g. from Available → In Use when taking it on a shoot).

**Maintenance Alerts:**
The "Needs Attention" tab automatically surfaces equipment where the `Next Maintenance` date is within 30 days or the status is `Needs Repair`. An amber warning banner appears on each such item.

**Rented Gear:**
Equipment with "Owned by Studio" toggled off appears under the "Rented" tab for easy tracking of borrowed or hired gear.

---

### 6.9 Media Gallery Usage

The Media Gallery connects to a folder on your local computer — no uploads, no cloud storage.

**First-Time Setup:**
1. Go to "Media Gallery"
2. Click "Open Folder"
3. A system file picker appears — navigate to your main media folder (the root folder containing all client project subfolders)
4. Click "Select Folder" — the browser will ask for permission to access this folder. Click "Allow"
5. The gallery scans all files and builds the index

**The folder selection is remembered.** Next time you open the gallery, it will attempt to reconnect to the same folder automatically and ask for permission again if needed.

**Browsing Files:**
- Use the type filter (All / Images / Videos / RAW / Other) to narrow the view
- Use the search box to find files by name
- The stats bar at the top shows a count of each file type and total disk usage
- Click any thumbnail to open the lightbox viewer

**Lightbox Viewer:**
- Navigate with the left/right arrows or keyboard arrow keys
- The filename, type, and file size are shown at the bottom
- Click the external link icon to open the file in its native application

---

### 6.10 Data Backup & Restore

**Taking a Backup:**
1. Go to "Data & Backup"
2. Click "Export Database Backup"
3. A file named `vexon-backup-YYYY-MM-DD-HHmm.json` is downloaded automatically
4. Store this file in a safe location (external drive, Google Drive, etc.)

**Recommended backup schedule:** Weekly, or before and after any major data entry session.

**Restoring from Backup:**
1. Go to "Data & Backup"
2. Click "Import Backup File"
3. Select your `.json` backup file
4. The system will import all records, skipping any that already exist (safe to run multiple times)
5. A result summary shows how many records were imported vs. skipped per category

**Clearing All Data:**
This is a destructive, irreversible action. Only use it when setting up a fresh instance or resetting test data.
1. Go to "Data & Backup"
2. In the "Danger Zone" section, click "Clear All Data"
3. Type the exact confirmation phrase: `CLEAR_VEXON_DATA`
4. Click "Yes, Delete Everything"

---

## 7. Database Schema Reference

### `clients` Table

| Column | Type | Notes |
|---|---|---|
| `id` | serial (PK) | Auto-increment |
| `name` | text NOT NULL | Full name or company |
| `email` | text NOT NULL | Required for all clients |
| `phone` | text NOT NULL | Required for all clients |
| `address` | text | Optional |
| `notes` | text | Optional |
| `created_at` | timestamp | Auto-set on insert |

### `orders` Table

| Column | Type | Notes |
|---|---|---|
| `id` | serial (PK) | Auto-increment |
| `order_code` | text UNIQUE NOT NULL | Auto-generated (VX-XXXX-XXX) |
| `client_id` | integer FK | References clients.id |
| `service_type` | text NOT NULL | photography / videography / both |
| `sub_type` | text | Wedding Film, Portrait Session, etc. |
| `event_date` | text NOT NULL | YYYY-MM-DD format |
| `event_time` | text | HH:mm format |
| `event_end_time` | text | HH:mm format |
| `editing_deadline` | text | YYYY-MM-DD format |
| `event_location` | text | — |
| `duration` | numeric(5,2) | Hours |
| `amount` | numeric(10,2) NOT NULL | Total order amount in Rs. |
| `deposit_paid` | numeric(10,2) | Deposit received in Rs. |
| `status` | text NOT NULL | pending/confirmed/in_progress/completed/fully_completed/cancelled |
| `payment_status` | text NOT NULL | unpaid/deposit_paid/fully_paid |
| `payment_method` | text | Reference (cheque no., transfer ID) |
| `payment_mode` | text NOT NULL | cash/bank_transfer/cheque/online/other |
| `notes` | text | — |
| `deliverables` | text | — |
| `package_name` | text | Bronze/Silver/Gold/Platinum |
| `indoor_outdoor` | text | Photography |
| `camera_equipment` | text | Photography |
| `editing_style` | text | Photography |
| `number_of_subjects` | integer | Photography |
| `shooting_mode` | text | Photography / Videography |
| `color_grading` | text | Videography |
| `audio_recording` | boolean | Videography |
| `music_included` | boolean | Videography |
| `aspect_ratio` | text | Videography |
| `story_type` | text | Videography |
| `created_at` | timestamp | Auto-set on insert |

### `budget_entries` Table

| Column | Type | Notes |
|---|---|---|
| `id` | serial (PK) | Auto-increment |
| `type` | text NOT NULL | income / expense |
| `category` | text NOT NULL | Photography Services, Equipment, etc. |
| `description` | text NOT NULL | — |
| `amount` | numeric(10,2) NOT NULL | In Rs. |
| `date` | text NOT NULL | YYYY-MM-DD format |
| `payment_mode` | text NOT NULL | cash/bank_transfer/cheque/online/other |
| `reference` | text | Cheque no., transaction ID, etc. |
| `order_id` | integer | Optional link to an order |
| `pocket_name` | text | Dilshan / Tharusha |
| `created_at` | timestamp | Auto-set on insert |

### `equipment` Table

| Column | Type | Notes |
|---|---|---|
| `id` | serial (PK) | Auto-increment |
| `name` | text NOT NULL | — |
| `brand` | text | — |
| `model` | text | — |
| `category` | text NOT NULL | camera_body/lens/lighting/audio/drone/stabilizer/memory_storage/computer/accessories/other |
| `serial_number` | text | — |
| `purchase_date` | text | YYYY-MM-DD format |
| `purchase_price` | numeric(10,2) | In Rs. |
| `status` | text NOT NULL | available/in_use/maintenance/needs_repair/retired |
| `condition` | text | excellent/good/fair/poor |
| `next_maintenance` | text | YYYY-MM-DD format |
| `notes` | text | — |
| `is_owned` | boolean NOT NULL | true = studio owned, false = rented |
| `created_at` | timestamp | Auto-set on insert |

### `monthly_reports` Table

| Column | Type | Notes |
|---|---|---|
| `id` | serial (PK) | Auto-increment |
| `year` | integer NOT NULL | — |
| `month` | integer NOT NULL | 1–12 |
| `generated_at` | timestamp | Auto-set on insert |
| `total_income` | numeric(12,2) | — |
| `total_expenses` | numeric(12,2) | — |
| `net_profit` | numeric(12,2) | — |
| `total_orders` | integer | — |
| `completed_orders` | integer | — |
| `report_data` | jsonb | Full report payload |

**Unique index:** `(year, month)` — only one report per calendar month.

---

## 8. API Endpoint Reference

All endpoints are prefixed with `/api`.

### Health
| Method | Path | Description |
|---|---|---|
| GET | `/healthz` | Returns `{"status":"ok"}` |

### Dashboard
| Method | Path | Description |
|---|---|---|
| GET | `/dashboard/summary` | Studio overview KPIs |
| GET | `/dashboard/recent-orders` | 10 most recent orders |
| GET | `/dashboard/monthly-revenue` | Revenue per month for current year |
| GET | `/dashboard/monthly-financials` | Income/expense/profit per month |

### Orders
| Method | Path | Description |
|---|---|---|
| GET | `/orders` | List orders (filter by status, type, clientId, month, year, search) |
| POST | `/orders` | Create order (existing client) |
| POST | `/orders/create-with-client` | Create order + new client in one call |
| GET | `/orders/calendar` | Orders grouped by date for a given month/year |
| GET | `/orders/:id` | Get single order |
| PUT | `/orders/:id` | Update order fields |
| PATCH | `/orders/:id/status` | Update order status only |
| PATCH | `/orders/:id/mark-paid` | Mark fully paid + auto-create budget entry |
| PATCH | `/orders/:id/fully-complete` | Set fully_completed + fully_paid |
| DELETE | `/orders/:id` | Delete order permanently |

### Clients
| Method | Path | Description |
|---|---|---|
| GET | `/clients` | List clients (optional ?search=) |
| POST | `/clients` | Create client |
| GET | `/clients/:id` | Get single client |
| PUT | `/clients/:id` | Update client |
| DELETE | `/clients/:id` | Delete client |

### Budget
| Method | Path | Description |
|---|---|---|
| GET | `/budget` | List entries (filter by month, year, type, paymentMode, pocketName, search) |
| POST | `/budget` | Create entry |
| PUT | `/budget/:id` | Update entry |
| DELETE | `/budget/:id` | Delete entry |
| GET | `/budget/summary` | Totals, category breakdowns |
| GET | `/budget/pockets` | Partner pocket breakdown |

### Equipment
| Method | Path | Description |
|---|---|---|
| GET | `/equipment` | List equipment (filter by category, status, owned) |
| POST | `/equipment` | Create equipment item |
| PUT | `/equipment/:id` | Update equipment item |
| DELETE | `/equipment/:id` | Delete equipment item |

### Reports
| Method | Path | Description |
|---|---|---|
| GET | `/reports/monthly/:year/:month` | Fetch report data (no save) |
| POST | `/reports/monthly/:year/:month/generate` | Generate and save to DB |
| GET | `/reports/export/database` | Full database export (JSON) |

### Search
| Method | Path | Description |
|---|---|---|
| GET | `/search?q=query` | Search orders and clients simultaneously |

### Notifications
| Method | Path | Description |
|---|---|---|
| GET | `/notifications` | All active notifications with priority |

### Admin
| Method | Path | Description |
|---|---|---|
| GET | `/admin/export` | Export all data for backup |
| POST | `/admin/import` | Import data with deduplication |
| DELETE | `/admin/clear` | Clear all data (requires confirm token) |

---

## 9. Desktop Application (Tauri)

The system includes a **Tauri v2 desktop wrapper** located in `artifacts/vexon-desktop/`. This packages the web application as a native Windows executable with a custom branded window frame.

### Features
- Frameless window with custom title bar
- Vexon brand logo and "Management System" label in the title bar
- Minimize, Maximize/Restore, and Close buttons
- Draggable title bar region
- The sidebar logo is hidden inside the desktop app (brand already shown in title bar)

### Building the Desktop App (Windows)

**Prerequisites:**
- Windows 10/11
- [Rust](https://rustup.rs/) with the `stable` toolchain
- [Node.js 22+](https://nodejs.org/)
- pnpm (`npm install -g pnpm`)
- [Microsoft Visual C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- [WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (usually pre-installed on Windows 11)

**Build Steps:**

```bash
# 1. Clone the project to your Windows machine

# 2. Install dependencies
pnpm install

# 3. Build the frontend
pnpm --filter @workspace/vexon-studio run build

# 4. Build the desktop app (from the vexon-desktop directory)
cd artifacts/vexon-desktop
cargo tauri build
```

The installer is output to:
`artifacts/vexon-desktop/src-tauri/target/release/bundle/nsis/VexonStudioSetup.exe`

**Important:** The desktop app connects to the same backend API server — both the frontend and the API server must be running for the desktop app to work. In a production deployment, the API server runs on the server and the desktop app connects to it over HTTPS.

### Running in Development Mode

```bash
cd artifacts/vexon-desktop
cargo tauri dev
```

This opens the desktop window pointing to `http://localhost:18370` (the Vite dev server).

---

## 10. Code Audit Summary

A comprehensive code audit was completed across the entire codebase on **May 12, 2026**. The following issues were identified and fixed:

### Fixed Issues

| # | Severity | Location | Issue | Fix Applied |
|---|---|---|---|---|
| 1 | **High** | `lib/db/schema/monthlyReports.ts` | Missing unique constraint on `(year, month)` columns — `onConflictDoUpdate` in the reports route would throw a runtime error on duplicate report generation | Added `uniqueIndex("monthly_reports_year_month_idx").on(t.year, t.month)` and ran `db push` |
| 2 | **High** | `api-server/routes/orders.ts` (mark-paid) | `paymentMethod: reference` cleared the existing payment method when no reference was provided (undefined overwrites DB value) | Changed to `paymentMethod: reference \|\| order.paymentMethod \|\| null` |
| 3 | **Medium** | `api-server/routes/search.ts` | Orders search fetched only first 50 records then filtered in memory — large datasets would return incomplete results | Rewrote to use SQL `ilike` for all order fields, running the filter in the database |
| 4 | **Medium** | `api-server/routes/admin.ts` (import) | Import passed `null` for `email` (a NOT NULL column) when importing clients without email — would throw a PostgreSQL constraint violation | Import now defaults to empty string for missing email; also added validation to skip clients without name or phone |
| 5 | **Low** | `api-server/routes/notifications.ts` | Local sort-order variable named `order` was confusingly identical in name to the loop variable `order` from the earlier `for` block | Renamed to `priorityRank`; also changed `|| 3` to `?? 3` to handle 0-priority correctly |
| 6 | **Low** | `api-server/routes/reports.ts` | `let budgetEntries` used where the variable was never reassigned | Changed to `const` |
| 7 | **Low** | Multiple API routes (admin, budget, clients, equipment, orders) | `return res.status(4xx).json(...)` pattern causes TypeScript TS7030 "not all code paths return a value" errors | Changed to `{ res.status().json(...); return; }` pattern throughout |
| 8 | **Low** | `vexon-studio/components/DatePickerCalendar.tsx` | Used react-day-picker v8 API (`Caption`, `Nav` with v8 props) — v9 renamed these | Updated to v9 `MonthCaption` with correct `calendarMonth.date` prop |
| 9 | **Low** | `vexon-studio/components/GlobalSearch.tsx` | Missing required `queryKey` in TanStack Query options | Added `queryKey: getGlobalSearchQueryKey(...)` |
| 10 | **Low** | `vexon-studio/pages/Insights.tsx` | `Object.entries(expensesByCategory)` returned `[string, unknown][]` causing type errors in the sort comparator | Added explicit `as [string, number][]` cast; also typed the `reduce` accumulator with `{} as Record<string, number>` |
| 11 | **Low** | `vexon-studio/pages/orders/OrdersList.tsx` | Comparison `order.serviceType === "both"` unintentional according to TypeScript (type only allows `"photography" \| "videography"`) | Added `as string` cast to allow the `"both"` service type used in the UI |
| 12 | **Low** | `vexon-studio/pages/orders/OrderDetail.tsx` | Mark-paid payload spread caused `paymentMode: string` type mismatch against the API's enum type | Added intersection cast to preserve the enum type through the spread |
| 13 | **Low** | `lib/api-zod/src/index.ts` | Duplicate re-export of `./generated/types` caused TypeScript export conflict | Removed the duplicate export barrel |
| 14 | **Low** | `lib/db/tsconfig.json` + `api-server/tsconfig.json` | Incorrect `customConditions: []` compiler option | Removed the invalid option |

### Overall Health Assessment

| Area | Status | Notes |
|---|---|---|
| TypeScript compilation | ✅ All clean | All 4 packages pass `tsc --noEmit` with zero errors |
| API endpoints | ✅ Functional | All 30+ endpoints return expected responses |
| Database schema | ✅ Applied | All tables and indexes are in sync with the running database |
| Frontend routing | ✅ Working | All 10 navigation routes resolve correctly |
| PDF generation | ✅ Working | Browser print API confirmed working in all 4 print flows |
| Notifications | ✅ Working | Priority sorting fixed, correctly filters cancelled/completed orders |
| Search | ✅ Improved | Now uses SQL-level filtering for accuracy and scale |
| Data import/export | ✅ Fixed | Import no longer crashes on clients missing email |
| Report generation | ✅ Fixed | Unique constraint added — second generation no longer crashes |

---

## 11. Troubleshooting

### "API Status: Offline" shown in sidebar
- The API server is not running. Check the workflow console for errors.
- Ensure `DATABASE_URL` is set and the PostgreSQL database is accessible.

### Orders or clients not appearing after creation
- Hard-refresh the page (Ctrl+Shift+R). TanStack Query caches data — a full refresh forces a re-fetch.
- Check the API server logs for any database errors.

### Monthly report fails to generate
- Ensure the database schema has been pushed (`pnpm --filter @workspace/db run push`).
- The unique index on `(year, month)` must exist for conflict resolution to work.

### Media Gallery shows "Access Denied"
- The browser needs explicit permission to access your local folder.
- Click "Open Folder" again and re-grant access when prompted by the browser.
- This feature requires a Chromium-based browser (Chrome, Edge, Brave). It is not supported in Firefox or Safari.

### PDF receipt shows blank content
- Ensure pop-ups are allowed for this site in your browser settings.
- The receipt opens in a new window — if that window is blocked, the PDF will not appear.

### Import backup shows many "skipped" records
- This is expected behaviour on repeated imports — the deduplication logic prevents double-counting.
- If new records are not being imported when they should be, check that the backup file's email, phone, and order codes don't already exist in the database.

### Search returns no results for an order I can see
- The search is case-insensitive and searches order code, sub-type, location, and client name.
- Searching by client phone or ID number is not supported in the global search — use the client list search instead.

### Desktop app cannot connect to the backend
- The Tauri desktop app requires the API server to be running and accessible.
- In development mode, run `pnpm --filter @workspace/api-server run dev` before launching the desktop app.
- In production, configure `devUrl` in `tauri.conf.json` to point to your deployed API server.

---

*Vexon Studio Management System — Built for Vexon Photography / Vexon Studios*
*Version 1.0 — May 2026*
