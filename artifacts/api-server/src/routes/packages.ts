import { Router } from "express";
import { db, packagesTable, eq } from "@workspace/db";

const router = Router();

router.get("/", async (req, res) => {
  const pkgs = await db.select().from(packagesTable);
  res.json(pkgs.map((p) => ({ ...p, price: Number(p.price), createdAt: p.createdAt.toISOString() })));
});

router.post("/", async (req, res) => {
  const { serviceType, subType, name, price, description, isActive } = req.body;
  if (!serviceType || !name) { res.status(400).json({ error: "serviceType and name are required" }); return; }
  const [pkg] = await db.insert(packagesTable).values({
    serviceType, subType: subType || null, name,
    price: Number(price) || 0, description: description || null,
    isActive: isActive !== false,
  }).returning();
  res.status(201).json({ ...pkg, price: Number(pkg.price), createdAt: pkg.createdAt.toISOString() });
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { serviceType, subType, name, price, description, isActive } = req.body;
  await db.update(packagesTable).set({
    serviceType, subType: subType || null, name,
    price: Number(price) || 0, description: description || null,
    isActive: isActive !== false,
  }).where(eq(packagesTable.id, id));
  const [pkg] = await db.select().from(packagesTable).where(eq(packagesTable.id, id));
  if (!pkg) { res.status(404).json({ error: "Not found" }); return; }
  res.json({ ...pkg, price: Number(pkg.price), createdAt: pkg.createdAt.toISOString() });
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(packagesTable).where(eq(packagesTable.id, id));
  res.json({ success: true });
});

export default router;
