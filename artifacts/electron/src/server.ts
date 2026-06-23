// Vexon Studio Desktop Server — uses Node.js 24 built-in sqlite (no native build needed)
import express from "express";
import cors from "cors";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { format } from "date-fns";

// ─── Init ─────────────────────────────────────────────────────────────────
// Accept SQLITE_DB_PATH (canonical) or DB_PATH (backward-compat)
const dbPath = process.env["SQLITE_DB_PATH"] || process.env["DB_PATH"] || path.join(__dirname, "vexon-studio.db");
const webPath = process.env["WEB_PATH"] || path.join(__dirname, "..", "web");
const PORT = parseInt(process.env["PORT"] ?? "17380", 10);

console.log("[server] db:", dbPath);
console.log("[server] web:", webPath);
console.log("[server] port:", PORT);

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode=WAL");
db.exec("PRAGMA foreign_keys=ON");

// ─── Schema / migrations ──────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT NOT NULL,
    address TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT,
    client_id INTEGER NOT NULL REFERENCES clients(id),
    service_type TEXT NOT NULL,
    sub_type TEXT,
    package_name TEXT,
    event_date TEXT NOT NULL,
    event_time TEXT,
    event_end_time TEXT,
    editing_deadline TEXT,
    event_location TEXT,
    duration REAL,
    amount REAL NOT NULL DEFAULT 0,
    deposit_paid REAL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    payment_status TEXT NOT NULL DEFAULT 'unpaid',
    payment_method TEXT,
    payment_mode TEXT DEFAULT 'cash',
    notes TEXT,
    deliverables TEXT,
    indoor_outdoor TEXT,
    camera_equipment TEXT,
    editing_style TEXT,
    number_of_subjects INTEGER,
    shooting_mode TEXT,
    story_type TEXT,
    color_grading TEXT,
    audio_recording INTEGER DEFAULT 0,
    music_included INTEGER DEFAULT 0,
    aspect_ratio TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS budget_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    payment_mode TEXT DEFAULT 'cash',
    reference TEXT,
    order_id INTEGER REFERENCES orders(id),
    pocket_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS monthly_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    total_income REAL NOT NULL DEFAULT 0,
    total_expenses REAL NOT NULL DEFAULT 0,
    net_profit REAL NOT NULL DEFAULT 0,
    total_orders INTEGER NOT NULL DEFAULT 0,
    completed_orders INTEGER NOT NULL DEFAULT 0,
    report_data TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(year, month)
  );
  CREATE TABLE IF NOT EXISTS equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    brand TEXT,
    model TEXT,
    category TEXT NOT NULL DEFAULT 'other',
    serial_number TEXT,
    purchase_date TEXT,
    purchase_price REAL,
    status TEXT NOT NULL DEFAULT 'available',
    condition TEXT DEFAULT 'excellent',
    next_maintenance TEXT,
    notes TEXT,
    is_owned INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS packages (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    service_type TEXT    NOT NULL,
    sub_type     TEXT,
    name         TEXT    NOT NULL,
    price        REAL    NOT NULL DEFAULT 0,
    description  TEXT,
    is_active    INTEGER NOT NULL DEFAULT 1,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS partners (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    name                    TEXT NOT NULL,
    profit_share_percentage REAL NOT NULL DEFAULT 50,
    is_active               INTEGER NOT NULL DEFAULT 1,
    role                    TEXT
  );
  CREATE TABLE IF NOT EXISTS fund_movements (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    from_account    TEXT,
    to_account      TEXT,
    amount          REAL    NOT NULL,
    description     TEXT    NOT NULL,
    movement_type   TEXT    NOT NULL DEFAULT 'manual',
    status          TEXT    NOT NULL DEFAULT 'confirmed',
    payment_ref_id  INTEGER,
    date            TEXT    NOT NULL DEFAULT (date('now')),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);
db.exec(`
  INSERT OR IGNORE INTO settings (key, value) VALUES ('savings_split_pct', '25');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('equipment_split_pct', '25');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('expenses_split_pct', '25');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('split_savings', '25');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('split_equipment', '25');
  INSERT OR IGNORE INTO settings (key, value) VALUES ('split_expenses', '25');
`);
// Column migrations for existing DBs
try { db.exec("ALTER TABLE fund_movements ADD COLUMN status TEXT NOT NULL DEFAULT 'confirmed'"); } catch {}
try { db.exec("ALTER TABLE fund_movements ADD COLUMN payment_ref_id INTEGER"); } catch {}
try { db.exec("ALTER TABLE partners ADD COLUMN role TEXT"); } catch {}
console.log("[server] migrations done");

// ─── Helpers ─────────────────────────────────────────────────────────────
function genCode(): string {
  return `VX-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
}

function all(sql: string, params: any[] = []): any[] {
  const stmt = db.prepare(sql);
  return stmt.all(...params) as any[];
}

function get(sql: string, params: any[] = []): any {
  const stmt = db.prepare(sql);
  return stmt.get(...params);
}

function run(sql: string, params: any[] = []): any {
  const stmt = db.prepare(sql);
  return stmt.run(...params);
}

function getSettings(): Record<string, string> {
  const rows = all("SELECT * FROM settings");
  const s: Record<string, string> = {};
  for (const r of rows) s[r.key] = r.value;
  return s;
}

function getSplitPcts(): { savings: number; equipment: number; expenses: number; profit: number } {
  const s = getSettings();
  const savings   = Math.min(100, Math.max(0, parseInt(s.split_savings   || s.savings_split_pct   || "25")));
  const equipment = Math.min(100, Math.max(0, parseInt(s.split_equipment || s.equipment_split_pct || "25")));
  const expenses  = Math.min(100, Math.max(0, parseInt(s.split_expenses  || s.expenses_split_pct  || "25")));
  const profit    = Math.max(0, 100 - savings - equipment - expenses);
  return { savings, equipment, expenses, profit };
}

/**
 * Auto-creates a fund payment_in record + 4 pending splits.
 * Called from order routes when a deposit or balance payment is received.
 */
function logPaymentToFunds(amount: number, via: string, description: string, date: string) {
  const amt = Math.round(amount * 100) / 100;
  if (!amt || amt <= 0) return;
  const splits = getSplitPcts();
  const savAmt = Math.round(amt * (splits.savings   / 100) * 100) / 100;
  const equAmt = Math.round(amt * (splits.equipment / 100) * 100) / 100;
  const expAmt = Math.round(amt * (splits.expenses  / 100) * 100) / 100;
  const proAmt = Math.round((amt - savAmt - equAmt - expAmt) * 100) / 100;
  const pr = run(
    "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,date) VALUES (?,?,?,?,?,?,?)",
    [null, via === "bank" ? "bank" : "cash", amt, description, "payment_in", "confirmed", date]
  );
  const paymentId = pr.lastInsertRowid;
  const splitList = [
    { to: "savings",   amt: savAmt, label: "Savings Account" },
    { to: "equipment", amt: equAmt, label: "Equipment & Emergency" },
    { to: "expenses",  amt: expAmt, label: "Expenses Cash" },
    { to: "profit",    amt: proAmt, label: "Partners Pool" },
  ];
  for (const sp of splitList) {
    if (sp.amt > 0) {
      run(
        "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,payment_ref_id,date) VALUES (?,?,?,?,?,?,?,?)",
        [null, sp.to, sp.amt, `${sp.label} — ${description}`, "split_pending", "pending", paymentId, date]
      );
    }
  }
}

function mapClient(c: any) {
  return {
    id: c.id, name: c.name, email: c.email ?? null, phone: c.phone,
    address: c.address ?? null, notes: c.notes ?? null, createdAt: c.created_at,
  };
}

function mapOrder(o: any, clientName: string) {
  const amount = Number(o.amount || 0);
  const depositPaid = Number(o.deposit_paid || 0);
  return {
    id: o.id, orderCode: o.order_code, clientId: o.client_id, clientName,
    clientPhone: o.client_phone ?? null, clientEmail: o.client_email ?? null,
    serviceType: o.service_type, subType: o.sub_type, packageName: o.package_name,
    eventDate: o.event_date, eventTime: o.event_time, eventEndTime: o.event_end_time,
    editingDeadline: o.editing_deadline, eventLocation: o.event_location,
    duration: o.duration, amount, depositPaid,
    balanceDue: amount - depositPaid,
    status: o.status, paymentStatus: o.payment_status,
    paymentMethod: o.payment_method, paymentMode: o.payment_mode,
    notes: o.notes, deliverables: o.deliverables,
    indoorOutdoor: o.indoor_outdoor, cameraEquipment: o.camera_equipment,
    editingStyle: o.editing_style, numberOfSubjects: o.number_of_subjects,
    shootingMode: o.shooting_mode, storyType: o.story_type,
    colorGrading: o.color_grading,
    audioRecording: !!o.audio_recording, musicIncluded: !!o.music_included,
    aspectRatio: o.aspect_ratio, createdAt: o.created_at,
  };
}

function insertOrder(b: any, code?: string): any {
  const stmt = db.prepare(`
    INSERT INTO orders (order_code,client_id,service_type,sub_type,package_name,event_date,event_time,event_end_time,editing_deadline,event_location,duration,amount,deposit_paid,status,payment_status,payment_method,payment_mode,notes,deliverables,indoor_outdoor,camera_equipment,editing_style,number_of_subjects,shooting_mode,story_type,color_grading,audio_recording,music_included,aspect_ratio)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  const result = stmt.run(
    code || genCode(), b.clientId, b.serviceType, b.subType || null, b.packageName || null,
    b.eventDate, b.eventTime || null, b.eventEndTime || null, b.editingDeadline || null,
    b.eventLocation || null, b.duration ?? null, Number(b.amount || 0), Number(b.depositPaid || 0),
    b.status || "pending", b.paymentStatus || "unpaid",
    b.paymentMethod || null, b.paymentMode || "cash",
    b.notes || null, b.deliverables || null, b.indoorOutdoor || null,
    b.cameraEquipment || null, b.editingStyle || null,
    b.numberOfSubjects ?? null, b.shootingMode || null, b.storyType || null,
    b.colorGrading || null, b.audioRecording ? 1 : 0, b.musicIncluded ? 1 : 0,
    b.aspectRatio || null
  );
  return get("SELECT * FROM orders WHERE id=?", [result.lastInsertRowid]);
}

function getOrderWithClient(id: number) {
  return get(`SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id WHERE o.id=?`, [id]);
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ─── Express ──────────────────────────────────────────────────────────────
const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(webPath));

// Health
app.get("/api/healthz", (_req, res) => {
  res.json({ status: "ok", version: "2.1.0", db: "node:sqlite" });
});

// ─── Clients ──────────────────────────────────────────────────────────────
app.get("/api/clients", (req, res) => {
  let clients = all("SELECT * FROM clients ORDER BY name");
  if (req.query.search) {
    const s = String(req.query.search).toLowerCase();
    clients = clients.filter((c: any) =>
      c.name.toLowerCase().includes(s) || c.phone?.includes(s) || (c.email?.toLowerCase() ?? "").includes(s)
    );
  }
  res.json(clients.map(mapClient));
});

app.post("/api/clients", (req, res) => {
  const b = req.body;
  const r = run("INSERT INTO clients (name,email,phone,address,notes) VALUES (?,?,?,?,?)",
    [b.name, b.email || null, b.phone, b.address || null, b.notes || null]);
  res.status(201).json(mapClient(get("SELECT * FROM clients WHERE id=?", [r.lastInsertRowid])));
});

app.get("/api/clients/:id", (req, res) => {
  const c = get("SELECT * FROM clients WHERE id=?", [+req.params.id]);
  if (!c) return res.status(404).json({ error: "Not found" });
  res.json(mapClient(c));
});

app.put("/api/clients/:id", (req, res) => {
  const b = req.body;
  run("UPDATE clients SET name=?,email=?,phone=?,address=?,notes=? WHERE id=?",
    [b.name, b.email || null, b.phone, b.address || null, b.notes || null, +req.params.id]);
  const c = get("SELECT * FROM clients WHERE id=?", [+req.params.id]);
  if (!c) return res.status(404).json({ error: "Not found" });
  res.json(mapClient(c));
});

app.delete("/api/clients/:id", (req, res) => {
  run("DELETE FROM clients WHERE id=?", [+req.params.id]);
  res.json({ success: true });
});

app.get("/api/clients/:id/orders", (req, res) => {
  const rows = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id WHERE o.client_id=? ORDER BY o.event_date DESC", [+req.params.id]);
  res.json(rows.map((r: any) => mapOrder(r, r.client_name || "")));
});

// ─── Orders ───────────────────────────────────────────────────────────────
app.get("/api/orders/calendar", (req, res) => {
  const { month, year } = req.query;
  const rows = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id");
  const filtered = rows.filter((r: any) => {
    const d = new Date(r.event_date);
    return d.getMonth() + 1 === Number(month) && d.getFullYear() === Number(year);
  });
  const grouped: Record<string, any[]> = {};
  for (const r of filtered) {
    const k = r.event_date.slice(0, 10);
    if (!grouped[k]) grouped[k] = [];
    grouped[k].push(r);
  }
  res.json(Object.entries(grouped).map(([date, rs]) => ({
    date, count: rs.length,
    orders: rs.map((r: any) => mapOrder(r, r.client_name || "")),
  })));
});

app.post("/api/orders/create-with-client", (req, res) => {
  const { client: cb, order: ob } = req.body;
  const cr = run("INSERT INTO clients (name,email,phone,address,notes) VALUES (?,?,?,?,?)",
    [cb.name, cb.email || null, cb.phone, cb.address || null, cb.notes || null]);
  const client = get("SELECT * FROM clients WHERE id=?", [cr.lastInsertRowid]);
  const orderRow = insertOrder({ ...ob, clientId: client.id });
  const deposit = Number(ob.depositPaid || 0);
  if (deposit > 0) {
    const orderCode = orderRow.order_code;
    const depositDesc = `Deposit — ${ob.subType || ob.serviceType} for ${cb.name} (${orderCode})`;
    const depositDate = new Date().toISOString().slice(0, 10);
    run("INSERT INTO budget_entries (type,category,description,amount,date,payment_mode,reference,order_id) VALUES (?,?,?,?,?,?,?,?)",
      ["income", ob.serviceType === "photography" ? "Photography Services" : "Videography Services",
       depositDesc, deposit, depositDate, ob.paymentMode || "cash", orderCode, orderRow.id]);
    logPaymentToFunds(deposit, ob.paymentMode || "cash", depositDesc, depositDate);
  }
  res.status(201).json({ order: mapOrder(orderRow, client.name), client: mapClient(client) });
});

app.get("/api/orders", (req, res) => {
  let rows = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id ORDER BY o.event_date");
  const { status, type, clientId, month, year, search } = req.query;
  if (status) rows = rows.filter((r: any) => r.status === status);
  if (type) rows = rows.filter((r: any) => r.service_type === type);
  if (clientId) rows = rows.filter((r: any) => r.client_id === Number(clientId));
  if (month) rows = rows.filter((r: any) => new Date(r.event_date).getMonth() + 1 === Number(month));
  if (year) rows = rows.filter((r: any) => new Date(r.event_date).getFullYear() === Number(year));
  if (search) {
    const s = String(search).toLowerCase();
    rows = rows.filter((r: any) =>
      r.order_code?.toLowerCase().includes(s) || r.client_name?.toLowerCase().includes(s) ||
      r.sub_type?.toLowerCase().includes(s) || r.event_location?.toLowerCase().includes(s)
    );
  }
  res.json(rows.map((r: any) => mapOrder(r, r.client_name || "")));
});

app.post("/api/orders", (req, res) => {
  const orderRow = insertOrder(req.body);
  const client = get("SELECT * FROM clients WHERE id=?", [orderRow.client_id]);
  const deposit = Number(req.body.depositPaid || 0);
  if (deposit > 0) {
    const orderCode = orderRow.order_code;
    const svc = req.body.serviceType;
    const depositDesc = `Deposit — ${req.body.subType || svc} for ${client?.name || ""} (${orderCode})`;
    const depositDate = new Date().toISOString().slice(0, 10);
    run("INSERT INTO budget_entries (type,category,description,amount,date,payment_mode,reference,order_id) VALUES (?,?,?,?,?,?,?,?)",
      ["income", svc === "photography" ? "Photography Services" : "Videography Services",
       depositDesc, deposit, depositDate, req.body.paymentMode || "cash", orderCode, orderRow.id]);
    logPaymentToFunds(deposit, req.body.paymentMode || "cash", depositDesc, depositDate);
  }
  res.status(201).json(mapOrder(orderRow, client?.name || ""));
});

app.get("/api/orders/:id", (req, res) => {
  const r = getOrderWithClient(+req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });
  res.json(mapOrder(r, r.client_name || ""));
});

