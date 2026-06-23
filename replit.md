# Vexon Studio Management System

A complete professional management system for **Vexon Photography** at **Vexon Studios**.

## Overview

Full-stack web application for managing photography and videography studio operations including orders, clients, budget, and calendar. **Version 2.0: fully offline, SQLite-based, no cloud database required.**

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/vexon-studio)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: SQLite + better-sqlite3 + Drizzle ORM (lib/db) — offline, no `DATABASE_URL` needed
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec in lib/api-spec)
- **Build**: esbuild (CJS bundle for dev; SEA exe for Windows desktop)
- **UI**: shadcn/ui components, Tailwind CSS
- **Charts**: Recharts
- **Calendar**: react-day-picker
- **Routing**: Wouter
- **Windows Installer**: NSIS MUI2 (scripts/desktop-build)

## Features

- **Dashboard** — Real-time metrics, recent orders, monthly revenue chart (Rs.)
- **Order Management** — Full CRUD for photography and videography orders with tailored forms
- **Client Management** — Searchable client records with order history
- **Calendar View** — Visual monthly calendar with highlighted booking dates
- **Budget Manager** — Income/expense tracking with category breakdowns, pocket management
- **Equipment Manager** — Studio gear inventory with status and maintenance tracking
- **Monthly Reports** — Saved monthly financial reports with breakdown charts
- **PDF Bill Generation** — Professional invoices via browser print API
- **Data Export / Import** — JSON backup and restore with smart duplicate detection
- **Windows Desktop Installer** — Professional NSIS wizard installer with SEA binary

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes to SQLite (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/vexon-studio run dev` — run frontend locally
- `pnpm --filter @workspace/desktop-build run build` — build Windows installer

## Database Schema

- **clients** — Client records
- **orders** — Photography/videography orders (photography + videography specific fields)
- **budget_entries** — Income and expense entries with pocket tracking
- **equipment** — Studio equipment inventory
- **monthly_reports** — Saved monthly financial reports

## Database Location

- **Dev (Replit)**: `./vexon.db` relative to `process.cwd()` (workspace root)
- **Windows Desktop**: `%APPDATA%\VexonStudio\vexon.db`
- Override with: `SQLITE_DB_PATH` environment variable
- **No `DATABASE_URL` required** — schema auto-created on first startup

## Service Ports

- API Server: 8080 (proxied at /api)
- Frontend: 18370 (proxied at /)
- Desktop app: 4280 (localhost only, auto-opens browser)

## User Preferences

- All currency in **Sri Lankan Rupees (Rs.)** — never USD or other currencies
- SQLite offline-first — no cloud database dependency
- Windows installer must be professional (MUI2 wizard, Add/Remove Programs registration)
