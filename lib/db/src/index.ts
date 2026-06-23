import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "node:path";
import fs from "node:fs";
import { like as _like } from "drizzle-orm";

function getDbPath(): string {
  if (process.env.SQLITE_DB_PATH) return process.env.SQLITE_DB_PATH;
  return path.join(process.cwd(), "vexon.db");
}

const dbPath = getDbPath();
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

// Auto-create all tables on startup (idempotent — safe to run every time)
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS clients (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT    NOT NULL,
    email      TEXT    NOT NULL DEFAULT '',
    phone      TEXT    NOT NULL,
    address    TEXT,
    notes      TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS orders (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code         TEXT    NOT NULL UNIQUE,
    client_id          INTEGER NOT NULL REFERENCES clients(id),
    service_type       TEXT    NOT NULL,
    sub_type           TEXT,
    event_date         TEXT    NOT NULL,
    event_time         TEXT,
    event_end_time     TEXT,
    editing_deadline   TEXT,
    event_location     TEXT,
    duration           REAL,
    amount             REAL    NOT NULL DEFAULT 0,
    deposit_paid       REAL,
    status             TEXT    NOT NULL DEFAULT 'pending',
    payment_status     TEXT    NOT NULL DEFAULT 'unpaid',
    payment_method     TEXT,
    payment_mode       TEXT    NOT NULL DEFAULT 'cash',
    notes              TEXT,
    deliverables       TEXT,
    package_name       TEXT,
    indoor_outdoor     TEXT,
    camera_equipment   TEXT,
    editing_style      TEXT,
    number_of_subjects INTEGER,
    shooting_mode      TEXT,
    color_grading      TEXT,
    audio_recording    INTEGER,
    music_included     INTEGER,
    aspect_ratio       TEXT,
    story_type         TEXT,
    created_at         INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS budget_entries (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    type         TEXT    NOT NULL,
    category     TEXT    NOT NULL,
    description  TEXT    NOT NULL,
    amount       REAL    NOT NULL,
    date         TEXT    NOT NULL,
    payment_mode TEXT    NOT NULL DEFAULT 'cash',
    reference    TEXT,
    order_id     INTEGER,
    pocket_name  TEXT,
    created_at   INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS equipment (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT    NOT NULL,
    brand            TEXT,
    model            TEXT,
    category         TEXT    NOT NULL DEFAULT 'other',
    serial_number    TEXT,
    purchase_date    TEXT,
    purchase_price   REAL,
    status           TEXT    NOT NULL DEFAULT 'available',
    condition        TEXT    DEFAULT 'excellent',
    next_maintenance TEXT,
    notes            TEXT,
    is_owned         INTEGER NOT NULL DEFAULT 1,
    created_at       INTEGER NOT NULL DEFAULT (unixepoch())
  );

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
    report_data      TEXT,
    UNIQUE(year, month)
  );

  CREATE TABLE IF NOT EXISTS packages (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    service_type TEXT    NOT NULL,
    sub_type     TEXT,
    name         TEXT    NOT NULL,
    price        REAL    NOT NULL DEFAULT 0,
    description  TEXT,
    is_active    INTEGER NOT NULL DEFAULT 1,
    created_at   INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS partners (
    id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    name                   TEXT    NOT NULL,
    profit_share_percentage REAL   NOT NULL,
    is_active              INTEGER NOT NULL DEFAULT 1
  );
`);

// Idempotent column additions — SQLite ALTER TABLE has no IF NOT EXISTS support
function addColumnIfMissing(table: string, column: string, def: string) {
  try { sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`); } catch { /* column already exists */ }
}
addColumnIfMissing("partners",  "role",              "TEXT");
addColumnIfMissing("equipment", "last_serviced_date", "TEXT");

// Seed default partners — only if table is empty
const partnerCount = (sqlite.prepare("SELECT COUNT(*) as cnt FROM partners").get() as any).cnt;
if (partnerCount === 0) {
  sqlite.prepare("INSERT INTO partners (name, profit_share_percentage, is_active) VALUES (?, ?, 1)").run("Dilshan", 50.0);
  sqlite.prepare("INSERT INTO partners (name, profit_share_percentage, is_active) VALUES (?, ?, 1)").run("Tharusha", 50.0);
}

// Seed default settings (idempotent — only inserts if key doesn't exist)
const defaultSettings: Record<string, string> = {
  studio_name:    "Vexon Studios",
  studio_phone:   "+94 77 000 0000",
  studio_email:   "hello@vexonstudios.com",
  split_savings:   "25",
  split_equipment: "25",
  split_expenses:  "25",
  studio_address: "Colombo, Sri Lanka",
};
const insertDefault = sqlite.prepare(
  "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)"
);
for (const [key, value] of Object.entries(defaultSettings)) {
  insertDefault.run(key, value);
}

export const db = drizzle(sqlite, { schema });

export * from "./schema";

// Re-export common operators from drizzle-orm
export {
  eq, ne, and, or, like,
  inArray, notInArray,
  isNull, isNotNull,
  sql, asc, desc,
  count, sum, avg,
  between, gt, gte, lt, lte,
} from "drizzle-orm";

// SQLite LIKE is case-insensitive for ASCII — alias ilike to like for PostgreSQL compat
export const ilike = _like;
