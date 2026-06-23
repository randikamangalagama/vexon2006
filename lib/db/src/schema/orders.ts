import { sqliteTable, integer, text, real, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientsTable } from "./clients";

export const ordersTable = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderCode: text("order_code").notNull().unique(),
  clientId: integer("client_id").references(() => clientsTable.id).notNull(),
  serviceType: text("service_type").notNull(),
  subType: text("sub_type"),
  eventDate: text("event_date").notNull(),
  eventTime: text("event_time"),
  eventEndTime: text("event_end_time"),
  editingDeadline: text("editing_deadline"),
  eventLocation: text("event_location"),
  duration: real("duration"),
  amount: real("amount").notNull().default(0),
  depositPaid: real("deposit_paid"),
  status: text("status").notNull().default("pending"),
  paymentStatus: text("payment_status").notNull().default("unpaid"),
  paymentMethod: text("payment_method"),
  paymentMode: text("payment_mode").notNull().default("cash"),
  notes: text("notes"),
  deliverables: text("deliverables"),
  packageName: text("package_name"),
  indoorOutdoor: text("indoor_outdoor"),
  cameraEquipment: text("camera_equipment"),
  editingStyle: text("editing_style"),
  numberOfSubjects: integer("number_of_subjects"),
  shootingMode: text("shooting_mode"),
  colorGrading: text("color_grading"),
  audioRecording: integer("audio_recording", { mode: "boolean" }),
  musicIncluded: integer("music_included", { mode: "boolean" }),
  aspectRatio: text("aspect_ratio"),
  storyType: text("story_type"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`)
    .notNull(),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof ordersTable.$inferSelect;
