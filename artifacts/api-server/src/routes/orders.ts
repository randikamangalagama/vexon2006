import { Router } from "express";
import { db, ordersTable, clientsTable, budgetEntriesTable } from "@workspace/db";
import { eq, or } from "@workspace/db";
import { logOrderPayment } from "./fundsHelper";

const router = Router();

function generateOrderCode(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `VX-${ts}-${rand}`;
}

function mapOrder(order: typeof ordersTable.$inferSelect, clientName: string) {
  const amount = Number(order.amount);
  const depositPaid = order.depositPaid ? Number(order.depositPaid) : 0;
  return {
    ...order,
    clientName,
    amount,
    depositPaid,
    balanceDue: amount - depositPaid,
    duration: order.duration ? Number(order.duration) : undefined,
    createdAt: order.createdAt.toISOString(),
  };
}

function orderValues(body: any, orderCode?: string) {
  return {
    ...(orderCode ? { orderCode } : {}),
    clientId: body.clientId,
    serviceType: body.serviceType,
    subType: body.subType,
    eventDate: body.eventDate,
    eventTime: body.eventTime,
    eventEndTime: body.eventEndTime,
    editingDeadline: body.editingDeadline,
    eventLocation: body.eventLocation,
    duration: body.duration != null ? Number(body.duration) : undefined,
    amount: body.amount != null ? Number(body.amount) : 0,
    depositPaid: body.depositPaid != null ? Number(body.depositPaid) : undefined,
    status: body.status,
    paymentStatus: body.paymentStatus ?? "unpaid",
    paymentMethod: body.paymentMethod,
    paymentMode: body.paymentMode ?? "cash",
    notes: body.notes,
    deliverables: body.deliverables,
    packageName: body.packageName,
    indoorOutdoor: body.indoorOutdoor,
    cameraEquipment: body.cameraEquipment,
    editingStyle: body.editingStyle,
    numberOfSubjects: body.numberOfSubjects,
    shootingMode: body.shootingMode,
    colorGrading: body.colorGrading,
    audioRecording: body.audioRecording,
    musicIncluded: body.musicIncluded,
    aspectRatio: body.aspectRatio,
    storyType: body.storyType,
  };
}

router.get("/calendar", async (req, res) => {
  const month = parseInt(String(req.query.month));
  const year = parseInt(String(req.query.year));

  const rows = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id));

  const filtered = rows.filter((r) => {
    const d = new Date(r.order.eventDate);
    return d.getMonth() + 1 === month && d.getFullYear() === year;
  });

  const grouped: Record<string, typeof filtered> = {};
  for (const row of filtered) {
    const key = row.order.eventDate.slice(0, 10);
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(row);
  }

  res.json(Object.entries(grouped).map(([date, rows]) => ({
    date,
    orders: rows.map((r) => mapOrder(r.order, r.clientName ?? "")),
    count: rows.length,
  })));
});

router.post("/create-with-client", async (req, res) => {
  const { client: clientBody, order: orderBody } = req.body;
  const [client] = await db.insert(clientsTable).values(clientBody).returning();
  const [order] = await db.insert(ordersTable).values({
    ...orderValues({ ...orderBody, clientId: client.id }),
    orderCode: generateOrderCode(),
  }).returning();
  const deposit = orderBody.depositPaid != null ? Number(orderBody.depositPaid) : 0;
  if (deposit > 0 && order.orderCode) {
    const svc = order.serviceType;
    const depositDesc = `Deposit — ${order.subType || svc} for ${client.name} (${order.orderCode})`;
    const depositDate = new Date().toISOString().slice(0, 10);
    await db.insert(budgetEntriesTable).values({
      type: "income",
      category: svc === "photography" ? "Photography Services" : "Videography Services",
      description: depositDesc,
      amount: deposit,
      date: depositDate,
      paymentMode: order.paymentMode ?? "cash",
      reference: order.orderCode,
      orderId: order.id,
    });
    logOrderPayment(deposit, order.paymentMode ?? "cash", depositDesc, depositDate);
  }
  res.status(201).json({
    order: mapOrder(order, client.name),
    client: { ...client, createdAt: client.createdAt.toISOString() },
  });
});