app.put("/api/orders/:id", (req, res) => {
  const b = req.body;
  run(`UPDATE orders SET client_id=?,service_type=?,sub_type=?,package_name=?,event_date=?,event_time=?,event_end_time=?,editing_deadline=?,event_location=?,duration=?,amount=?,deposit_paid=?,status=?,payment_status=?,payment_method=?,payment_mode=?,notes=?,deliverables=?,indoor_outdoor=?,camera_equipment=?,editing_style=?,number_of_subjects=?,shooting_mode=?,story_type=?,color_grading=?,audio_recording=?,music_included=?,aspect_ratio=? WHERE id=?`,
    [b.clientId, b.serviceType, b.subType || null, b.packageName || null, b.eventDate,
     b.eventTime || null, b.eventEndTime || null, b.editingDeadline || null, b.eventLocation || null,
     b.duration ?? null, Number(b.amount || 0), Number(b.depositPaid || 0),
     b.status || "pending", b.paymentStatus || "unpaid", b.paymentMethod || null, b.paymentMode || "cash",
     b.notes || null, b.deliverables || null, b.indoorOutdoor || null, b.cameraEquipment || null,
     b.editingStyle || null, b.numberOfSubjects ?? null, b.shootingMode || null, b.storyType || null,
     b.colorGrading || null, b.audioRecording ? 1 : 0, b.musicIncluded ? 1 : 0, b.aspectRatio || null,
     +req.params.id]);
  const r = getOrderWithClient(+req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });
  res.json(mapOrder(r, r.client_name || ""));
});

