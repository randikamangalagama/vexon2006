# Vexon Studio Management System — User Manual
**Version 2.0 | Vexon Photography | May 2026**

---

## Table of Contents
1. [Introduction](#1-introduction)
2. [Getting Started (Web / Replit)](#2-getting-started-web--replit)
3. [Getting Started (Windows Desktop)](#3-getting-started-windows-desktop)
4. [Dashboard](#4-dashboard)
5. [Order Management](#5-order-management)
6. [Client Management](#6-client-management)
7. [Calendar View](#7-calendar-view)
8. [Budget Manager](#8-budget-manager)
9. [Equipment Manager](#9-equipment-manager)
10. [Monthly Reports](#10-monthly-reports)
11. [Data Management (Export / Import / Backup)](#11-data-management-export--import--backup)
12. [PDF Bill Generation](#12-pdf-bill-generation)
13. [Keyboard Shortcuts & Tips](#13-keyboard-shortcuts--tips)
14. [Troubleshooting](#14-troubleshooting)

---

## 1. Introduction

Vexon Studio Management System is a **fully offline**, professional studio management platform built for Vexon Photography. It handles every aspect of your studio operations:

- Photography and videography orders with tailored data fields per service type
- Client records with full order history
- Income and expense tracking in Sri Lankan Rupees (Rs.)
- Monthly revenue reports
- Equipment inventory
- PDF invoice generation
- Data export and import for backup and migration

**All data is stored locally** — no internet connection is required after installation. Your database file is a single portable SQLite file (`vexon.db`).

---

## 2. Getting Started (Web / Replit)

When running in the Replit environment, the system starts automatically:

1. The API server starts on port **8080** (proxied at `/api`)
2. The frontend starts on port **18370** (proxied at `/`)
3. The SQLite database is auto-created at `./vexon.db` in the workspace root on first launch
4. All tables are created automatically — no manual database setup required

**No `.env` file or `DATABASE_URL` is needed.** The system is self-contained.

---

## 3. Getting Started (Windows Desktop)

### Installation

1. Download `VexonStudio-Setup.exe` from the release package
2. Double-click the installer — the MUI2 wizard will guide you through:
   - Welcome screen
   - Installation directory (default: `C:\Program Files\Vexon Studio\`)
   - Progress screen
   - Finish screen with option to launch immediately
3. Shortcuts are created on your **Desktop** and in the **Start Menu** under "Vexon Studio"

### First Launch

- Double-click **Vexon Studio** on your Desktop
- The server starts in a minimized console window
- Your default browser opens automatically at `http://localhost:4280`
- The database is created automatically at `%APPDATA%\VexonStudio\vexon.db`

### Data Location (Windows)

| Item | Path |
|------|------|
| Application | `C:\Program Files\Vexon Studio\` |
| Database | `C:\Users\YourName\AppData\Roaming\VexonStudio\vexon.db` |
| Server log | Same folder as database |

### Uninstallation

Use **Windows Settings → Apps** or **Control Panel → Uninstall a Program**. The database and user data in `%APPDATA%\VexonStudio\` are preserved — delete them manually if you wish to remove all data.

---

## 4. Dashboard

The dashboard gives you an at-a-glance overview of studio performance.

### Metrics Shown
| Card | Description |
|------|-------------|
| Total Revenue | Sum of all income budget entries |
| This Month | Revenue for the current calendar month |
| Pending Orders | Orders with status "pending" or "confirmed" |
| Active Clients | Total number of client records |

### Monthly Revenue Chart
- Displays the last 6 months of net income as a bar chart
- Currency displayed in **Rs.** (Sri Lankan Rupees)

### Recent Orders
- Shows the 5 most recent orders
- Click any order to open its detail view

---

## 5. Order Management

### Creating an Order

1. Click **Orders** in the sidebar, then **+ New Order**
2. Select the service type: **Photography** or **Videography**
3. Fill in the tailored form fields:

**Common Fields (all order types)**
| Field | Description |
|-------|-------------|
| Client | Select existing or type to search; "New Client" creates one inline |
| Event Date | Date of the shoot/event |
| Event Time | Start time |
| Event End Time | End time |
| Location | Venue or address |
| Duration | Duration in hours (decimal, e.g. 2.5) |
| Amount | Total price in Rs. |
| Deposit Paid | Deposit received in Rs. |
| Package Name | E.g. "Gold Package", "Premium" |
| Payment Mode | Cash or Bank Transfer |
| Notes | Internal notes |
| Deliverables | What the client receives |

**Photography-Specific Fields**
| Field | Description |
|-------|-------------|
| Sub-Type | Wedding, Portrait, Commercial, Event, Product, Fashion, Other |
| Indoor / Outdoor | Shooting environment |
| Camera Equipment | Equipment to be used |
| Editing Style | E.g. "Natural", "Moody", "Bright" |
| Number of Subjects | How many people/items |
| Shooting Mode | Continuous, Single, Burst |
| Color Grading | Post-processing style |

**Videography-Specific Fields**
| Field | Description |
|-------|-------------|
| Sub-Type | Wedding, Event, Commercial, Music Video, Corporate, Documentary, Other |
| Aspect Ratio | 16:9, 9:16 (vertical), 4:3, 1:1 |
| Story Type | Short Film, Feature, Highlight, Behind the Scenes |
| Audio Recording | Yes/No |
| Music Included | Yes/No |
| Color Grading | Post-processing style |

### Order Status Workflow

```
Pending → Confirmed → In Progress → Completed → Fully Completed
```

Update status from the order detail view using the **Status** dropdown or quick-action buttons.

### Payment Status

| Status | Meaning |
|--------|---------|
| Unpaid | No payment received |
| Deposit Paid | Partial payment — deposit only |
| Fully Paid | Complete payment received |

Use **Mark as Paid** to record the balance payment. This automatically creates a corresponding income entry in the Budget Manager.

### Order Code

Every order receives a unique code like `VX-M5K1A2-XYZ`. This code appears on invoices and is used for reference.

---

## 6. Client Management

### Adding a Client

1. Click **Clients** in the sidebar → **+ Add Client**
2. Fill in: Name (required), Phone (required), Email, Address, Notes
3. Click **Save**

Alternatively, clients can be created inline when creating a new order — select "New Client" from the client dropdown.

### Searching Clients

Use the search bar to filter by name, phone, or email. The search is case-insensitive.

### Client Detail View

Click any client to see:
- Contact information
- Full order history for that client
- Total revenue from that client

---

## 7. Calendar View

The calendar shows all bookings in a monthly grid.

- **Highlighted dates** have one or more orders
- Click a highlighted date to see the orders for that day
- Use the **← →** arrows to navigate months
- Each order chip shows: client name, service type, and time

---

## 8. Budget Manager

### Adding an Entry

1. Click **Budget** → **+ Add Entry**
2. Select **Income** or **Expense**
3. Fill in:

| Field | Description |
|-------|-------------|
| Category | Select from dropdown (Photography Services, Videography Services, Equipment, Transport, etc.) |
| Description | What this entry is for |
| Amount | In Rs. |
| Date | Transaction date |
| Payment Mode | Cash or Bank Transfer |
| Reference | Invoice number, receipt number, or order code |
| Pocket | Dilshan or Tharusha (for profit-sharing tracking) |
| Linked Order | Optionally link to an order |

### Summary Panel

The top of the Budget page shows:
- **Total Income** for the selected period
- **Total Expenses** for the selected period
- **Net Profit** (Income − Expenses)
- Breakdown by category (pie charts)
- Cash vs Bank Transfer split

### Pocket Management

The "Pockets" tab shows the profit split between Dilshan and Tharusha:
- Net profit is split 50/50
- Each pocket shows: total received, profit share, and pending receivable

### Filtering

Use the filter bar to narrow by:
- Month and year
- Income or Expense
- Payment mode
- Pocket name
- Keyword search

---

## 9. Equipment Manager

Track all studio equipment — owned and rented.

### Adding Equipment

1. Click **Equipment** → **+ Add Equipment**
2. Fill in: Name, Brand, Model, Category, Serial Number, Purchase Date, Purchase Price (Rs.), Status, Condition

**Categories**: Camera, Lens, Lighting, Audio, Drone, Tripod, Stabilizer, Computer, Storage, Bag, Other

**Status options**: Available, In Use, Under Maintenance, Retired

**Condition**: Excellent, Good, Fair, Poor

### Filters

Filter equipment by category, status, or ownership (Owned vs Rented).

---

## 10. Monthly Reports

### Generating a Report

1. Click **Reports** in the sidebar
2. Select the year and month
3. Click **Generate & Save Report**

The report includes:
- Income and expense summary
- Order count and completion rate
- New clients acquired
- Revenue breakdown by category
- Detailed order list
- Detailed budget entry list

### Saved Reports

Previously generated reports are saved and can be retrieved instantly without recalculating. Reports are stored in the database.

---

## 11. Data Management (Export / Import / Backup)

### Exporting Data

**Full Export (JSON)**
1. Go to **Settings / Admin** → **Export Data**
2. A JSON file is downloaded containing all clients, orders, budget entries, and equipment
3. The JSON file is human-readable and can be re-imported

**SQLite Database Export**
Copy the database file directly for backup:
- Replit: `/home/runner/workspace/vexon.db`
- Windows: `%APPDATA%\VexonStudio\vexon.db`

### Importing Data

1. Go to **Settings / Admin** → **Import Data**
2. Select a previously exported JSON file
3. The importer intelligently skips duplicate records:
   - Clients: skipped if same phone or email exists
   - Orders: skipped if same order code exists
   - Budget: skipped if same description + date + amount exists
   - Equipment: skipped if same serial number exists

### Clearing All Data

**Warning: This is irreversible.**

1. Go to **Settings / Admin** → **Clear All Data**
2. Type the confirmation code `CLEAR_VEXON_DATA`
3. Click Confirm

---

## 12. PDF Bill Generation

### Generating an Invoice

1. Open any order's detail view
2. Click **Generate Bill / Print Invoice**
3. Your browser's print dialog opens
4. Select **Save as PDF** as the printer destination
5. Save to your desired location

### Invoice Contents
- Vexon Studio header with logo
- Order code, date, and client information
- Service details (type, sub-type, location, date)
- Itemized pricing (total, deposit paid, balance due) in Rs.
- Payment mode and reference
- Notes and deliverables
- Professional footer

---

## 13. Keyboard Shortcuts & Tips

| Shortcut | Action |
|----------|--------|
| `Ctrl + K` | Open search / command palette (if available) |
| `Escape` | Close any modal or dialog |
| Browser `Ctrl + P` | Print the current page (for PDF invoices) |

**Tips:**
- When recording a balance payment with **Mark as Paid**, a budget income entry is automatically created — no need to add it manually
- Orders and budget entries can be linked — use the "Linked Order" field in Budget to associate expenses with a specific booking
- Use the "Pocket" field consistently to track profit distribution accurately

---

## 14. Troubleshooting

### Server won't start (Windows)

- Ensure no other application is using port **4280**
- Check `%APPDATA%\VexonStudio\vexon-server.log` for error details
- Verify `better_sqlite3.node` exists next to `VexonStudio.exe`
- Try running as Administrator if the `%APPDATA%` folder can't be created

### Browser shows "Cannot connect" (Windows)

- Wait 5–10 seconds after launch for the server to start
- Manually open `http://localhost:4280` in your browser
- Check the minimized console window for error messages

### Data appears empty after restart

- Your database is at `%APPDATA%\VexonStudio\vexon.db` (Windows) or `./vexon.db` (Replit)
- If the file is missing, the database was deleted or moved — restore from backup

### API error on a specific page

- Check the browser console (F12 → Console tab) for the specific error message
- Try refreshing the page
- If the error persists after refresh, check the server console window for details

### Export/Import issues

- Exports are in UTF-8 JSON — ensure the file wasn't corrupted during transfer
- The importer expects the exact format produced by the Export function (version "2.0")
- If importing from an older backup (version "1.0"), amounts will be converted automatically

---

*Vexon Studio Management System — Built for Vexon Photography, Vexon Studios*
*All amounts in Sri Lankan Rupees (Rs.) | Data stored locally — no cloud dependency*
