import { sqliteTable, integer, text, real } from "drizzle-orm/sqlite-core";

export const partnersTable = sqliteTable("partners", {
  id:                     integer("id").primaryKey({ autoIncrement: true }),
  name:                   text("name").notNull(),
  profitSharePercentage:  real("profit_share_percentage").notNull(),
  isActive:               integer("is_active").notNull().default(1),
  role:                   text("role"),
});
