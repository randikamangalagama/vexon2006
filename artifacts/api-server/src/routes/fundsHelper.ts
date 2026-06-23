import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";

let _fdb: Database.Database | null = null;

function getFdb(): Database.Database {
  if (_fdb) return _fdb;
  const dbPath = process.env.SQLITE_DB_PATH ?? path.join(process.cwd(), "vexon.db");
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
  _fdb = new Database(dbPath);
  _fdb.pragma("journal_mode = WAL");
  return _fdb;
}

/**
 * Auto-creates a fund payment_in record + 4 pending splits.
 * Called from orders routes when a deposit or balance payment is received.
 * This ensures every order payment automatically appears in the Budget Manager
 * as a pending split that the user must confirm/accept.
 */
export function logOrderPayment(
  amount: number,
  via: string,
  description: string,
  date?: string,
): number {
  const db = getFdb();
  const amt = Math.round(amount * 100) / 100;
  if (!amt || amt <= 0) return -1;
  const d = date ?? new Date().toISOString().slice(0, 10);

  const rows = db.prepare("SELECT * FROM settings").all() as any[];
  const s: Record<string, string> = {};
  for (const r of rows) s[r.key] = r.value;
  const savPct = Math.min(100, Math.max(0, parseFloat(s.split_savings   ?? s.savings_split_pct   ?? "25"))) / 100;
  const equPct = Math.min(100, Math.max(0, parseFloat(s.split_equipment ?? s.equipment_split_pct ?? "25"))) / 100;
  const expPct = Math.min(100, Math.max(0, parseFloat(s.split_expenses  ?? s.expenses_split_pct  ?? "25"))) / 100;
  const savAmt = Math.round(amt * savPct * 100) / 100;
  const equAmt = Math.round(amt * equPct * 100) / 100;
  const expAmt = Math.round(amt * expPct * 100) / 100;
  const proAmt = Math.round((amt - savAmt - equAmt - expAmt) * 100) / 100;

  const pr = db.prepare(
    "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,date) VALUES (?,?,?,?,?,?,?)"
  ).run(null, via === "bank" ? "bank" : "cash", amt, description, "payment_in", "confirmed", d) as any;
  const paymentId = pr.lastInsertRowid as number;

  const splits = [
    { to: "savings",   amt: savAmt, label: "Savings Account" },
    { to: "equipment", amt: equAmt, label: "Equipment & Emergency" },
    { to: "expenses",  amt: expAmt, label: "Expenses Cash" },
    { to: "profit",    amt: proAmt, label: "Partners Pool" },
  ];
  for (const sp of splits) {
    if (sp.amt > 0) {
      db.prepare(
        "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,payment_ref_id,date) VALUES (?,?,?,?,?,?,?,?)"
      ).run(null, sp.to, sp.amt, `${sp.label} — ${description}`, "split_pending", "pending", paymentId, d);
    }
  }
  return paymentId;
}