router.get("/", async (req, res) => {
  const { status, type, clientId, month, year, search } = req.query;
  const rows = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id))
    .orderBy(ordersTable.eventDate);

  let filtered = rows;
  if (status) filtered = filtered.filter((r) => r.order.status === status);
  if (type) filtered = filtered.filter((r) => r.order.serviceType === type);
  if (clientId) filtered = filtered.filter((r) => r.order.clientId === Number(clientId));
  if (month) filtered = filtered.filter((r) => new Date(r.order.eventDate).getMonth() + 1 === Number(month));
  if (year) filtered = filtered.filter((r) => new Date(r.order.eventDate).getFullYear() === Number(year));
  if (search) {
    const s = String(search).toLowerCase();
    filtered = filtered.filter((r) =>
      r.order.orderCode?.toLowerCase().includes(s) ||
      r.clientName?.toLowerCase().includes(s) ||
      r.order.subType?.toLowerCase().includes(s) ||
      r.order.eventLocation?.toLowerCase().includes(s)
    );
  }
  res.json(filtered.map((r) => mapOrder(r.order, r.clientName ?? "")));
});

router.post("/", async (req, res) => {
  const body = req.body;
  const [order] = await db.insert(ordersTable).values({
    ...orderValues(body),
    orderCode: generateOrderCode(),
  }).returning();
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, order.clientId));
  const deposit = body.depositPaid != null ? Number(body.depositPaid) : 0;
  if (deposit > 0 && order.orderCode) {
    const svc = order.serviceType;
    const depositDesc = `Deposit — ${order.subType || svc} for ${client?.name ?? ""} (${order.orderCode})`;
    const depositDate = new Date().toISOString().slice(0, 10);
    await db.insert(budgetEntriesTable).values({
      type: "income",
      category: svc === "photography" ? "Photography Services" : "Videography Services",
      description: depositDesc,
      amount: deposit,
      date: depositDate,
      paymentMode: order.paymentMode ?? "cash",
      reference: order.orderCode,
      orderId: order.id,
    });
    logOrderPayment(deposit, order.paymentMode ?? "cash", depositDesc, depositDate);
  }
  res.status(201).json(mapOrder(order, client?.name ?? ""));
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const rows = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id))
    .where(eq(ordersTable.id, id));
  if (!rows.length) { res.status(404).json({ error: "Not found" }); return; }
  res.json(mapOrder(rows[0].order, rows[0].clientName ?? ""));
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const vals: any = orderValues(req.body);
  delete vals.orderCode;
  const [order] = await db.update(ordersTable).set(vals).where(eq(ordersTable.id, id)).returning();
  if (!order) { res.status(404).json({ error: "Not found" }); return; }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, order.clientId));
  res.json(mapOrder(order, client?.name ?? ""));
});

router.patch("/:id/status", async (req, res) => {
  const id = parseInt(req.params.id);
  const { status } = req.body;
  const [order] = await db.update(ordersTable).set({ status }).where(eq(ordersTable.id, id)).returning();
  if (!order) { res.status(404).json({ error: "Not found" }); return; }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, order.clientId));
  res.json(mapOrder(order, client?.name ?? ""));
});

// Mark balance as fully paid — auto-creates a budget income entry
router.patch("/:id/mark-paid", async (req, res) => {
  const id = parseInt(req.params.id);
  const { paymentMode = "cash", reference, pocketName } = req.body;

  const rows = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id))
    .where(eq(ordersTable.id, id));
  if (!rows.length) { res.status(404).json({ error: "Not found" }); return; }

  const { order, clientName } = rows[0];
  const amount = Number(order.amount);
  const deposit = Number(order.depositPaid) || 0;
  const balance = amount - deposit;

  const [updated] = await db
    .update(ordersTable)
    .set({ paymentStatus: "fully_paid", paymentMode, paymentMethod: reference || order.paymentMethod || null })
    .where(eq(ordersTable.id, id))
    .returning();

  if (balance > 0) {
    const balanceDesc = `Balance payment — ${updated.subType || updated.serviceType} for ${clientName} (${updated.orderCode})`;
    const balanceDate = new Date().toISOString().slice(0, 10);
    await db.insert(budgetEntriesTable).values({
      type: "income",
      category: updated.serviceType === "photography" ? "Photography Services" : "Videography Services",
      description: balanceDesc,
      amount: balance,
      date: balanceDate,
      paymentMode,
      reference: reference || updated.orderCode,
      orderId: id,
      pocketName: pocketName || null,
    });
    logOrderPayment(balance, paymentMode, balanceDesc, balanceDate);
  }

  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, updated.clientId));
  res.json(mapOrder(updated, client?.name ?? ""));
});

// Mark as fully completed — also sets payment to fully_paid
router.patch("/:id/fully-complete", async (req, res) => {
  const id = parseInt(req.params.id);
  const [order] = await db
    .update(ordersTable)
    .set({ status: "fully_completed", paymentStatus: "fully_paid" })
    .where(eq(ordersTable.id, id))
    .returning();
  if (!order) { res.status(404).json({ error: "Not found" }); return; }
  const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, order.clientId));
  res.json(mapOrder(order, client?.name ?? ""));
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(ordersTable).where(eq(ordersTable.id, id));
  res.json({ success: true });
});

export default router;