app.patch("/api/orders/:id/status", (req, res) => {
  run("UPDATE orders SET status=? WHERE id=?", [req.body.status, +req.params.id]);
  const r = getOrderWithClient(+req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });
  res.json(mapOrder(r, r.client_name || ""));
});

app.patch("/api/orders/:id/mark-paid", (req, res) => {
  const id = +req.params.id;
  const { paymentMode = "cash", reference, pocketName } = req.body;
  const r = getOrderWithClient(id);
  if (!r) return res.status(404).json({ error: "Not found" });
  const balance = Number(r.amount) - Number(r.deposit_paid || 0);
  run("UPDATE orders SET payment_status='fully_paid', payment_mode=?, payment_method=? WHERE id=?",
    [paymentMode, reference || null, id]);
  if (balance > 0) {
    const balanceDesc = `Balance payment — ${r.sub_type || r.service_type} for ${r.client_name} (${r.order_code})`;
    const balanceDate = new Date().toISOString().slice(0, 10);
    run("INSERT INTO budget_entries (type,category,description,amount,date,payment_mode,reference,order_id,pocket_name) VALUES (?,?,?,?,?,?,?,?,?)",
      ["income", r.service_type === "photography" ? "Photography Services" : "Videography Services",
       balanceDesc, balance, balanceDate, paymentMode, reference || r.order_code, id, pocketName || null]);
    logPaymentToFunds(balance, paymentMode, balanceDesc, balanceDate);
  }
  const updated = getOrderWithClient(id);
  res.json(mapOrder(updated, updated.client_name || ""));
});

app.patch("/api/orders/:id/fully-complete", (req, res) => {
  run("UPDATE orders SET status='fully_completed' WHERE id=?", [+req.params.id]);
  const r = getOrderWithClient(+req.params.id);
  if (!r) return res.status(404).json({ error: "Not found" });
  res.json(mapOrder(r, r.client_name || ""));
});

app.delete("/api/orders/:id", (req, res) => {
  run("DELETE FROM orders WHERE id=?", [+req.params.id]);
  res.json({ success: true });
});

// ─── Budget ───────────────────────────────────────────────────────────────
function getBudgetFiltered(q: any): any[] {
  let entries = all("SELECT * FROM budget_entries ORDER BY date");
  if (q.month) entries = entries.filter((e: any) => new Date(e.date).getMonth() + 1 === Number(q.month));
  if (q.year) entries = entries.filter((e: any) => new Date(e.date).getFullYear() === Number(q.year));
  if (q.type) entries = entries.filter((e: any) => e.type === q.type);
  if (q.paymentMode) entries = entries.filter((e: any) => e.payment_mode === q.paymentMode);
  if (q.pocketName) entries = entries.filter((e: any) => e.pocket_name === q.pocketName);
  if (q.search) {
    const s = String(q.search).toLowerCase();
    entries = entries.filter((e: any) => e.description.toLowerCase().includes(s) || e.category.toLowerCase().includes(s));
  }
  return entries;
}

function mapBudgetEntry(e: any) {
  return { id: e.id, type: e.type, category: e.category, description: e.description,
    amount: Number(e.amount), date: e.date, paymentMode: e.payment_mode, reference: e.reference,
    orderId: e.order_id, pocketName: e.pocket_name, createdAt: e.created_at };
}

app.get("/api/budget/summary", (req, res) => {
  const entries = getBudgetFiltered(req.query).map(mapBudgetEntry);
  const inc = entries.filter((e) => e.type === "income");
  const exp = entries.filter((e) => e.type === "expense");
  const ti = inc.reduce((s, e) => s + e.amount, 0);
  const te = exp.reduce((s, e) => s + e.amount, 0);
  const ibc: Record<string, number> = {}; const ebc: Record<string, number> = {};
  for (const e of inc) ibc[e.category] = (ibc[e.category] || 0) + e.amount;
  for (const e of exp) ebc[e.category] = (ebc[e.category] || 0) + e.amount;
  res.json({
    totalIncome: ti, totalExpenses: te, netProfit: ti - te,
    cashIncome: inc.filter(e => e.paymentMode === "cash").reduce((s, e) => s + e.amount, 0),
    bankTransferIncome: inc.filter(e => e.paymentMode === "bank_transfer").reduce((s, e) => s + e.amount, 0),
    cashExpenses: exp.filter(e => e.paymentMode === "cash").reduce((s, e) => s + e.amount, 0),
    bankTransferExpenses: exp.filter(e => e.paymentMode === "bank_transfer").reduce((s, e) => s + e.amount, 0),
    incomeByCategory: Object.entries(ibc).map(([category, amount]) => ({ category, amount })),
    expenseByCategory: Object.entries(ebc).map(([category, amount]) => ({ category, amount })),
  });
});

// GET /api/budget/pockets — dynamic partner pockets from DB partners table
app.get("/api/budget/pockets", (req, res) => {
  const entries = getBudgetFiltered(req.query).map(mapBudgetEntry);
  const ti = entries.filter(e => e.type === "income").reduce((s, e) => s + e.amount, 0);
  const splits = getSplitPcts();
  const profitPool = ti * (splits.profit / 100);
  const partners = all("SELECT * FROM partners WHERE is_active=1");
  res.json(partners.map((p: any) => {
    const pct = Number(p.profit_share_percentage) / 100;
    const profitShare = profitPool * pct;
    // Support both dynamic key (profit_<name>) and name-based pocket entries
    const partnerKey = `profit_${p.name.toLowerCase().replace(/\s+/g, "_")}`;
    const pe = entries.filter(e => e.pocketName === partnerKey || e.pocketName === p.name);
    const received = pe.filter(e => e.type === "income").reduce((s, e) => s + e.amount, 0);
    return {
      id: p.id,
      name: p.name,
      profitSharePercentage: Number(p.profit_share_percentage),
      totalReceived: received,
      profitShare,
      pendingReceivable: Math.max(0, profitShare - received),
      entries: pe,
    };
  }));
});

