import { Router } from "express";
import { db, ordersTable, clientsTable } from "@workspace/db";
import { eq, ilike, or } from "@workspace/db";

const router = Router();

router.get("/", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) { res.json({ orders: [], clients: [] }); return; }

  const lq = `%${q.toLowerCase()}%`;

  const [clients, filteredOrders] = await Promise.all([
    db.select().from(clientsTable).where(
      or(
        ilike(clientsTable.name, lq),
        ilike(clientsTable.email, lq),
        ilike(clientsTable.phone, lq)
      )
    ).limit(20),
    db
      .select({ order: ordersTable, clientName: clientsTable.name })
      .from(ordersTable)
      .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id))
      .where(
        or(
          ilike(ordersTable.orderCode, lq),
          ilike(ordersTable.subType, lq),
          ilike(ordersTable.eventLocation, lq),
          ilike(clientsTable.name, lq)
        )
      )
      .limit(30),
  ]);

  res.json({
    orders: filteredOrders.map((r) => ({
      ...r.order,
      clientName: r.clientName ?? "",
      amount: Number(r.order.amount),
      depositPaid: r.order.depositPaid ? Number(r.order.depositPaid) : 0,
      balanceDue: Number(r.order.amount) - (r.order.depositPaid ? Number(r.order.depositPaid) : 0),
      duration: r.order.duration ? Number(r.order.duration) : undefined,
      createdAt: r.order.createdAt.toISOString(),
    })),
    clients: clients.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
  });
});

export default router;
