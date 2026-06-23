import { Router } from "express";
import { db, budgetEntriesTable, ordersTable, partnersTable, settings as settingsTable } from "@workspace/db";
import { eq } from "@workspace/db";

async function getBudgetSplits() {
  const rows = db.select().from(settingsTable).all();
  const m: Record<string, string> = {};
  for (const r of rows) m[r.key] = r.value;
  const savings   = Math.max(0, Math.min(100, parseFloat(m.split_savings   ?? "25")));
  const equipment = Math.max(0, Math.min(100, parseFloat(m.split_equipment ?? "25")));
  const expenses  = Math.max(0, Math.min(100, parseFloat(m.split_expenses  ?? "25")));
  const profit    = Math.max(0, 100 - savings - equipment - expenses);
  return { savings, equipment, expenses, profit };
}

const router = Router();

function mapEntry(e: typeof budgetEntriesTable.$inferSelect, orderCode?: string) {
  return { ...e, amount: Number(e.amount), orderCode: orderCode ?? undefined, createdAt: e.createdAt.toISOString() };
}

function filterEntries(entries: typeof budgetEntriesTable.$inferSelect[], q: any) {
  let f = entries;
  if (q.month) f = f.filter((e) => new Date(e.date).getMonth() + 1 === Number(q.month));
  if (q.year) f = f.filter((e) => new Date(e.date).getFullYear() === Number(q.year));
  if (q.type) f = f.filter((e) => e.type === q.type);
  if (q.paymentMode) f = f.filter((e) => e.paymentMode === q.paymentMode);
  if (q.pocketName) f = f.filter((e) => e.pocketName === q.pocketName);
  if (q.search) {
    const s = String(q.search).toLowerCase();
    f = f.filter((e) => e.description.toLowerCase().includes(s) || e.category.toLowerCase().includes(s) || (e.reference && e.reference.toLowerCase().includes(s)));
  }
  return f;
}

router.get("/summary", async (req, res) => {
  const entries = await db.select().from(budgetEntriesTable);
  const filtered = filterEntries(entries, req.query);
  const income = filtered.filter((e) => e.type === "income");
  const expense = filtered.filter((e) => e.type === "expense");
  const totalIncome = income.reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = expense.reduce((s, e) => s + Number(e.amount), 0);
  const ibc: Record<string, number> = {};
  const ebc: Record<string, number> = {};
  for (const e of income) ibc[e.category] = (ibc[e.category] || 0) + Number(e.amount);
  for (const e of expense) ebc[e.category] = (ebc[e.category] || 0) + Number(e.amount);
  res.json({
    totalIncome,
    totalExpenses,
    netProfit: totalIncome - totalExpenses,
    cashIncome: income.filter((e) => e.paymentMode === "cash").reduce((s, e) => s + Number(e.amount), 0),
    bankTransferIncome: income.filter((e) => e.paymentMode === "bank_transfer").reduce((s, e) => s + Number(e.amount), 0),
    cashExpenses: expense.filter((e) => e.paymentMode === "cash").reduce((s, e) => s + Number(e.amount), 0),
    bankTransferExpenses: expense.filter((e) => e.paymentMode === "bank_transfer").reduce((s, e) => s + Number(e.amount), 0),
    incomeByCategory: Object.entries(ibc).map(([category, amount]) => ({ category, amount })),
    expenseByCategory: Object.entries(ebc).map(([category, amount]) => ({ category, amount })),
  });
});

// GET /api/budget/accounts — 4-pocket breakdown from budget_entries + dynamic split rates
router.get("/accounts", async (req, res) => {
  const { month, year } = req.query;
  const allEntries = await db.select().from(budgetEntriesTable);
  let filtered = allEntries;
  if (month) filtered = filtered.filter((e) => new Date(e.date).getMonth() + 1 === Number(month));
  if (year)  filtered = filtered.filter((e) => new Date(e.date).getFullYear() === Number(year));

  const splits = await getBudgetSplits();
  const totalIncome   = filtered.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = filtered.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);

  const allocSavings   = totalIncome * (splits.savings   / 100);
  const allocEquipment = totalIncome * (splits.equipment / 100);
  const allocExpenses  = totalIncome * (splits.expenses  / 100);
  const allocProfit    = totalIncome * (splits.profit    / 100);

  const expenseByCategory: Record<string, number> = {};
  for (const e of filtered.filter((e) => e.type === "expense")) {
    expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + Number(e.amount);
  }

  // Active partners splitting the profit pool
  const activePartners = await db.select().from(partnersTable).where(eq(partnersTable.isActive, 1));
  const partners = activePartners.map((p) => {
    const pct = Number(p.profitSharePercentage);
    const share = allocProfit * (pct / 100);
    return { id: p.id, name: p.name, profitSharePercentage: pct, share };
  });

  res.json({
    totalIncome,
    totalExpenses,
    splits,
    pockets: {
      savings:   { allocated: allocSavings,  balance: allocSavings },
      equipment: { allocated: allocEquipment, balance: allocEquipment },
      expenses:  { allocated: allocExpenses,  balance: allocExpenses - totalExpenses, totalExpenses },
      profit:    { allocated: allocProfit,    balance: allocProfit },
    },
    partners,
    expenseByCategory: Object.entries(expenseByCategory).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
  });
});

