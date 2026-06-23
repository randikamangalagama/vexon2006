import { Router } from "express";
import { db, ordersTable, clientsTable, budgetEntriesTable } from "@workspace/db";
import { eq, desc } from "@workspace/db";

const router = Router();
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

router.get("/summary", async (_req, res) => {
  const [orders, clients] = await Promise.all([
    db.select().from(ordersTable),
    db.select().from(clientsTable),
  ]);
  const now = new Date();
  const thisMonth = now.getMonth() + 1;
  const thisYear = now.getFullYear();
  const thisMonthOrders = orders.filter((o) => {
    const d = new Date(o.eventDate);
    return d.getMonth() + 1 === thisMonth && d.getFullYear() === thisYear;
  });
  const thisMonthRevenue = thisMonthOrders
    .filter((o) => o.status === "completed" || o.status === "fully_completed")
    .reduce((sum, o) => sum + Number(o.amount), 0);
  const totalRevenue = orders
    .filter((o) => o.status === "completed" || o.status === "fully_completed")
    .reduce((sum, o) => sum + Number(o.amount), 0);
  res.json({
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.status === "pending").length,
    confirmedOrders: orders.filter((o) => o.status === "confirmed").length,
    completedOrders: orders.filter((o) => o.status === "completed" || o.status === "fully_completed").length,
    totalRevenue,
    totalClients: clients.length,
    photographyOrders: orders.filter((o) => o.serviceType === "photography").length,
    videographyOrders: orders.filter((o) => o.serviceType === "videography").length,
    thisMonthRevenue,
    thisMonthOrders: thisMonthOrders.length,
  });
});

router.get("/recent-orders", async (_req, res) => {
  const rows = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id))
    .orderBy(desc(ordersTable.createdAt))
    .limit(10);
  res.json(rows.map((r) => ({
    ...r.order,
    clientName: r.clientName ?? "",
    amount: Number(r.order.amount),
    depositPaid: r.order.depositPaid ? Number(r.order.depositPaid) : 0,
    balanceDue: Number(r.order.amount) - (r.order.depositPaid ? Number(r.order.depositPaid) : 0),
    duration: r.order.duration ? Number(r.order.duration) : undefined,
    createdAt: r.order.createdAt.toISOString(),
  })));
});

router.get("/monthly-revenue", async (_req, res) => {
  const year = new Date().getFullYear();
  const orders = await db.select().from(ordersTable);
  res.json(MONTHS.map((month, i) => {
    const mo = orders.filter((o) => {
      const d = new Date(o.eventDate);
      return d.getFullYear() === year && d.getMonth() === i;
    });
    return {
      month,
      monthNumber: i + 1,
      revenue: mo.filter((o) => o.status === "completed" || o.status === "fully_completed").reduce((s, o) => s + Number(o.amount), 0),
      orders: mo.length,
    };
  }));
});

router.get("/monthly-financials", async (_req, res) => {
  const year = new Date().getFullYear();
  const budget = await db.select().from(budgetEntriesTable);
  res.json(MONTHS.map((month, i) => {
    const monthNum = i + 1;
    const entries = budget.filter((e) => {
      const d = new Date(e.date);
      return d.getFullYear() === year && d.getMonth() === i;
    });
    const income = entries.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
    const expenses = entries.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);
    return { month, monthNumber: monthNum, year, income, expenses, profit: income - expenses };
  }));
});

export default router;
