import { sqliteTable, integer, text, real, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const monthlyReportsTable = sqliteTable("monthly_reports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  year: integer("year").notNull(),
  month: integer("month").notNull(),
  generatedAt: integer("generated_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`)
    .notNull(),
  totalIncome: real("total_income").default(0),
  totalExpenses: real("total_expenses").default(0),
  netProfit: real("net_profit").default(0),
  totalOrders: integer("total_orders").default(0),
  completedOrders: integer("completed_orders").default(0),
  reportData: text("report_data", { mode: "json" }),
}, (t) => [
  uniqueIndex("monthly_reports_year_month_idx").on(t.year, t.month),
]);

export type MonthlyReport = typeof monthlyReportsTable.$inferSelect;