// GET /api/budget/accounts — 4-pocket breakdown with dynamic partner list
app.get("/api/budget/accounts", (req, res) => {
  const entries = getBudgetFiltered(req.query).map(mapBudgetEntry);
  const splits = getSplitPcts();
  const totalIncome   = entries.filter(e => e.type === "income").reduce((s, e) => s + e.amount, 0);
  const totalExpenses = entries.filter(e => e.type === "expense").reduce((s, e) => s + e.amount, 0);
  const allocSavings   = totalIncome * (splits.savings   / 100);
  const allocEquipment = totalIncome * (splits.equipment / 100);
  const allocExpenses  = totalIncome * (splits.expenses  / 100);
  const allocProfit    = totalIncome * (splits.profit    / 100);
  const expenseByCategory: Record<string, number> = {};
  for (const e of entries.filter(e => e.type === "expense")) {
    expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + e.amount;
  }
  const activePartners = all("SELECT * FROM partners WHERE is_active=1");
  const partners = activePartners.map((p: any) => {
    const pct = Number(p.profit_share_percentage);
    const share = allocProfit * (pct / 100);
    return { id: p.id, name: p.name, profitSharePercentage: pct, share };
  });
  res.json({
    totalIncome, totalExpenses, splits,
    pockets: {
      savings:   { allocated: allocSavings,   balance: allocSavings },
      equipment: { allocated: allocEquipment, balance: allocEquipment },
      expenses:  { allocated: allocExpenses,  balance: allocExpenses - totalExpenses, totalExpenses },
      profit:    { allocated: allocProfit,    balance: allocProfit },
    },
    partners,
    expenseByCategory: Object.entries(expenseByCategory)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
  });
});

app.get("/api/budget", (req, res) => {
  res.json(getBudgetFiltered(req.query).map(mapBudgetEntry));
});

app.post("/api/budget", (req, res) => {
  const b = req.body;
  const r = run("INSERT INTO budget_entries (type,category,description,amount,date,payment_mode,reference,order_id,pocket_name) VALUES (?,?,?,?,?,?,?,?,?)",
    [b.type, b.category, b.description, Number(b.amount), b.date, b.paymentMode || "cash", b.reference || null, b.orderId || null, b.pocketName || null]);
  res.status(201).json(mapBudgetEntry(get("SELECT * FROM budget_entries WHERE id=?", [r.lastInsertRowid])));
});

app.put("/api/budget/:id", (req, res) => {
  const b = req.body;
  run("UPDATE budget_entries SET type=?,category=?,description=?,amount=?,date=?,payment_mode=?,reference=?,order_id=?,pocket_name=? WHERE id=?",
    [b.type, b.category, b.description, Number(b.amount), b.date, b.paymentMode || "cash", b.reference || null, b.orderId || null, b.pocketName || null, +req.params.id]);
  const e = get("SELECT * FROM budget_entries WHERE id=?", [+req.params.id]);
  if (!e) return res.status(404).json({ error: "Not found" });
  res.json(mapBudgetEntry(e));
});

app.delete("/api/budget/:id", (req, res) => {
  run("DELETE FROM budget_entries WHERE id=?", [+req.params.id]);
  res.json({ success: true });
});

// ─── Dashboard ────────────────────────────────────────────────────────────
app.get("/api/dashboard/summary", (_req, res) => {
  const orders = all("SELECT * FROM orders");
  const totalClients = (get("SELECT COUNT(*) as c FROM clients") as any).c;
  const now = new Date(); const tm = now.getMonth() + 1; const ty = now.getFullYear();
  const tmo = orders.filter((o: any) => { const d = new Date(o.event_date); return d.getMonth() + 1 === tm && d.getFullYear() === ty; });
  res.json({
    totalOrders: orders.length,
    pendingOrders: orders.filter((o: any) => o.status === "pending").length,
    confirmedOrders: orders.filter((o: any) => o.status === "confirmed").length,
    completedOrders: orders.filter((o: any) => o.status === "completed" || o.status === "fully_completed").length,
    totalRevenue: orders.filter((o: any) => o.status === "completed" || o.status === "fully_completed").reduce((s: number, o: any) => s + Number(o.amount), 0),
    totalClients,
    photographyOrders: orders.filter((o: any) => o.service_type === "photography").length,
    videographyOrders: orders.filter((o: any) => o.service_type === "videography").length,
    thisMonthRevenue: tmo.filter((o: any) => o.status === "completed" || o.status === "fully_completed").reduce((s: number, o: any) => s + Number(o.amount), 0),
    thisMonthOrders: tmo.length,
  });
});

app.get("/api/dashboard/recent-orders", (_req, res) => {
  const rows = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id ORDER BY o.created_at DESC LIMIT 10");
  res.json(rows.map((r: any) => mapOrder(r, r.client_name || "")));
});

app.get("/api/dashboard/monthly-revenue", (_req, res) => {
  const year = new Date().getFullYear();
  const orders = all("SELECT * FROM orders WHERE strftime('%Y',event_date)=?", [String(year)]);
  res.json(MONTHS.map((month, i) => {
    const mo = orders.filter((o: any) => new Date(o.event_date).getMonth() === i);
    return { month, monthNumber: i + 1, revenue: mo.filter((o: any) => o.status === "completed" || o.status === "fully_completed").reduce((s: number, o: any) => s + Number(o.amount), 0), orders: mo.length };
  }));
});

app.get("/api/dashboard/monthly-financials", (_req, res) => {
  const year = new Date().getFullYear();
  const budget = all("SELECT * FROM budget_entries WHERE strftime('%Y',date)=?", [String(year)]);
  res.json(MONTHS.map((month, i) => {
    const e = budget.filter((e: any) => new Date(e.date).getMonth() === i);
    const inc = e.filter((x: any) => x.type === "income").reduce((s: number, x: any) => s + Number(x.amount), 0);
    const exp = e.filter((x: any) => x.type === "expense").reduce((s: number, x: any) => s + Number(x.amount), 0);
    return { month, monthNumber: i + 1, year, income: inc, expenses: exp, profit: inc - exp };
  }));
});

// ─── Search ───────────────────────────────────────────────────────────────
app.get("/api/search", (req, res) => {
  const q = String(req.query.q || "").toLowerCase().trim();
  if (!q || q.length < 2) return res.json({ clients: [], orders: [] });
  const clients = all("SELECT * FROM clients").filter((c: any) =>
    c.name.toLowerCase().includes(q) || c.phone?.includes(q) || (c.email?.toLowerCase() ?? "").includes(q)
  ).slice(0, 5).map(mapClient);
  const orders = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id")
    .filter((r: any) => r.order_code?.toLowerCase().includes(q) || r.client_name?.toLowerCase().includes(q) || r.sub_type?.toLowerCase().includes(q))
    .slice(0, 5)
    .map((r: any) => mapOrder(r, r.client_name || ""));
  res.json({ clients, orders });
});

