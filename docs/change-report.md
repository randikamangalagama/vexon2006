# Vexon Studio Management System — Change & Bug Report
**Version 2.0 | Migration to SQLite + Windows Desktop Installer**
**Date: May 2026**

---

## Executive Summary

Version 2.0 of Vexon Studio Management System is a complete infrastructure overhaul converting the system from a cloud-hosted PostgreSQL database to an **offline-first SQLite database**. This enables the application to run as a standalone Windows desktop application with no internet connection required after installation. A professional Windows installer (NSIS MUI2) is included for easy deployment.

---

## 1. Breaking Changes

### 1.1 Database Engine Replaced

| Item | Before (v1.x) | After (v2.0) |
|------|---------------|--------------|
| Database | PostgreSQL | SQLite (better-sqlite3 v12.9.0) |
| Connection | `DATABASE_URL` env variable (cloud) | Local file `vexon.db` |
| Driver | `pg` (node-postgres) | `better-sqlite3` |
| ORM adapter | `drizzle-orm/node-postgres` | `drizzle-orm/better-sqlite3` |
| Schema DSL | `pgTable`, `serial`, `numeric`, `timestamp`, `boolean`, `jsonb` | `sqliteTable`, `integer({autoIncrement})`, `real`, `integer({mode:'timestamp'})`, `integer({mode:'boolean'})`, `text({mode:'json'})` |
| Schema file | `drizzle.config.ts` dialect: `"postgresql"` | dialect: `"sqlite"`, `SQLITE_DB_PATH` env var |

**Impact**: All data must be migrated via the JSON export/import feature if upgrading from v1.x. The PostgreSQL database is no longer needed and `DATABASE_URL` is no longer required.

### 1.2 Environment Variables

| Variable | v1.x | v2.0 |
|----------|------|------|
| `DATABASE_URL` | **Required** | **Removed** |
| `SQLITE_DB_PATH` | Not present | Optional — defaults to `./vexon.db` in `process.cwd()` |
| `PORT` | Required | Required (unchanged) |

---

## 2. Schema Changes

All five tables were migrated from PostgreSQL types to SQLite-compatible types.

### 2.1 Type Mapping Applied

| PostgreSQL Type | SQLite Equivalent (Drizzle) | Notes |
|----------------|----------------------------|-------|
| `serial` primary key | `integer().primaryKey({ autoIncrement: true })` | AUTOINCREMENT semantics preserved |
| `numeric(10,2)` | `real` | Native SQLite floating-point; no precision specifier |
| `timestamp` with `defaultNow()` | `integer({ mode: 'timestamp' }).default(sql\`(unixepoch())\`)` | Stored as Unix timestamp integer; Drizzle returns JS `Date` |
| `boolean` | `integer({ mode: 'boolean' })` | Stored as 0/1; Drizzle returns true/false |
| `jsonb` | `text({ mode: 'json' })` | Stored as JSON string; Drizzle auto-parses on read |
| `uniqueIndex(...)` | `uniqueIndex(...)` from `drizzle-orm/sqlite-core` | Same API, different package |

### 2.2 Files Changed
- `lib/db/src/schema/clients.ts`
- `lib/db/src/schema/orders.ts`
- `lib/db/src/schema/budget.ts`
- `lib/db/src/schema/equipment.ts`
- `lib/db/src/schema/monthlyReports.ts`

### 2.3 Auto-Schema Initialization

**New behavior (v2.0):** `lib/db/src/index.ts` now runs `CREATE TABLE IF NOT EXISTS` for all 5 tables on every startup. This means:
- No manual migration or `drizzle-kit push` is needed on first run
- Safe to restart at any time (idempotent)
- Tables are created in the correct dependency order (clients → orders → budget_entries)

---

## 3. Bug Fixes

### 3.1 String/Number Type Coercion Bugs (Critical — Data Corruption Risk)

**Root Cause:** PostgreSQL's `numeric` type returns string values from `pg` driver. Routes were written with `String(amount)` conversions compatible with `numeric`. After migrating to SQLite `real`, amounts are native JavaScript numbers, and `String(number)` inserts would fail with a type error or be rejected by Drizzle's type system.

**Files Fixed:**

