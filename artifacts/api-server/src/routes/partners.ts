import { Router } from "express";
import { db, partnersTable, eq } from "@workspace/db";

const router = Router();

function mapPartner(p: typeof partnersTable.$inferSelect) {
  return {
    id: p.id,
    name: p.name,
    profitSharePercentage: Number(p.profitSharePercentage),
    isActive: p.isActive === 1,
    role: p.role ?? null,
  };
}

// GET /api/partners — list all partners
router.get("/", (_req, res) => {
  const rows = db.select().from(partnersTable).all();
  res.json(rows.map(mapPartner));
});

// POST /api/partners — create a partner
router.post("/", async (req, res) => {
  const { name, profitSharePercentage, isActive, role } = req.body;
  if (!name || typeof name !== "string") {
    res.status(400).json({ error: "name is required" }); return;
  }
  const pct = Number(profitSharePercentage);
  if (isNaN(pct) || pct < 0 || pct > 100) {
    res.status(400).json({ error: "profitSharePercentage must be 0–100" }); return;
  }
  const [row] = await db.insert(partnersTable).values({
    name: String(name).trim(),
    profitSharePercentage: pct,
    isActive: isActive === false ? 0 : 1,
    role: role ? String(role).trim() : null,
  }).returning();
  res.status(201).json(mapPartner(row));
});

// PUT /api/partners/:id — update a partner
router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, profitSharePercentage, isActive, role } = req.body;
  const updates: Partial<typeof partnersTable.$inferInsert> = {};
  if (name !== undefined)                   updates.name = String(name).trim();
  if (profitSharePercentage !== undefined)  updates.profitSharePercentage = Number(profitSharePercentage);
  if (isActive !== undefined)               updates.isActive = isActive ? 1 : 0;
  if (role !== undefined)                   updates.role = role ? String(role).trim() : null;
  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }
  const [row] = await db.update(partnersTable).set(updates).where(eq(partnersTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Partner not found" }); return; }
  res.json(mapPartner(row));
});

// DELETE /api/partners/:id — delete a partner
router.delete("/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.delete(partnersTable).where(eq(partnersTable.id, id)).run();
  res.json({ success: true });
});

export default router;
