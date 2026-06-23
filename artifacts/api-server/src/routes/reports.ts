import { Router } from "express";
import { db, ordersTable, clientsTable, budgetEntriesTable, monthlyReportsTable, partnersTable, settings as settingsTable } from "@workspace/db";
import { eq } from "@workspace/db";
import { format } from "date-fns";

const router = Router();

async function getStudioBudgetContext(year: number, month: number) {
  const settingsRows = db.select().from(settingsTable).all();
  const sm: Record<string, string> = {};
  for (const r of settingsRows) sm[r.key] = r.value;

  const savings   = Math.max(0, Math.min(100, parseFloat(sm.split_savings   ?? "25")));
  const equipment = Math.max(0, Math.min(100, parseFloat(sm.split_equipment ?? "25")));
  const expenses  = Math.max(0, Math.min(100, parseFloat(sm.split_expenses  ?? "25")));
  const profit    = Math.max(0, 100 - savings - equipment - expenses);

  const allEntries = await db.select().from(budgetEntriesTable);
  const filtered = allEntries.filter((e) => {
    const d = new Date(e.date);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  });
  const totalIncome   = filtered.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
  const totalExpenses = filtered.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);

  const allocSavings   = totalIncome * (savings   / 100);
  const allocEquipment = totalIncome * (equipment / 100);
  const allocExpenses  = totalIncome * (expenses  / 100);
  const allocProfit    = totalIncome * (profit    / 100);

  const activePartners = await db.select().from(partnersTable).where(eq(partnersTable.isActive, 1));
  const partnerShares = activePartners.map((p) => ({
    id: p.id, name: p.name,
    profitSharePercentage: Number(p.profitSharePercentage),
    share: allocProfit * (Number(p.profitSharePercentage) / 100),
  }));

  return {
    studioSettings: {
      name:    sm.studio_name    ?? "Vexon Studios",
      phone:   sm.studio_phone   ?? "",
      email:   sm.studio_email   ?? "",
      address: sm.studio_address ?? "",
      logo:    sm.studio_logo    ?? "",
    },
    splits: { savings, equipment, expenses, profit },
    pockets: {
      savings:   { allocated: allocSavings,   balance: allocSavings },
      equipment: { allocated: allocEquipment, balance: allocEquipment },
      expenses:  { allocated: allocExpenses,  balance: allocExpenses - totalExpenses, totalExpenses },
      profit:    { allocated: allocProfit,    balance: allocProfit },
    },
    partnerShares,
  };
}

async function buildReport(year: number, month: number) {
  const monthName = format(new Date(year, month - 1, 1), "MMMM yyyy");

  const orders = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id));

  const monthOrders = orders.filter((r) => {
    const d = new Date(r.order.eventDate);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  }).map((r) => ({
    ...r.order,
    clientName: r.clientName ?? "",
    amount: Number(r.order.amount),
    depositPaid: r.order.depositPaid ? Number(r.order.depositPaid) : 0,
    balanceDue: Number(r.order.amount) - (r.order.depositPaid ? Number(r.order.depositPaid) : 0),
    duration: r.order.duration ? Number(r.order.duration) : undefined,
    createdAt: r.order.createdAt.toISOString(),
  }));

  const budgetEntries = await db.select().from(budgetEntriesTable);
  const monthBudget = budgetEntries.filter((e) => {
    const d = new Date(e.date);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  }).map((e) => ({ ...e, amount: Number(e.amount), createdAt: e.createdAt.toISOString() }));

  const incomeEntries = monthBudget.filter((e) => e.type === "income");
  const expenseEntries = monthBudget.filter((e) => e.type === "expense");
  const totalIncome = incomeEntries.reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expenseEntries.reduce((s, e) => s + e.amount, 0);
  const completedOrders = monthOrders.filter((o) => o.status === "completed" || o.status === "fully_completed").length;

  const newClients = await db.select().from(clientsTable);
  const newClientsCount = newClients.filter((c) => {
    const d = new Date(c.createdAt);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  }).length;

  const incomeByCategory: Record<string, number> = {};
  const expenseByCategory: Record<string, number> = {};
  for (const e of incomeEntries) incomeByCategory[e.category] = (incomeByCategory[e.category] || 0) + e.amount;
  for (const e of expenseEntries) expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + e.amount;

  const budgetContext = await getStudioBudgetContext(year, month);

  return {
    year, month, monthName,
    generatedAt: new Date().toISOString(),
    studioSettings: budgetContext.studioSettings,
    summary: {
      totalIncome,
      totalExpenses,
      netProfit: totalIncome - totalExpenses,
      totalOrders: monthOrders.length,
      completedOrders,
      newClients: newClientsCount,
    },
    pocketBreakdown: {
      splits: budgetContext.splits,
      pockets: budgetContext.pockets,
      partnerShares: budgetContext.partnerShares,
    },
    orders: monthOrders,
    budgetEntries: monthBudget,
    expenseByCategory: Object.entries(expenseByCategory).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
    incomeByCategory: Object.entries(incomeByCategory).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount),
  };
}

router.get("/monthly/:year/:month", async (req, res) => {
  const year = parseInt(req.params.year);
  const month = parseInt(req.params.month);
  const report = await buildReport(year, month);
  res.json(report);
});

router.post("/monthly/:year/:month/generate", async (req, res) => {
  const year = parseInt(req.params.year);
  const month = parseInt(req.params.month);
  const report = await buildReport(year, month);

  await db.insert(monthlyReportsTable).values({
    year, month,
    totalIncome: report.summary.totalIncome,
    totalExpenses: report.summary.totalExpenses,
    netProfit: report.summary.netProfit,
    totalOrders: report.summary.totalOrders,
    completedOrders: report.summary.completedOrders,
    reportData: report as any,
  }).onConflictDoUpdate({
    target: [monthlyReportsTable.year, monthlyReportsTable.month],
    set: {
      generatedAt: new Date(),
      totalIncome: report.summary.totalIncome,
      totalExpenses: report.summary.totalExpenses,
      netProfit: report.summary.netProfit,
      totalOrders: report.summary.totalOrders,
      completedOrders: report.summary.completedOrders,
      reportData: report as any,
    },
  });

  res.json(report);
});

router.get("/export/database", async (req, res) => {
  const [clients, ordersRaw, budgetRaw] = await Promise.all([
    db.select().from(clientsTable),
    db.select({ order: ordersTable, clientName: clientsTable.name })
      .from(ordersTable)
      .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id)),
    db.select().from(budgetEntriesTable),
  ]);

  res.json({
    exportedAt: new Date().toISOString(),
    clients: clients.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
    orders: ordersRaw.map((r) => ({
      ...r.order,
      clientName: r.clientName ?? "",
      amount: Number(r.order.amount),
      depositPaid: r.order.depositPaid ? Number(r.order.depositPaid) : 0,
      createdAt: r.order.createdAt.toISOString(),
    })),
    budgetEntries: budgetRaw.map((e) => ({ ...e, amount: Number(e.amount), createdAt: e.createdAt.toISOString() })),
  });
});

export default router;