#### `artifacts/api-server/src/routes/orders.ts`
| Location | Before | After |
|----------|--------|-------|
| `orderValues()` — duration | `body.duration != null ? String(body.duration) : undefined` | `body.duration != null ? Number(body.duration) : undefined` |
| `orderValues()` — amount | `body.amount != null ? String(body.amount) : "0"` | `body.amount != null ? Number(body.amount) : 0` |
| `orderValues()` — depositPaid | `body.depositPaid != null ? String(body.depositPaid) : undefined` | `body.depositPaid != null ? Number(body.depositPaid) : undefined` |
| `mark-paid` route — balance | `amount: String(balance)` | `amount: balance` |
| Import `ilike` | Imported from `@workspace/db` | Removed from import (now uses `or` only; `ilike` aliased to `like` in db package) |

#### `artifacts/api-server/src/routes/budget.ts`
| Location | Before | After |
|----------|--------|-------|
| POST handler | `amount: String(b.amount)` | `amount: Number(b.amount) \|\| 0` |
| PUT handler | `amount: String(b.amount)` | `amount: Number(b.amount) \|\| 0` |

#### `artifacts/api-server/src/routes/equipment.ts`
| Location | Before | After |
|----------|--------|-------|
| POST handler | `purchasePrice: body.purchasePrice != null ? String(body.purchasePrice) : null` | `purchasePrice: body.purchasePrice != null ? Number(body.purchasePrice) : null` |
| PUT handler | Same as POST | Same fix |

#### `artifacts/api-server/src/routes/reports.ts`
| Location | Before | After |
|----------|--------|-------|
| `generate` route — totalIncome | `totalIncome: String(report.summary.totalIncome)` | `totalIncome: report.summary.totalIncome` |
| `generate` route — totalExpenses | `totalExpenses: String(report.summary.totalExpenses)` | `totalExpenses: report.summary.totalExpenses` |
| `generate` route — netProfit | `netProfit: String(report.summary.netProfit)` | `netProfit: report.summary.netProfit` |
| `onConflictDoUpdate` set | Same String conversions; missing `generatedAt` | Numbers + `generatedAt: new Date()` added |

#### `artifacts/api-server/src/routes/admin.ts`
| Location | Before | After |
|----------|--------|-------|
| Export route | Raw database values (amounts as strings from pg) | Explicit `Number()` conversion for all money fields |
| Import orders | `duration: String(o.duration)`, `amount: String(o.amount)`, `depositPaid: String(o.depositPaid)` | `Number()` for all |
| Import budget | `amount: String(b.amount)` | `amount: Number(b.amount) \|\| 0` |
| Import equipment | `purchasePrice: String(e.purchasePrice)` | `purchasePrice: Number(e.purchasePrice)` |
| Export version | `"1.0"` | `"2.0"` |
| Duplicate key in budget import | `b.amount` compared as string | `Number(b.amount)` for consistent key matching |

### 3.2 `ilike` Compatibility Bug (PostgreSQL → SQLite)

**Bug:** PostgreSQL has `ILIKE` (case-insensitive LIKE) as a built-in operator. SQLite has no `ILIKE` — its `LIKE` is case-insensitive for ASCII characters by default.

**Fix:** In `lib/db/src/index.ts`, `ilike` is now exported as an alias for `like`:
```typescript
export const ilike = _like; // SQLite LIKE is case-insensitive for ASCII
```
All routes importing `ilike` from `@workspace/db` continue to work without modification. The SQL generated changes from `ILIKE '%..%'` to `LIKE '%..%'`, which is functionally equivalent for ASCII/Latin text.

### 3.3 `DATABASE_URL` Startup Crash Bug

**Bug:** `lib/db/src/index.ts` threw a fatal error on startup if `DATABASE_URL` was not set:
```typescript
if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set...");
}
```

**Fix:** Removed entirely. `lib/db/src/index.ts` now opens (or creates) a SQLite file without any required environment variable. The path is determined by `SQLITE_DB_PATH` env var or defaults to `./vexon.db`.

### 3.4 `drizzle.config.ts` Startup Crash Bug

**Bug:** `lib/db/drizzle.config.ts` also threw if `DATABASE_URL` was not set, preventing `drizzle-kit push` from running with helpful error messages.

**Fix:** Updated to use `SQLITE_DB_PATH` with a fallback to `./vexon.db`.

### 3.5 `better-sqlite3` Native Module Resolution in api-server

