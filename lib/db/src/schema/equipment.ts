import { sqliteTable, integer, text, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const equipmentTable = sqliteTable("equipment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  brand: text("brand"),
  model: text("model"),
  category: text("category").notNull().default("other"),
  serialNumber: text("serial_number"),
  purchaseDate: text("purchase_date"),
  purchasePrice: real("purchase_price"),
  status: text("status").notNull().default("available"),
  condition: text("condition").default("excellent"),
  lastServicedDate: text("last_serviced_date"),
  nextMaintenance: text("next_maintenance"),
  notes: text("notes"),
  isOwned: integer("is_owned", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`)
    .notNull(),
});

export const insertEquipmentSchema = createInsertSchema(equipmentTable).omit({ id: true, createdAt: true });
export type InsertEquipment = z.infer<typeof insertEquipmentSchema>;
export type Equipment = typeof equipmentTable.$inferSelect;
