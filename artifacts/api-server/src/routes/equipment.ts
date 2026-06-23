import { Router } from "express";
import { db, equipmentTable } from "@workspace/db";
import { eq } from "@workspace/db";

const router = Router();

function mapEquip(e: typeof equipmentTable.$inferSelect) {
  return {
    ...e,
    purchasePrice: e.purchasePrice != null ? Number(e.purchasePrice) : null,
    lastServicedDate: e.lastServicedDate ?? null,
    createdAt: e.createdAt.toISOString(),
  };
}

router.get("/", async (req, res) => {
  const { category, status, owned } = req.query;
  let rows = await db.select().from(equipmentTable).orderBy(equipmentTable.category);
  if (category) rows = rows.filter((r) => r.category === category);
  if (status)   rows = rows.filter((r) => r.status === status);
  if (owned === "true")  rows = rows.filter((r) =>  r.isOwned);
  if (owned === "false") rows = rows.filter((r) => !r.isOwned);
  res.json(rows.map(mapEquip));
});

router.post("/", async (req, res) => {
  const body = req.body;
  const [item] = await db.insert(equipmentTable).values({
    name: body.name,
    brand: body.brand || null,
    model: body.model || null,
    category: body.category || "other",
    serialNumber: body.serialNumber || null,
    purchaseDate: body.purchaseDate || null,
    purchasePrice: body.purchasePrice != null ? Number(body.purchasePrice) : null,
    status: body.status || "available",
    condition: body.condition || "excellent",
    lastServicedDate: body.lastServicedDate || null,
    nextMaintenance: body.nextMaintenance || null,
    notes: body.notes || null,
    isOwned: body.isOwned !== false,
  }).returning();
  res.status(201).json(mapEquip(item));
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const body = req.body;
  const [item] = await db.update(equipmentTable).set({
    name: body.name,
    brand: body.brand || null,
    model: body.model || null,
    category: body.category || "other",
    serialNumber: body.serialNumber || null,
    purchaseDate: body.purchaseDate || null,
    purchasePrice: body.purchasePrice != null ? Number(body.purchasePrice) : null,
    status: body.status || "available",
    condition: body.condition || "excellent",
    lastServicedDate: body.lastServicedDate || null,
    nextMaintenance: body.nextMaintenance || null,
    notes: body.notes || null,
    isOwned: body.isOwned !== false,
  }).where(eq(equipmentTable.id, id)).returning();
  if (!item) { res.status(404).json({ error: "Not found" }); return; }
  res.json(mapEquip(item));
});

// POST /api/equipment/:id/mark-purchased — move wishlist item to owned inventory
router.post("/:id/mark-purchased", async (req, res) => {
  const id = parseInt(req.params.id);
  const today = new Date().toISOString().slice(0, 10);
  const [item] = await db.update(equipmentTable).set({
    isOwned: true,
    status: "available",
    purchaseDate: today,
  }).where(eq(equipmentTable.id, id)).returning();
  if (!item) { res.status(404).json({ error: "Not found" }); return; }
  res.json(mapEquip(item));
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(equipmentTable).where(eq(equipmentTable.id, id));
  res.json({ success: true });
});

export default router;
