import { Router } from "express";
import Database from "better-sqlite3";
import path from "node:path";
import { db, clientsTable, ordersTable, budgetEntriesTable, equipmentTable, monthlyReportsTable } from "@workspace/db";

// Raw SQLite handle for fund_movements + settings (not in Drizzle schema)
function getDbPath(): string {
  if (process.env.SQLITE_DB_PATH) return process.env.SQLITE_DB_PATH;
  return path.join(process.cwd(), "vexon.db");
}
const rdb = new Database(getDbPath());
rdb.pragma("journal_mode = WAL");

const router = Router();

router.get("/export", async (req, res) => {
  const clients = await db.select().from(clientsTable);
  const orders = await db.select().from(ordersTable);
  const budget = await db.select().from(budgetEntriesTable);
  const equipment = await db.select().from(equipmentTable);
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const fundMovements = rdb.prepare("SELECT * FROM fund_movements ORDER BY id ASC").all();
  const settings = rdb.prepare("SELECT * FROM settings").all();

  res.json({
    exportedAt: new Date().toISOString(),
    version: "2.1",
    data: {
      clients: clients.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() })),
      orders: orders.map((o) => ({
        ...o,
        amount: Number(o.amount),
        depositPaid: o.depositPaid != null ? Number(o.depositPaid) : null,
        duration: o.duration != null ? Number(o.duration) : null,
        createdAt: o.createdAt.toISOString(),
        clientPhone: clientMap.get(o.clientId)?.phone ?? null,
        clientEmail: clientMap.get(o.clientId)?.email ?? null,
      })),
      budget: budget.map((b) => ({ ...b, amount: Number(b.amount), createdAt: b.createdAt.toISOString() })),
      equipment: equipment.map((e) => ({
        ...e,
        purchasePrice: e.purchasePrice != null ? Number(e.purchasePrice) : null,
        createdAt: e.createdAt.toISOString(),
      })),
      fundMovements,
      settings,
    },
  });
});