**Bug:** After adding `better-sqlite3` to `lib/db` dependencies, the api-server's esbuild bundle left it as an external import in `dist/index.mjs`. Because pnpm only installs native modules for packages that declare them as a direct dependency, `better-sqlite3` was not symlinked into `artifacts/api-server/node_modules/`, causing a `ERR_MODULE_NOT_FOUND` crash on startup.

**Fix:**
1. Added `better-sqlite3: "^12.9.0"` to `artifacts/api-server/package.json` dependencies
2. Added `@types/better-sqlite3` to devDependencies
3. Added `nodePaths` to `artifacts/api-server/build.mjs` to include `lib/db/node_modules` for esbuild resolution during bundling
4. Kept `better-sqlite3` in the external list so it is resolved at runtime via the pnpm symlink (where `bindings` package can correctly locate `better_sqlite3.node` relative to its package root)

### 3.6 `onConflictDoUpdate` Missing `generatedAt` Update

**Bug:** When regenerating a monthly report, the `onConflictDoUpdate` set clause did not update `generatedAt`, so the timestamp of the report was never refreshed on re-generation.

**Fix:** Added `generatedAt: new Date()` to the `set` clause.

---

## 4. New Features

### 4.1 Auto-Schema Bootstrap

All 5 database tables are created automatically on first startup via `sqlite.exec(CREATE TABLE IF NOT EXISTS ...)`. No `drizzle-kit push` or manual migration script is required.

**Benefit:** Zero-configuration first-run experience for both the Replit environment and the Windows desktop installer.

### 4.2 WAL Mode + Foreign Keys

SQLite is configured with:
```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
```
WAL (Write-Ahead Logging) improves concurrent read performance and prevents database corruption during crashes. Foreign key enforcement catches referential integrity errors at the database level.

### 4.3 Windows Installer (NSIS MUI2)

A professional Windows installer script (`scripts/desktop-build/vexon-installer.nsi`) is generated during the build process and compiled by `makensis`.

**Installer features:**
- MUI2 Modern UI with Welcome, Directory, InstFiles, and Finish wizard pages
- Finish page with "Launch Vexon Studio now" checkbox
- Desktop shortcut (minimized window style to keep console unobtrusive)
- Start Menu folder "Vexon Studio" with app and uninstall shortcuts
- Registered in Windows **Add/Remove Programs** with version info and publisher
- Registry keys for installation tracking (`HKLM\Software\VexonStudio`)
- Version information embedded in installer PE header (`VIProductVersion 2.0.0.0`)
- Uninstaller included — runs from Add/Remove Programs cleanly
- LZMA solid compression for smallest possible installer size

**Install layout:**
```
C:\Program Files\Vexon Studio\
  VexonStudio.exe          ← Node.js SEA (Single Executable Application)
  better_sqlite3.node      ← Windows prebuilt native module (ABI 137, win32-x64)
  public\                  ← Bundled frontend assets
  Uninstall.exe            ← NSIS-generated uninstaller
```

### 4.4 Native Module Redirect (SEA Banner)

For the Windows desktop build, the esbuild bundle banner injects a `Module._resolveFilename` override that redirects any `require('...better_sqlite3.node')` call to the `.node` file placed next to `VexonStudio.exe`. This allows a clean install layout without requiring a `node_modules/` directory.

### 4.5 SQLite Database Path for Desktop App

The `desktop-entry.ts` sets `SQLITE_DB_PATH` to `%APPDATA%\VexonStudio\vexon.db` on Windows, ensuring:
- Database is in the user's profile directory (survives app updates/reinstalls)
- No admin permissions needed to write data
- Standard Windows data location

### 4.6 Admin Export Version Bump

The admin export route now sets `"version": "2.0"` instead of `"1.0"`, allowing future import logic to distinguish v1.x (PostgreSQL string amounts) from v2.0 (number amounts).

---

## 5. Dependencies Changed

### `lib/db/package.json`

| Package | Before | After |
|---------|--------|-------|
| `pg` | `^8.20.0` | **Removed** |
| `@types/pg` | `^8.18.0` | **Removed** |
| `better-sqlite3` | Not present | `^12.9.0` |
| `@types/better-sqlite3` | Not present | `^7.6.13` |

### `artifacts/api-server/package.json`

| Package | Before | After |
|---------|--------|-------|
| `better-sqlite3` | Not present | `^12.9.0` (dependencies) |
| `@types/better-sqlite3` | Not present | `^7.6.13` (devDependencies) |