// ─── Notifications ────────────────────────────────────────────────────────
app.get("/api/notifications", (_req, res) => {
  const today = new Date();
  const notifications: any[] = [];
  const rows = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id");
  for (const o of rows) {
    if (o.status === "fully_completed" || o.status === "cancelled") continue;
    const diff = Math.ceil((new Date(o.event_date).getTime() - today.getTime()) / 86400000);
    if (diff >= 0 && diff <= 7)
      notifications.push({ id: `event-${o.id}`, type: "upcoming_event", title: `Event in ${diff === 0 ? "TODAY" : `${diff}d`}`, message: `${o.client_name} — ${o.sub_type || o.service_type} on ${o.event_date}`, orderId: o.id, orderCode: o.order_code, daysUntil: diff, priority: diff === 0 ? "critical" : diff <= 2 ? "high" : "medium" });
    if (o.editing_deadline) {
      const dd = Math.ceil((new Date(o.editing_deadline).getTime() - today.getTime()) / 86400000);
      if (dd >= 0 && dd <= 5 && o.status !== "completed" && o.status !== "fully_completed")
        notifications.push({ id: `deadline-${o.id}`, type: "deadline_due", title: `Editing deadline in ${dd === 0 ? "TODAY" : `${dd}d`}`, message: `${o.client_name} — ${o.sub_type} editing due ${o.editing_deadline}`, orderId: o.id, orderCode: o.order_code, daysUntil: dd, priority: dd === 0 ? "critical" : dd <= 2 ? "high" : "medium" });
    }
    const balance = Number(o.amount) - Number(o.deposit_paid || 0);
    if (balance > 0 && o.payment_status !== "fully_paid" && o.status === "completed")
      notifications.push({ id: `balance-${o.id}`, type: "balance_due", title: "Balance unpaid", message: `${o.client_name} — Rs. ${balance.toLocaleString()} outstanding (${o.order_code})`, orderId: o.id, orderCode: o.order_code, daysUntil: undefined, priority: "high" });
  }
  const prevM = today.getMonth() === 0 ? 12 : today.getMonth();
  const prevY = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
  const rep = get("SELECT id FROM monthly_reports WHERE year=? AND month=?", [prevY, prevM]);
  if (!rep && today.getDate() <= 3)
    notifications.push({ id: `report-${prevY}-${prevM}`, type: "monthly_report", title: "Monthly report ready", message: `Your ${prevM}/${prevY} report is available for download.`, daysUntil: 0, priority: "medium" });
  const ord: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  notifications.sort((a, b) => (ord[a.priority] || 3) - (ord[b.priority] || 3));
  res.json(notifications);
});

// ─── Reports ──────────────────────────────────────────────────────────────
function buildReport(year: number, month: number) {
  const monthName = format(new Date(year, month - 1, 1), "MMMM yyyy");
  const allO = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id")
    .filter((r: any) => { const d = new Date(r.event_date); return d.getMonth() + 1 === month && d.getFullYear() === year; })
    .map((r: any) => mapOrder(r, r.client_name || ""));
  const allB = all("SELECT * FROM budget_entries")
    .filter((e: any) => { const d = new Date(e.date); return d.getMonth() + 1 === month && d.getFullYear() === year; })
    .map(mapBudgetEntry);
  const inc = allB.filter(e => e.type === "income"); const exp = allB.filter(e => e.type === "expense");
  const ti = inc.reduce((s, e) => s + e.amount, 0); const te = exp.reduce((s, e) => s + e.amount, 0);
  const newClients = all("SELECT * FROM clients")
    .filter((c: any) => { const d = new Date(c.created_at); return d.getMonth() + 1 === month && d.getFullYear() === year; }).length;
  const ibc: Record<string, number> = {}; const ebc: Record<string, number> = {};
  for (const e of inc) ibc[e.category] = (ibc[e.category] || 0) + e.amount;
  for (const e of exp) ebc[e.category] = (ebc[e.category] || 0) + e.amount;
  return {
    year, month, monthName, generatedAt: new Date().toISOString(),
    summary: { totalIncome: ti, totalExpenses: te, netProfit: ti - te, totalOrders: allO.length, completedOrders: allO.filter(o => o.status === "completed" || o.status === "fully_completed").length, newClients },
    orders: allO, budgetEntries: allB,
    incomeByCategory: Object.entries(ibc).map(([category, amount]) => ({ category, amount })),
    expenseByCategory: Object.entries(ebc).map(([category, amount]) => ({ category, amount })),
  };
}

app.get("/api/reports/monthly/:year/:month", (req, res) => {
  res.json(buildReport(+req.params.year, +req.params.month));
});

app.post("/api/reports/monthly/:year/:month/generate", (req, res) => {
  const year = +req.params.year; const month = +req.params.month;
  const report = buildReport(year, month);
  const existing = get("SELECT id FROM monthly_reports WHERE year=? AND month=?", [year, month]);
  if (existing) {
    run("UPDATE monthly_reports SET total_income=?,total_expenses=?,net_profit=?,report_data=? WHERE year=? AND month=?",
      [report.summary.totalIncome, report.summary.totalExpenses, report.summary.netProfit, JSON.stringify(report), year, month]);
  } else {
    run("INSERT INTO monthly_reports (year,month,total_income,total_expenses,net_profit,total_orders,completed_orders,report_data) VALUES (?,?,?,?,?,?,?,?)",
      [year, month, report.summary.totalIncome, report.summary.totalExpenses, report.summary.netProfit, report.summary.totalOrders, report.summary.completedOrders, JSON.stringify(report)]);
  }
  res.json(report);
});

app.get("/api/reports/export/database", (_req, res) => {
  const clients = all("SELECT * FROM clients");
  const orders = all("SELECT o.*, c.name as client_name FROM orders o LEFT JOIN clients c ON o.client_id=c.id").map((r: any) => mapOrder(r, r.client_name || ""));
  const budgetEntries = all("SELECT * FROM budget_entries").map(mapBudgetEntry);
  res.json({ exportedAt: new Date().toISOString(), clients, orders, budgetEntries });
});

// ─── Packages ─────────────────────────────────────────────────────────────
function mapPkg(p: any) {
  return {
    id: p.id, serviceType: p.service_type, subType: p.sub_type ?? null,
    name: p.name, price: Number(p.price), description: p.description ?? null,
    isActive: !!p.is_active, createdAt: p.created_at,
  };
}

app.get("/api/packages", (_req, res) => {
  res.json(all("SELECT * FROM packages ORDER BY service_type, name").map(mapPkg));
});

app.post("/api/packages", (req, res) => {
  const { serviceType, subType, name, price, description, isActive } = req.body;
  if (!serviceType || !name) return res.status(400).json({ error: "serviceType and name required" });
  const r = run("INSERT INTO packages (service_type,sub_type,name,price,description,is_active) VALUES (?,?,?,?,?,?)",
    [serviceType, subType || null, name, Number(price) || 0, description || null, isActive !== false ? 1 : 0]);
  const pkg = get("SELECT * FROM packages WHERE id=?", [r.lastInsertRowid]);
  res.status(201).json(mapPkg(pkg));
});

app.put("/api/packages/:id", (req, res) => {
  const id = parseInt(req.params.id);
  const { serviceType, subType, name, price, description, isActive } = req.body;
  run("UPDATE packages SET service_type=?,sub_type=?,name=?,price=?,description=?,is_active=? WHERE id=?",
    [serviceType, subType || null, name, Number(price) || 0, description || null, isActive !== false ? 1 : 0, id]);
  const pkg = get("SELECT * FROM packages WHERE id=?", [id]);
  if (!pkg) return res.status(404).json({ error: "Not found" });
  res.json(mapPkg(pkg));
});

app.delete("/api/packages/:id", (req, res) => {
  run("DELETE FROM packages WHERE id=?", [parseInt(req.params.id)]);
  res.json({ success: true });
});

// ─── Equipment ────────────────────────────────────────────────────────────
function mapEquip(e: any) {
  return {
    id: e.id, name: e.name, brand: e.brand, model: e.model, category: e.category,
    serialNumber: e.serial_number, purchaseDate: e.purchase_date,
    purchasePrice: e.purchase_price != null ? Number(e.purchase_price) : null,
    status: e.status, condition: e.condition, nextMaintenance: e.next_maintenance,
    notes: e.notes, isOwned: !!e.is_owned, createdAt: e.created_at,
  };
}

app.get("/api/equipment", (req, res) => {
  let rows = all("SELECT * FROM equipment ORDER BY category");
  const { category, status, owned } = req.query;
  if (category) rows = rows.filter((r: any) => r.category === category);
  if (status) rows = rows.filter((r: any) => r.status === status);
  if (owned === "true") rows = rows.filter((r: any) => r.is_owned === 1);
  if (owned === "false") rows = rows.filter((r: any) => r.is_owned === 0);
  res.json(rows.map(mapEquip));
});

