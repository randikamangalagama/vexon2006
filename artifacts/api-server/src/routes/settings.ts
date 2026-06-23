import { Router } from "express";
import { db, settings, eq } from "@workspace/db";

const router = Router();

const DEFAULT_SETTINGS: Record<string, string> = {
  studio_name:    "Vexon Studios",
  studio_phone:   "+94 77 000 0000",
  studio_email:   "hello@vexonstudios.com",
  studio_address: "Colombo, Sri Lanka",
};

function ensureDefaults() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    const existing = db.select().from(settings).where(eq(settings.key, key)).get();
    if (!existing) {
      db.insert(settings).values({ key, value }).run();
    }
  }
}

router.get("/", (_req, res) => {
  ensureDefaults();
  const rows = db.select().from(settings).all();
  const obj: Record<string, string> = {};
  for (const row of rows) obj[row.key] = row.value;
  res.json(obj);
});

router.put("/", (req, res) => {
  const updates = req.body as Record<string, string>;
  if (!updates || typeof updates !== "object") {
    res.status(400).json({ error: "Body must be a JSON object of key-value pairs" });
    return;
  }

  // Write all supplied keys
  for (const [key, value] of Object.entries(updates)) {
    if (typeof value !== "string") continue;
    db.insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } })
      .run();
  }

  // Keep old-style split keys in sync so the funds payment-splitting system
  // (which reads savings_split_pct / equipment_split_pct / expenses_split_pct)
  // always reflects whatever the user saved in the Budget Splits tab.
  const syncMap: Record<string, string> = {
    split_savings:   "savings_split_pct",
    split_equipment: "equipment_split_pct",
    split_expenses:  "expenses_split_pct",
  };
  for (const [newKey, oldKey] of Object.entries(syncMap)) {
    if (typeof updates[newKey] === "string") {
      db.insert(settings)
        .values({ key: oldKey, value: updates[newKey] })
        .onConflictDoUpdate({ target: settings.key, set: { value: updates[newKey] } })
        .run();
    }
  }

  const rows = db.select().from(settings).all();
  const obj: Record<string, string> = {};
  for (const row of rows) obj[row.key] = row.value;
  res.json(obj);
});

export default router;