// GET /api/budget/pockets — partner pockets (profit pool split by partner %)
router.get("/pockets", async (req, res) => {
  const { month, year } = req.query;
  const allEntries = await db.select().from(budgetEntriesTable);
  let filtered = allEntries;
  if (month) filtered = filtered.filter((e) => new Date(e.date).getMonth() + 1 === Number(month));
  if (year) filtered = filtered.filter((e) => new Date(e.date).getFullYear() === Number(year));

  const splits = await getBudgetSplits();
  const totalIncome   = filtered.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = filtered.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);

  const profitPool = totalIncome * (splits.profit / 100);

  const activePartners = await db.select().from(partnersTable).where(eq(partnersTable.isActive, 1));

  const pockets = activePartners.map((partner) => {
    const pct = Number(partner.profitSharePercentage);
    const profitShare = profitPool * (pct / 100);
    const pocketEntries = filtered.filter((e) => e.pocketName === partner.name);
    const received = pocketEntries.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
    return {
      id: partner.id,
      name: partner.name,
      profitSharePercentage: pct,
      totalReceived: received,
      profitShare,
      pendingReceivable: Math.max(0, profitShare - received),
      entries: pocketEntries.map((e) => mapEntry(e)),
    };
  });
  res.json(pockets);
  void totalExpenses;
});

router.get("/", async (req, res) => {
  const entries = await db.select().from(budgetEntriesTable).orderBy(budgetEntriesTable.date);
  const filtered = filterEntries(entries, req.query);
  const mapped = await Promise.all(filtered.map(async (e) => {
    let orderCode: string | undefined;
    if (e.orderId) {
      const [o] = await db.select({ orderCode: ordersTable.orderCode }).from(ordersTable).where(eq(ordersTable.id, e.orderId));
      orderCode = o?.orderCode;
    }
    return mapEntry(e, orderCode);
  }));
  res.json(mapped);
});

router.post("/", async (req, res) => {
  const b = req.body;

  // Validate expenses pocket balance when adding an expense
  if (b.type === "expense") {
    const allEntries = db.select().from(budgetEntriesTable).all();
    const splits = await getBudgetSplits();
    const totalIncome   = allEntries.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
    const totalExpenses = allEntries.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);
    const allocExpenses = totalIncome * (splits.expenses / 100);
    const available = allocExpenses - totalExpenses;
    const requested = Number(b.amount) || 0;
    if (requested > available + 0.01) {
      res.status(400).json({
        error: `Insufficient Expenses pocket balance — available: Rs. ${Math.round(available).toLocaleString()}, requested: Rs. ${Math.round(requested).toLocaleString()}`,
      });
      return;
    }
  }

  const [entry] = await db.insert(budgetEntriesTable).values({
    type: b.type, category: b.category, description: b.description,
    amount: Number(b.amount) || 0, date: b.date, paymentMode: b.paymentMode,
    reference: b.reference, orderId: b.orderId, pocketName: b.pocketName || null,
  }).returning();
  res.status(201).json(mapEntry(entry));
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const b = req.body;
  const [entry] = await db.update(budgetEntriesTable).set({
    type: b.type, category: b.category, description: b.description,
    amount: Number(b.amount) || 0, date: b.date, paymentMode: b.paymentMode,
    reference: b.reference, orderId: b.orderId, pocketName: b.pocketName || null,
  }).where(eq(budgetEntriesTable.id, id)).returning();
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }
  res.json(mapEntry(entry));
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(budgetEntriesTable).where(eq(budgetEntriesTable.id, id));
  res.json({ success: true });
});

export default router;