app.post("/api/equipment", (req, res) => {
  const b = req.body;
  const r = run(
    `INSERT INTO equipment (name,brand,model,category,serial_number,purchase_date,purchase_price,status,condition,next_maintenance,notes,is_owned)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [b.name, b.brand || null, b.model || null, b.category || "other",
     b.serialNumber || null, b.purchaseDate || null,
     b.purchasePrice != null ? Number(b.purchasePrice) : null,
     b.status || "available", b.condition || "excellent",
     b.nextMaintenance || null, b.notes || null, b.isOwned !== false ? 1 : 0]
  );
  res.status(201).json(mapEquip(get("SELECT * FROM equipment WHERE id=?", [r.lastInsertRowid])));
});

app.put("/api/equipment/:id", (req, res) => {
  const b = req.body;
  run(
    `UPDATE equipment SET name=?,brand=?,model=?,category=?,serial_number=?,purchase_date=?,purchase_price=?,status=?,condition=?,next_maintenance=?,notes=?,is_owned=? WHERE id=?`,
    [b.name, b.brand || null, b.model || null, b.category || "other",
     b.serialNumber || null, b.purchaseDate || null,
     b.purchasePrice != null ? Number(b.purchasePrice) : null,
     b.status || "available", b.condition || "excellent",
     b.nextMaintenance || null, b.notes || null, b.isOwned !== false ? 1 : 0,
     +req.params.id]
  );
  const item = get("SELECT * FROM equipment WHERE id=?", [+req.params.id]);
  if (!item) return res.status(404).json({ error: "Not found" });
  res.json(mapEquip(item));
});

app.delete("/api/equipment/:id", (req, res) => {
  run("DELETE FROM equipment WHERE id=?", [+req.params.id]);
  res.json({ success: true });
});

// ─── Admin export / import / clear ────────────────────────────────────────
app.get("/api/admin/export", (_req, res) => {
  const clients = all("SELECT * FROM clients");
  const orders = all("SELECT o.*, c.name as client_name, c.phone as client_phone, c.email as client_email FROM orders o LEFT JOIN clients c ON o.client_id=c.id");
  const budget = all("SELECT * FROM budget_entries");
  const equipment = all("SELECT * FROM equipment");
  const fundMovements = all("SELECT * FROM fund_movements ORDER BY id ASC");
  const settings = all("SELECT * FROM settings");
  const partners = all("SELECT * FROM partners");
  res.json({
    exportedAt: new Date().toISOString(),
    version: "2.0",
    data: {
      clients: clients.map(mapClient),
      orders: orders.map((o: any) => mapOrder(o, o.client_name || "")),
      budget: budget.map(mapBudgetEntry),
      equipment: equipment.map(mapEquip),
      fundMovements,
      settings,
      partners,
    },
  });
});

app.post("/api/admin/import", (req, res) => {
  try {
  const { data } = req.body;
  if (!data) return res.status(400).json({ error: "No data provided" });
  const results = { clients: 0, orders: 0, budget: 0, equipment: 0, fundMovements: 0, settings: 0, partners: 0, skipped: 0 };

  const clientIdMap = new Map<number, number>();
  const orderIdMap = new Map<number, number>();

  if (Array.isArray(data.clients)) {
    const existing = all("SELECT * FROM clients");
    const byPhone = new Map(existing.filter((c: any) => c.phone).map((c: any) => [c.phone.toLowerCase(), c]));
    const byEmail = new Map(existing.filter((c: any) => c.email).map((c: any) => [c.email.toLowerCase(), c]));
    for (const c of data.clients) {
      const phone = c.phone?.toLowerCase();
      const email = c.email?.toLowerCase();
      const found = (phone && byPhone.get(phone)) || (email && byEmail.get(email));
      if (found) {
        if (c.id) clientIdMap.set(c.id, (found as any).id);
        results.skipped++;
        continue;
      }
      if (!c.name || !c.phone) { results.skipped++; continue; }
      const r = run("INSERT INTO clients (name,email,phone,address,notes) VALUES (?,?,?,?,?)",
        [c.name, c.email || null, c.phone, c.address || null, c.notes || null]);
      const newId = r.lastInsertRowid as number;
      if (c.id) clientIdMap.set(c.id, newId);
      results.clients++;
    }
  }

  if (Array.isArray(data.orders)) {
    const existingOrders = all("SELECT id, order_code FROM orders");
    const existingCodes = new Map(existingOrders.map((o: any) => [o.order_code, o.id as number]));
    for (const o of data.orders) {
      if (existingCodes.has(o.orderCode)) {
        if (o.id) orderIdMap.set(o.id, existingCodes.get(o.orderCode)!);
        results.skipped++;
        continue;
      }
      let clientId: number | undefined = o.clientId ? clientIdMap.get(o.clientId) : undefined;
      if (!clientId) {
        const allClients = all("SELECT * FROM clients");
        const matched = allClients.find((c: any) =>
          (o.clientPhone && c.phone === o.clientPhone) ||
          (o.clientEmail && c.email === o.clientEmail)
        );
        clientId = matched?.id;
      }
      if (!clientId) { results.skipped++; continue; }
      try {
        const r = run(`INSERT INTO orders (order_code,client_id,service_type,sub_type,package_name,event_date,event_time,event_end_time,editing_deadline,event_location,duration,amount,deposit_paid,status,payment_status,payment_method,payment_mode,notes,deliverables,indoor_outdoor,camera_equipment,editing_style,number_of_subjects,shooting_mode,story_type,color_grading,audio_recording,music_included,aspect_ratio)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [o.orderCode, clientId, o.serviceType, o.subType || null, o.packageName || null,
           o.eventDate, o.eventTime || null, o.eventEndTime || null, o.editingDeadline || null,
           o.eventLocation || null, o.duration ?? null, Number(o.amount) || 0,
           o.depositPaid != null ? Number(o.depositPaid) : null,
           o.status || "confirmed", o.paymentStatus || "unpaid",
           o.paymentMethod || null, o.paymentMode || "cash",
           o.notes || null, o.deliverables || null, o.indoorOutdoor || null,
           o.cameraEquipment || null, o.editingStyle || null,
           o.numberOfSubjects || null, o.shootingMode || null, o.storyType || null,
           o.colorGrading || null, o.audioRecording ? 1 : 0, o.musicIncluded ? 1 : 0, o.aspectRatio || null]);
        if (o.id) orderIdMap.set(o.id, r.lastInsertRowid as number);
        results.orders++;
      } catch { results.skipped++; }
    }
  }

  if (Array.isArray(data.budget)) {
    const existingKeys = new Set(all("SELECT * FROM budget_entries").map((b: any) => `${b.description}__${b.date}__${Number(b.amount)}`));
    for (const b of data.budget) {
      const key = `${b.description}__${b.date}__${Number(b.amount)}`;
      if (existingKeys.has(key)) { results.skipped++; continue; }
      const oldOrderId = b.orderId ?? b.order_id ?? null;
      const newOrderId = oldOrderId != null ? (orderIdMap.get(oldOrderId) ?? null) : null;
      run("INSERT INTO budget_entries (type,category,description,amount,date,payment_mode,reference,order_id,pocket_name) VALUES (?,?,?,?,?,?,?,?,?)",
        [b.type, b.category, b.description, Number(b.amount) || 0, b.date,
         b.paymentMode || b.payment_mode || "cash", b.reference || null,
         newOrderId, b.pocketName || b.pocket_name || null]);
      results.budget++;
    }
  }

  if (Array.isArray(data.equipment)) {
    const existingEquip = all("SELECT * FROM equipment");
    const existingSerials = new Set(existingEquip.filter((e: any) => e.serial_number).map((e: any) => e.serial_number));
    const existingNames = new Set(existingEquip.map((e: any) => `${e.name}__${e.brand}__${e.model}`));
    for (const e of data.equipment) {
      if (e.serialNumber && existingSerials.has(e.serialNumber)) { results.skipped++; continue; }
      const nameKey = `${e.name}__${e.brand}__${e.model}`;
      if (!e.serialNumber && existingNames.has(nameKey)) { results.skipped++; continue; }
      run("INSERT INTO equipment (name,brand,model,category,serial_number,purchase_date,purchase_price,status,condition,next_maintenance,notes,is_owned) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        [e.name, e.brand || null, e.model || null, e.category || "other",
         e.serialNumber || null, e.purchaseDate || null,
         e.purchasePrice != null ? Number(e.purchasePrice) : null,
         e.status || "available", e.condition || "excellent",
         e.nextMaintenance || null, e.notes || null, e.isOwned !== false ? 1 : 0]);
      results.equipment++;
    }
  }

  if (Array.isArray(data.fundMovements)) {
    const existingRows = all("SELECT * FROM fund_movements");
    const existingKeys = new Set(
      existingRows.map((m: any) => `${m.movement_type}__${m.from_account ?? ""}__${m.to_account ?? ""}__${Number(m.amount)}__${m.date}__${m.description}`)
    );
    for (const m of data.fundMovements) {
      const key = `${m.movement_type ?? "transfer"}__${m.from_account ?? ""}__${m.to_account ?? ""}__${Number(m.amount)}__${m.date}__${m.description ?? ""}`;
      if (existingKeys.has(key)) { results.skipped++; continue; }
      run(
        "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,payment_ref_id,date,created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        [m.from_account ?? null, m.to_account ?? null, Number(m.amount) || 0, m.description ?? "",
         m.movement_type ?? "transfer", m.status ?? "confirmed", m.payment_ref_id ?? null,
         m.date ?? new Date().toISOString().slice(0, 10), m.created_at ?? new Date().toISOString()]
      );
      existingKeys.add(key);
      results.fundMovements++;
    }
  }

  if (Array.isArray(data.settings)) {
    for (const s of data.settings) {
      if (!s.key || s.value == null) continue;
      run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [s.key, String(s.value)]);
      results.settings++;
    }
  }

  if (Array.isArray(data.partners)) {
    const existing = all("SELECT name FROM partners").map((p: any) => p.name.toLowerCase());
    const existingSet = new Set(existing);
    for (const p of data.partners) {
      if (!p.name || existingSet.has(p.name.toLowerCase())) { results.skipped++; continue; }
      run("INSERT INTO partners (name,profit_share_percentage,is_active,role) VALUES (?,?,?,?)",
        [p.name, Number(p.profit_share_percentage || p.profitSharePercentage || 50), p.is_active !== 0 ? 1 : 0, p.role || null]);
      results.partners++;
    }
  }

  res.json({ success: true, imported: results });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Import failed" });
  }
});

