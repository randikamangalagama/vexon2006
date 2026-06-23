import { Router } from "express";
import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

// ─── DB setup (same vexon.db as the rest of the app) ─────────────────────────
function getDbPath(): string {
  if (process.env.SQLITE_DB_PATH) return process.env.SQLITE_DB_PATH;
  return path.join(process.cwd(), "vexon.db");
}

const dbPath = getDbPath();
const dbDir  = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const fdb = new Database(dbPath);
fdb.pragma("journal_mode = WAL");

fdb.exec(`
  CREATE TABLE IF NOT EXISTS fund_movements (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    from_account    TEXT,
    to_account      TEXT,
    amount          REAL    NOT NULL,
    description     TEXT    NOT NULL DEFAULT '',
    movement_type   TEXT    NOT NULL DEFAULT 'transfer',
    status          TEXT    NOT NULL DEFAULT 'confirmed',
    payment_ref_id  INTEGER,
    date            TEXT    NOT NULL DEFAULT (date('now')),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);
fdb.exec(`
  INSERT OR IGNORE INTO settings (key, value) VALUES ('savings_split_pct',  '25');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('equipment_split_pct','25');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('expenses_split_pct', '25');
`);

// ─── Helpers ─────────────────────────────────────────────────────────────────
function all(sql: string, params: unknown[] = []): any[] {
  return fdb.prepare(sql).all(...params) as any[];
}
function run(sql: string, params: unknown[] = []) {
  return fdb.prepare(sql).run(...params);
}

// Only the 4 allocated fund pockets count toward balance
// "cash" and "bank" are metadata fields used for display only
const FUND_POCKETS = ["savings", "equipment", "expenses", "profit"];

function getActivePartnerKeys(): string[] {
  try {
    const rows = all("SELECT name FROM partners WHERE is_active=1");
    return rows.map((r: any) => `profit_${String(r.name).toLowerCase().replace(/\s+/g, "_")}`);
  } catch { return ["profit_dilshan", "profit_tharusha"]; }
}

function getFundBalances(dateFrom?: string, dateTo?: string) {
  // All confirmed movements in the date range
  let confirmed = all("SELECT * FROM fund_movements WHERE status='confirmed'");
  if (dateFrom) confirmed = confirmed.filter((m: any) => m.date >= dateFrom);
  if (dateTo)   confirmed = confirmed.filter((m: any) => m.date <= dateTo);

  // Balance: only track the 4 fund pockets
  const bal: Record<string, number> = { savings: 0, equipment: 0, expenses: 0, profit: 0 };
  for (const m of confirmed) {
    const amt = Number(m.amount);
    if (m.to_account   && bal[m.to_account]   !== undefined) bal[m.to_account]   += amt;
    if (m.from_account && bal[m.from_account] !== undefined) bal[m.from_account] -= amt;
    // Any partner withdrawal (profit_*) reduces the profit pool
    if (m.from_account && String(m.from_account).startsWith("profit_") && !FUND_POCKETS.includes(m.from_account)) {
      bal.profit -= amt;
    }
  }

  const profitCredited = confirmed.filter((m: any) => m.to_account === "profit").reduce((s: number, m: any) => s + Number(m.amount), 0);

  // Compute per-partner withdrawn amounts dynamically
  const partnerWithdrawals: Record<string, number> = {};
  for (const m of confirmed) {
    if (m.from_account && String(m.from_account).startsWith("profit_") && !FUND_POCKETS.includes(m.from_account)) {
      const key = m.from_account as string;
      partnerWithdrawals[key] = (partnerWithdrawals[key] || 0) + Number(m.amount);
    }
  }
  // Legacy aliases kept for backward compat
  const dilshanWithdrawn  = partnerWithdrawals["profit_dilshan"]  || 0;
  const tharushaWithdrawn = partnerWithdrawals["profit_tharusha"] || 0;

  // monthlyReceived = total of all payment_in records in the date range
  let paymentIns = all("SELECT * FROM fund_movements WHERE movement_type='payment_in'");
  if (dateFrom) paymentIns = paymentIns.filter((m: any) => m.date >= dateFrom);
  if (dateTo)   paymentIns = paymentIns.filter((m: any) => m.date <= dateTo);
  const monthlyReceived = paymentIns.reduce((s: number, m: any) => s + Number(m.amount), 0);

  return { ...bal, profitCredited, dilshanWithdrawn, tharushaWithdrawn, partnerWithdrawals, monthlyReceived };
}

function mapMovement(m: any) {
  return {
    id: m.id, fromAccount: m.from_account, toAccount: m.to_account,
    amount: Number(m.amount), description: m.description,
    movementType: m.movement_type, status: m.status || "confirmed",
    paymentRefId: m.payment_ref_id || null,
    date: m.date, createdAt: m.created_at,
  };
}

function getSplitAmounts(total: number) {
  const rows = all("SELECT * FROM settings");
  const s: Record<string, string> = {};
  for (const r of rows) s[r.key] = r.value;
  // Prefer new-style keys (split_savings) set via Budget Splits tab; fall back to old keys
  const savPctRaw  = s.split_savings   ?? s.savings_split_pct   ?? "25";
  const equipPctRaw = s.split_equipment ?? s.equipment_split_pct ?? "25";
  const expPctRaw  = s.split_expenses  ?? s.expenses_split_pct  ?? "25";
  const savPct   = Math.min(100, Math.max(0, parseFloat(savPctRaw)))  / 100;
  const equipPct = Math.min(100, Math.max(0, parseFloat(equipPctRaw))) / 100;
  const expPct   = Math.min(100, Math.max(0, parseFloat(expPctRaw)))  / 100;
  const savAmt  = Math.round(total * savPct   * 100) / 100;
  const equAmt  = Math.round(total * equipPct * 100) / 100;
  const expAmt  = Math.round(total * expPct   * 100) / 100;
  const proAmt  = Math.round((total - savAmt - equAmt - expAmt) * 100) / 100;
  return { savAmt, equAmt, expAmt, proAmt };
}

// ─── Router ───────────────────────────────────────────────────────────────────
const router = Router();

// GET /api/funds/balances?month=X&year=Y
router.get("/balances", (req, res) => {
  let dateFrom: string | undefined;
  let dateTo:   string | undefined;
  if (req.query.month && req.query.year) {
    const m = parseInt(String(req.query.month));
    const y = parseInt(String(req.query.year));
    const pad = (n: number) => String(n).padStart(2, "0");
    const lastDay = new Date(y, m, 0).getDate();
    dateFrom = `${y}-${pad(m)}-01`;
    dateTo   = `${y}-${pad(m)}-${pad(lastDay)}`;
  } else if (req.query.from) {
    dateFrom = String(req.query.from);
    dateTo   = req.query.to ? String(req.query.to) : undefined;
  }
  res.json(getFundBalances(dateFrom, dateTo));
});

// GET /api/funds/pending
router.get("/pending", (_req, res) => {
  const rows = all("SELECT * FROM fund_movements WHERE status='pending' ORDER BY date DESC, created_at DESC");
  res.json(rows.map(mapMovement));
});

// GET /api/funds/payments
router.get("/payments", (_req, res) => {
  const payments = all("SELECT * FROM fund_movements WHERE movement_type='payment_in' ORDER BY date DESC, created_at DESC");
  const result = payments.map((p: any) => {
    const splits = all("SELECT * FROM fund_movements WHERE payment_ref_id=?", [p.id]);
    return { ...mapMovement(p), splits: splits.map(mapMovement) };
  });
  res.json(result);
});

// GET /api/funds/movements
router.get("/movements", (_req, res) => {
  const rows = all("SELECT * FROM fund_movements WHERE status='confirmed' ORDER BY date DESC, created_at DESC");
  res.json(rows.map(mapMovement));
});

// POST /api/funds/log-payment  (manual payment entry from Budget tab)
router.post("/log-payment", (req, res) => {
  const { amount, via, description, date } = req.body;
  const amt = Math.round(Number(amount) * 100) / 100;
  if (!amt || amt <= 0) { res.status(400).json({ error: "Invalid amount" }); return; }
  const d    = date || new Date().toISOString().slice(0, 10);
  const desc = description || "Payment received";

  const pr = run(
    "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,date) VALUES (?,?,?,?,?,?,?)",
    [null, via === "bank" ? "bank" : "cash", amt, desc, "payment_in", "confirmed", d]
  );
  const paymentId = (pr as any).lastInsertRowid;
  const { savAmt, equAmt, expAmt, proAmt } = getSplitAmounts(amt);
  const splits = [
    { to: "savings",   amt: savAmt, label: "Savings Account" },
    { to: "equipment", amt: equAmt, label: "Equipment & Emergency" },
    { to: "expenses",  amt: expAmt, label: "Expenses Cash" },
    { to: "profit",    amt: proAmt, label: "Partners Pool" },
  ];
  for (const sp of splits) {
    if (sp.amt > 0) {
      run(
        "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,payment_ref_id,date) VALUES (?,?,?,?,?,?,?,?)",
        [null, sp.to, sp.amt, `${sp.label} — ${desc}`, "split_pending", "pending", paymentId, d]
      );
    }
  }
  res.status(201).json({ success: true, paymentId, splits: { savings: savAmt, equipment: equAmt, expenses: expAmt, profit: proAmt } });
});

// POST /api/funds/confirm-splits/:paymentId
router.post("/confirm-splits/:paymentId", (req, res) => {
  run(
    "UPDATE fund_movements SET status='confirmed',movement_type='split_confirmed' WHERE payment_ref_id=? AND status='pending'",
    [+req.params.paymentId]
  );
  res.json({ success: true });
});

// POST /api/funds/confirm-split/:id
router.post("/confirm-split/:id", (req, res) => {
  run(
    "UPDATE fund_movements SET status='confirmed',movement_type='split_confirmed' WHERE id=? AND status='pending'",
    [+req.params.id]
  );
  res.json({ success: true });
});

// POST /api/funds/movement
router.post("/movement", (req, res) => {
  const { fromAccount, toAccount, amount, description, movementType, date } = req.body;
  const amt = Math.round(Number(amount) * 100) / 100;
  if (!amt || amt <= 0) { res.status(400).json({ error: "Invalid amount" }); return; }
  // Accept any profit_* key (dynamic partners) or the 4 fund pockets
  const isPartnerWithdrawal = typeof fromAccount === "string" && fromAccount.startsWith("profit_");
  const validFrom = FUND_POCKETS.includes(fromAccount) || isPartnerWithdrawal;
  const validTo   = !toAccount || FUND_POCKETS.includes(toAccount);
  if (!validFrom || !validTo) { res.status(400).json({ error: "Invalid account" }); return; }
  const d = date || new Date().toISOString().slice(0, 10);
  run(
    "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,date) VALUES (?,?,?,?,?,?,?)",
    [fromAccount || null, toAccount || null, amt, description || "Manual movement", movementType || "transfer", "confirmed", d]
  );
  res.status(201).json({ success: true });
});

// DELETE /api/funds/movement/:id
router.delete("/movement/:id", (req, res) => {
  run("DELETE FROM fund_movements WHERE id=?", [+req.params.id]);
  res.json({ success: true });
});

// GET /api/funds/settings
router.get("/settings", (_req, res) => {
  const rows = all("SELECT * FROM settings");
  const obj: Record<string, string> = {};
  for (const r of rows) obj[r.key] = r.value;
  res.json(obj);
});

// POST /api/funds/settings
router.post("/settings", (req, res) => {
  const updates = req.body as Record<string, string>;
  for (const [key, value] of Object.entries(updates)) {
    run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, String(value)]);
  }
  const rows = all("SELECT * FROM settings");
  const obj: Record<string, string> = {};
  for (const r of rows) obj[r.key] = r.value;
  res.json(obj);
});

export default router;