router.post("/import", async (req, res) => {
  try {
  const { data } = req.body;
  if (!data) { res.status(400).json({ error: "No data provided" }); return; }

  const results = { clients: 0, orders: 0, budget: 0, equipment: 0, fundMovements: 0, settings: 0, skipped: 0 };
  const clientIdMap = new Map<number, number>(); // oldId → newId

  if (Array.isArray(data.clients)) {
    const existing = await db.select().from(clientsTable);
    const byPhone = new Map(existing.filter((c) => c.phone).map((c) => [c.phone.toLowerCase(), c]));
    const byEmail = new Map(existing.filter((c) => c.email).map((c) => [c.email!.toLowerCase(), c]));
    for (const c of data.clients) {
      const phone = c.phone?.toLowerCase();
      const email = c.email?.toLowerCase();
      const found = (phone && byPhone.get(phone)) || (email && byEmail.get(email));
      if (found) {
        if (c.id) clientIdMap.set(c.id, found.id);
        results.skipped++;
        continue;
      }
      if (!c.name || !c.phone) { results.skipped++; continue; }
      const [inserted] = await db.insert(clientsTable).values({
        name: c.name, email: c.email || "", phone: c.phone, address: c.address || null, notes: c.notes || null,
      }).returning({ id: clientsTable.id });
      if (c.id) clientIdMap.set(c.id, inserted.id);
      results.clients++;
    }
  }

  if (Array.isArray(data.orders)) {
    const existing = await db.select({ code: ordersTable.orderCode }).from(ordersTable);
    const existingCodes = new Set(existing.map((o) => o.code));
    for (const o of data.orders) {
      if (existingCodes.has(o.orderCode)) { results.skipped++; continue; }
      let clientId: number | undefined = o.clientId ? clientIdMap.get(o.clientId) : undefined;
      if (!clientId) {
        const allClients = await db.select().from(clientsTable);
        const matched = allClients.find((c) =>
          (o.clientPhone && c.phone === o.clientPhone) ||
          (o.clientEmail && c.email === o.clientEmail)
        );
        clientId = matched?.id;
      }
      if (!clientId) { results.skipped++; continue; }
      try {
        await db.insert(ordersTable).values({
          orderCode: o.orderCode, clientId,
          serviceType: o.serviceType, subType: o.subType,
          eventDate: o.eventDate, eventTime: o.eventTime || null,
          eventEndTime: o.eventEndTime || null, editingDeadline: o.editingDeadline || null,
          eventLocation: o.eventLocation || null,
          duration: o.duration != null ? Number(o.duration) : null,
          amount: Number(o.amount) || 0,
          depositPaid: o.depositPaid != null ? Number(o.depositPaid) : null,
          status: o.status || "confirmed", paymentStatus: o.paymentStatus || "unpaid",
          paymentMode: o.paymentMode || "cash", paymentMethod: o.paymentMethod || null,
          notes: o.notes || null, deliverables: o.deliverables || null,
          packageName: o.packageName || null, indoorOutdoor: o.indoorOutdoor || null,
          cameraEquipment: o.cameraEquipment || null, editingStyle: o.editingStyle || null,
          numberOfSubjects: o.numberOfSubjects || null, shootingMode: o.shootingMode || null,
          colorGrading: o.colorGrading || null, audioRecording: o.audioRecording || null,
          musicIncluded: o.musicIncluded || null, aspectRatio: o.aspectRatio || null,
          storyType: o.storyType || null,
        });
        results.orders++;
      } catch { results.skipped++; }
    }
  }

  if (Array.isArray(data.budget)) {
    const existing = await db.select().from(budgetEntriesTable);
    const existingKeys = new Set(existing.map((b) => `${b.description}__${b.date}__${b.amount}`));
    for (const b of data.budget) {
      const key = `${b.description}__${b.date}__${Number(b.amount)}`;
      if (existingKeys.has(key)) { results.skipped++; continue; }
      await db.insert(budgetEntriesTable).values({
        type: b.type, category: b.category, description: b.description,
        amount: Number(b.amount) || 0, date: b.date, paymentMode: b.paymentMode || "cash",
        reference: b.reference || null, orderId: b.orderId || null, pocketName: b.pocketName || null,
      });
      results.budget++;
    }
  }

  if (Array.isArray(data.equipment)) {
    const existing = await db.select().from(equipmentTable);
    const existingSerials = new Set(existing.filter((e) => e.serialNumber).map((e) => e.serialNumber));
    const existingNames = new Set(existing.map((e) => `${e.name}__${e.brand}__${e.model}`));
    for (const e of data.equipment) {
      if (e.serialNumber && existingSerials.has(e.serialNumber)) { results.skipped++; continue; }
      const nameKey = `${e.name}__${e.brand}__${e.model}`;
      if (!e.serialNumber && existingNames.has(nameKey)) { results.skipped++; continue; }
      await db.insert(equipmentTable).values({
        name: e.name, brand: e.brand || null, model: e.model || null,
        category: e.category || "other", serialNumber: e.serialNumber || null,
        purchaseDate: e.purchaseDate || null,
        purchasePrice: e.purchasePrice != null ? Number(e.purchasePrice) : null,
        status: e.status || "available", condition: e.condition || "excellent",
        nextMaintenance: e.nextMaintenance || null, notes: e.notes || null,
        isOwned: e.isOwned !== false,
      });
      results.equipment++;
    }
  }

  // fund_movements — deduplicate by (movement_type, from_account, to_account, amount, date, description)
  if (Array.isArray(data.fundMovements)) {
    const existingRows = rdb.prepare("SELECT * FROM fund_movements").all() as any[];
    const existingKeys = new Set(
      existingRows.map((m) => `${m.movement_type}__${m.from_account ?? ""}__${m.to_account ?? ""}__${Number(m.amount)}__${m.date}__${m.description}`)
    );
    const insertFm = rdb.prepare(`
      INSERT INTO fund_movements (from_account, to_account, amount, description, movement_type, status, payment_ref_id, date, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of data.fundMovements) {
      const key = `${m.movement_type ?? "transfer"}__${m.from_account ?? ""}__${m.to_account ?? ""}__${Number(m.amount)}__${m.date}__${m.description ?? ""}`;
      if (existingKeys.has(key)) { results.skipped++; continue; }
      insertFm.run(
        m.from_account ?? null,
        m.to_account ?? null,
        Number(m.amount) || 0,
        m.description ?? "",
        m.movement_type ?? "transfer",
        m.status ?? "confirmed",
        m.payment_ref_id ?? null,
        m.date ?? new Date().toISOString().slice(0, 10),
        m.created_at ?? new Date().toISOString(),
      );
      existingKeys.add(key);
      results.fundMovements++;
    }
  }

  // settings — upsert (INSERT OR REPLACE keeps the imported value)
  if (Array.isArray(data.settings)) {
    const upsertSetting = rdb.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)");
    for (const s of data.settings) {
      if (!s.key || s.value == null) continue;
      upsertSetting.run(s.key, String(s.value));
      results.settings++;
    }
  }

  res.json({ success: true, imported: results });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Import failed" });
  }
});

router.delete("/clear", async (req, res) => {
  const { confirm } = req.body;
  if (confirm !== "CLEAR_VEXON_DATA") { res.status(400).json({ error: "Missing confirmation" }); return; }
  rdb.prepare("DELETE FROM fund_movements").run();
  await db.delete(budgetEntriesTable);
  await db.delete(ordersTable);
  await db.delete(clientsTable);
  await db.delete(equipmentTable);
  await db.delete(monthlyReportsTable);
  res.json({ success: true });
});

export default router;