app.delete("/api/admin/clear", (req, res) => {
  const { confirm } = req.body;
  if (confirm !== "CLEAR_VEXON_DATA") return res.status(400).json({ error: "Missing confirmation" });
  run("DELETE FROM fund_movements");
  run("DELETE FROM budget_entries");
  run("DELETE FROM orders");
  run("DELETE FROM clients");
  run("DELETE FROM equipment");
  run("DELETE FROM monthly_reports");
  res.json({ success: true });
});

// ─── Settings ─────────────────────────────────────────────────────────────
app.get("/api/settings", (_req, res) => {
  res.json(getSettings());
});

// Accept both POST (legacy) and PUT (current frontend convention)
function settingsHandler(req: any, res: any) {
  const updates = req.body as Record<string, string>;
  if (!updates || typeof updates !== "object") {
    return res.status(400).json({ error: "Body must be a JSON object of key-value pairs" });
  }
  for (const [key, value] of Object.entries(updates)) {
    if (typeof value !== "string") continue;
    run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, String(value)]);
  }
  // Keep both old-style and new-style split keys in sync
  const syncMap: Record<string, string> = {
    split_savings:   "savings_split_pct",
    split_equipment: "equipment_split_pct",
    split_expenses:  "expenses_split_pct",
    savings_split_pct:   "split_savings",
    equipment_split_pct: "split_equipment",
    expenses_split_pct:  "split_expenses",
  };
  for (const [srcKey, dstKey] of Object.entries(syncMap)) {
    if (typeof updates[srcKey] === "string") {
      run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [dstKey, updates[srcKey]]);
    }
  }
  res.json(getSettings());
}
app.post("/api/settings", settingsHandler);
app.put("/api/settings", settingsHandler);

// ─── Partners ─────────────────────────────────────────────────────────────
function mapPartner(p: any) {
  return {
    id: p.id,
    name: p.name,
    profitSharePercentage: Number(p.profit_share_percentage),
    isActive: p.is_active === 1,
    role: p.role ?? null,
  };
}

// GET /api/partners — list all partners
app.get("/api/partners", (_req, res) => {
  res.json(all("SELECT * FROM partners ORDER BY id").map(mapPartner));
});

// POST /api/partners — create a new partner
app.post("/api/partners", (req, res) => {
  const { name, profitSharePercentage, isActive, role } = req.body;
  if (!name || typeof name !== "string") {
    return res.status(400).json({ error: "name is required" });
  }
  const pct = Number(profitSharePercentage);
  if (isNaN(pct) || pct < 0 || pct > 100) {
    return res.status(400).json({ error: "profitSharePercentage must be 0–100" });
  }
  const r = run(
    "INSERT INTO partners (name, profit_share_percentage, is_active, role) VALUES (?, ?, ?, ?)",
    [String(name).trim(), pct, isActive === false ? 0 : 1, role ? String(role).trim() : null]
  );
  const row = get("SELECT * FROM partners WHERE id=?", [r.lastInsertRowid]);
  res.status(201).json(mapPartner(row));
});

// PUT /api/partners/:id — update a partner
app.put("/api/partners/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, profitSharePercentage, isActive, role } = req.body;
  const sets: string[] = [];
  const vals: any[] = [];
  if (name !== undefined)                   { sets.push("name=?");                    vals.push(String(name).trim()); }
  if (profitSharePercentage !== undefined)  { sets.push("profit_share_percentage=?"); vals.push(Number(profitSharePercentage)); }
  if (isActive !== undefined)               { sets.push("is_active=?");               vals.push(isActive ? 1 : 0); }
  if (role !== undefined)                   { sets.push("role=?");                    vals.push(role ? String(role).trim() : null); }
  if (sets.length === 0) return res.status(400).json({ error: "No fields to update" });
  vals.push(id);
  run(`UPDATE partners SET ${sets.join(", ")} WHERE id=?`, vals);
  const row = get("SELECT * FROM partners WHERE id=?", [id]);
  if (!row) return res.status(404).json({ error: "Partner not found" });
  res.json(mapPartner(row));
});

// DELETE /api/partners/:id — delete a partner
app.delete("/api/partners/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  run("DELETE FROM partners WHERE id=?", [id]);
  res.json({ success: true });
});

// ─── Fund System ─────────────────────────────────────────────────────────────
const FUND_POCKETS = ["savings", "equipment", "expenses", "profit"];

function getFundBalances(dateFrom?: string, dateTo?: string) {
  let confirmed = all("SELECT * FROM fund_movements WHERE status='confirmed'");
  if (dateFrom) confirmed = confirmed.filter((m: any) => m.date >= dateFrom);
  if (dateTo)   confirmed = confirmed.filter((m: any) => m.date <= dateTo);
  // Balance: only track the 4 fund pockets
  const bal: Record<string, number> = { savings: 0, equipment: 0, expenses: 0, profit: 0 };
  for (const m of confirmed) {
    const amt = Number(m.amount);
    if (m.to_account   && bal[m.to_account]   !== undefined) bal[m.to_account]   += amt;
    if (m.from_account && bal[m.from_account] !== undefined) bal[m.from_account] -= amt;
    // Any withdrawal from a partner sub-account (profit_*) reduces the profit pool
    if (m.from_account && m.from_account.startsWith("profit_") && m.from_account !== "profit") {
      bal.profit -= amt;
    }
  }
  const profitCredited = confirmed
    .filter((m: any) => m.to_account === "profit")
    .reduce((s: number, m: any) => s + Number(m.amount), 0);
  // monthlyReceived = total of all payment_in records in the date range
  let paymentIns = all("SELECT * FROM fund_movements WHERE movement_type='payment_in'");
  if (dateFrom) paymentIns = paymentIns.filter((m: any) => m.date >= dateFrom);
  if (dateTo)   paymentIns = paymentIns.filter((m: any) => m.date <= dateTo);
  const monthlyReceived = paymentIns.reduce((s: number, m: any) => s + Number(m.amount), 0);
  // Kept for backward compat with frontend — always 0 (dynamic partners don't use these keys)
  return { ...bal, profitCredited, dilshanWithdrawn: 0, tharushaWithdrawn: 0, monthlyReceived };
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
  const splits = getSplitPcts();
  const savingsAmt  = Math.round(total * (splits.savings   / 100) * 100) / 100;
  const equipAmt    = Math.round(total * (splits.equipment / 100) * 100) / 100;
  const expensesAmt = Math.round(total * (splits.expenses  / 100) * 100) / 100;
  const profitAmt   = Math.round((total - savingsAmt - equipAmt - expensesAmt) * 100) / 100;
  return {
    savingsAmt, equipAmt, expensesAmt, profitAmt,
    savingsPct: splits.savings / 100, equipPct: splits.equipment / 100,
    expensesPct: splits.expenses / 100, profitPct: splits.profit / 100,
  };
}

