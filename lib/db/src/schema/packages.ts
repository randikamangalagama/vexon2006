import { sqliteTable, integer, text, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const packagesTable = sqliteTable("packages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  serviceType: text("service_type").notNull(),
  subType: text("sub_type"),
  name: text("name").notNull(),
  price: real("price").notNull().default(0),
  description: text("description"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`)
    .notNull(),
});

export const insertPackageSchema = createInsertSchema(packagesTable).omit({ id: true, createdAt: true });
export type InsertPackage = z.infer<typeof insertPackageSchema>;
export type StudioPackage = typeof packagesTable.$inferSelect;