### `scripts/desktop-build/package.json`

| Package | Before | After |
|---------|--------|-------|
| `esbuild-plugin-pino` | `^2.3.3` | **Removed** (not needed for desktop build) |

---

## 6. Files Changed Summary

| File | Type of Change |
|------|---------------|
| `lib/db/package.json` | Removed pg/types-pg; added better-sqlite3 |
| `lib/db/drizzle.config.ts` | PostgreSQL → SQLite dialect, SQLITE_DB_PATH |
| `lib/db/src/index.ts` | Complete rewrite: better-sqlite3 driver, auto-schema, ilike alias |
| `lib/db/src/schema/clients.ts` | pgTable → sqliteTable, all column types |
| `lib/db/src/schema/orders.ts` | pgTable → sqliteTable, numeric → real, boolean → integer mode |
| `lib/db/src/schema/budget.ts` | pgTable → sqliteTable, numeric → real |
| `lib/db/src/schema/equipment.ts` | pgTable → sqliteTable, numeric → real, boolean → integer mode |
| `lib/db/src/schema/monthlyReports.ts` | pgTable → sqliteTable, jsonb → text mode:json, numeric → real |
| `artifacts/api-server/package.json` | Added better-sqlite3, @types/better-sqlite3 |
| `artifacts/api-server/build.mjs` | Added nodePaths for lib/db resolution; removed sqlite3/pg from external list clarification |
| `artifacts/api-server/src/routes/orders.ts` | String → Number fixes; removed ilike import |
| `artifacts/api-server/src/routes/budget.ts` | String → Number fixes for amount |
| `artifacts/api-server/src/routes/equipment.ts` | String → Number fixes for purchasePrice |
| `artifacts/api-server/src/routes/reports.ts` | String → Number fixes; generatedAt in onConflictDoUpdate |
| `artifacts/api-server/src/routes/admin.ts` | String → Number fixes all routes; export version "2.0"; improved export mapping |
| `scripts/desktop-build/src/desktop-entry.ts` | Removed DATABASE_URL; added SQLITE_DB_PATH; auto-open browser |
| `scripts/desktop-build/build.mjs` | Added: better-sqlite3 Windows prebuilt download, NSIS script generation, makensis compilation, native module redirect banner |
| `scripts/desktop-build/package.json` | Removed esbuild-plugin-pino |
| `docs/user-manual.md` | **New** — comprehensive user manual |
| `docs/change-report.md` | **New** — this document |

---

## 7. Known Limitations

1. **SQLite concurrent writes**: SQLite supports only one writer at a time. For a single-user studio management system this is not a concern, but would need reconsideration for multi-user networked use.

2. **Windows prebuilt dependency**: The Windows installer requires a prebuilt `better_sqlite3.node` for Node.js ABI 137 (Node.js v24.x, win32-x64). If the prebuilt is not available on the GitHub releases page, the build script falls back to `prebuild-install`.

3. **No automatic migration from v1.x**: Users upgrading from the PostgreSQL version must export data from the old system and import it into the new SQLite system using the JSON export/import feature.

4. **SQLite LIKE is ASCII case-insensitive only**: The `ilike` alias uses SQLite's `LIKE` operator which is case-insensitive for ASCII characters but case-sensitive for Unicode characters outside the ASCII range. For Sinhala or Tamil text searches, case sensitivity is not an issue (no case distinction exists in those scripts).

---

## 8. Testing Results

| Test | Result |
|------|--------|
| Full TypeScript typecheck (`pnpm run typecheck`) | ✅ PASS — 0 errors |
| API server startup | ✅ PASS — listening on port 8080 |
| GET /api/healthz | ✅ `{"status":"ok"}` |
| GET /api/clients | ✅ `[]` (empty fresh database) |
| POST /api/clients | ✅ Client created with auto-incremented ID |
| GET /api/orders | ✅ `[]` |
| GET /api/budget | ✅ `[]` |
| GET /api/equipment | ✅ `[]` |
| SQLite WAL mode | ✅ Enabled |
| Auto-schema creation | ✅ All 5 tables created on first startup |
| Frontend build (Vite) | ✅ Running on port 18370 |
| NSIS build script generated | ✅ `vexon-installer.nsi` written |

---

*Prepared by: Vexon Studio Development Team | Version 2.0 | May 2026*