// GET /api/funds/settings — split percentages (used by Budget page)
app.get("/api/funds/settings", (_req, res) => {
  res.json(getSettings());
});

// GET /api/funds/balances  (optional ?month=X&year=Y or ?from=DATE&to=DATE)
app.get("/api/funds/balances", (req, res) => {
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
app.get("/api/funds/pending", (_req, res) => {
  const rows = all("SELECT * FROM fund_movements WHERE status='pending' ORDER BY date DESC, created_at DESC");
  res.json(rows.map(mapMovement));
});

// GET /api/funds/payments — payment_in movements with their splits
app.get("/api/funds/payments", (_req, res) => {
  const payments = all("SELECT * FROM fund_movements WHERE movement_type='payment_in' ORDER BY date DESC, created_at DESC");
  const result = payments.map((p: any) => {
    const splits = all("SELECT * FROM fund_movements WHERE payment_ref_id=?", [p.id]);
    return { ...mapMovement(p), splits: splits.map(mapMovement) };
  });
  res.json(result);
});

// POST /api/funds/log-payment — receive a payment and create pending splits
app.post("/api/funds/log-payment", (req, res) => {
  const { amount, via, description, date } = req.body;
  const amt = Math.round(Number(amount) * 100) / 100;
  if (!amt || amt <= 0) return res.status(400).json({ error: "Invalid amount" });
  const d     = date || new Date().toISOString().slice(0, 10);
  const toAcc = via === "bank" ? "bank" : "cash";
  const desc  = description || "Payment received";

  const pr = run(
    "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,date) VALUES (?,?,?,?,?,?,?)",
    [null, toAcc, amt, desc, "payment_in", "confirmed", d]
  );
  const paymentId = pr.lastInsertRowid;

  const { savingsAmt, equipAmt, expensesAmt, profitAmt } = getSplitAmounts(amt);
  const splits = [
    { to: "savings",   amt: savingsAmt,  label: "Savings" },
    { to: "equipment", amt: equipAmt,    label: "Equipment & Emergency" },
    { to: "expenses",  amt: expensesAmt, label: "Expenses" },
    { to: "profit",    amt: profitAmt,   label: "Partners' Profit" },
  ];
  for (const sp of splits) {
    if (sp.amt > 0) {
      run(
        "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,payment_ref_id,date) VALUES (?,?,?,?,?,?,?,?)",
        [toAcc, sp.to, sp.amt, `${sp.label} split — ${desc}`, "split_pending", "pending", paymentId, d]
      );
    }
  }
  res.status(201).json({ success: true, paymentId, splits: { savings: savingsAmt, equipment: equipAmt, expenses: expensesAmt, profit: profitAmt } });
});

// POST /api/funds/confirm-splits/:paymentId
app.post("/api/funds/confirm-splits/:paymentId", (req, res) => {
  run(
    "UPDATE fund_movements SET status='confirmed',movement_type='split_confirmed' WHERE payment_ref_id=? AND status='pending'",
    [+req.params.paymentId]
  );
  res.json({ success: true });
});

// POST /api/funds/confirm-split/:id
app.post("/api/funds/confirm-split/:id", (req, res) => {
  run(
    "UPDATE fund_movements SET status='confirmed',movement_type='split_confirmed' WHERE id=? AND status='pending'",
    [+req.params.id]
  );
  res.json({ success: true });
});

// POST /api/funds/movement — manual movement (transfer, withdrawal, expense)
app.post("/api/funds/movement", (req, res) => {
  const b = req.body;
  const r = run(
    "INSERT INTO fund_movements (from_account,to_account,amount,description,movement_type,status,date) VALUES (?,?,?,?,?,?,?)",
    [b.fromAccount || null, b.toAccount || null, Number(b.amount),
     b.description, b.movementType || "manual", "confirmed",
     b.date || new Date().toISOString().slice(0, 10)]
  );
  res.status(201).json(mapMovement(get("SELECT * FROM fund_movements WHERE id=?", [r.lastInsertRowid])));
});

// DELETE /api/funds/movement/:id
app.delete("/api/funds/movement/:id", (req, res) => {
  run("DELETE FROM fund_movements WHERE id=?", [+req.params.id]);
  res.json({ success: true });
});

// GET /api/funds/movements — all confirmed movements
app.get("/api/funds/movements", (req, res) => {
  let rows = all("SELECT * FROM fund_movements WHERE status='confirmed' ORDER BY date DESC, created_at DESC");
  if (req.query.account) {
    const acc = String(req.query.account);
    // Match exact account OR any sub-account of that pocket (e.g. profit_alice for profit)
    rows = rows.filter((m: any) =>
      m.from_account === acc || m.to_account === acc ||
      (m.from_account?.startsWith(`${acc}_`) && m.from_account !== acc)
    );
  }
  res.json(rows.map(mapMovement));
});

// GET /api/funds/report?from=YYYY-MM-DD&to=YYYY-MM-DD
app.get("/api/funds/report", (req, res) => {
  const { from, to } = req.query;
  let rows = all("SELECT * FROM fund_movements WHERE status='confirmed' ORDER BY date");
  if (from) rows = rows.filter((m: any) => m.date >= String(from));
  if (to)   rows = rows.filter((m: any) => m.date <= String(to));
  const payments  = rows.filter((m: any) => m.movement_type === "payment_in");
  const splits    = rows.filter((m: any) => m.movement_type === "split_confirmed");
  const transfers = rows.filter((m: any) => m.movement_type === "cash_bank");
  // Dynamic: any withdrawal from a profit sub-account is a partner withdrawal
  const withdrawals = rows.filter((m: any) =>
    m.from_account && m.from_account.startsWith("profit_") && m.from_account !== "profit"
  );
  res.json({
    period: { from, to },
    summary: {
      totalReceived:       payments.reduce((s: number, m: any) => s + Number(m.amount), 0),
      toSavings:           splits.filter((m: any) => m.to_account === "savings").reduce((s: number, m: any) => s + Number(m.amount), 0),
      toEquipment:         splits.filter((m: any) => m.to_account === "equipment").reduce((s: number, m: any) => s + Number(m.amount), 0),
      toProfit:            splits.filter((m: any) => m.to_account === "profit").reduce((s: number, m: any) => s + Number(m.amount), 0),
      totalPartnersWithdrawn: withdrawals.reduce((s: number, m: any) => s + Number(m.amount), 0),
    },
    payments:    payments.map(mapMovement),
    splits:      splits.map(mapMovement),
    transfers:   transfers.map(mapMovement),
    withdrawals: withdrawals.map(mapMovement),
  });
});

// Backward-compat stub for old /api/funds/summary calls
app.get("/api/funds/summary", (_req, res) => {
  const balances = getFundBalances();
  res.json({ balances, settings: getSettings() });
});

// Catch-all → serve React SPA (Express 5 wildcard syntax)
app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(webPath, "index.html"));
});

// ─── Start ────────────────────────────────────────────────────────────────
app.listen(PORT, "127.0.0.1", () => {
  console.log(`[server] ready on port ${PORT}`);
});

void FUND_POCKETS;
