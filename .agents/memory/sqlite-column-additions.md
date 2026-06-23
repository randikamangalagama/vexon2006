---
name: SQLite idempotent column additions
description: Pattern for adding new columns to existing SQLite tables without breaking existing DBs.
---

SQLite's `ALTER TABLE ... ADD COLUMN` has no `IF NOT EXISTS` clause. The project handles this with a helper in `lib/db/src/index.ts` that runs on every server start:

```typescript
function addColumnIfMissing(table: string, column: string, def: string) {
  try { sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`); } catch { /* already exists */ }
}
addColumnIfMissing("partners",  "role",               "TEXT");
addColumnIfMissing("equipment", "last_serviced_date",  "TEXT");
```

**Why:** The DB file persists between deploys. Running `db push` would fail on existing columns. The try/catch approach is idempotent and safe.

**How to apply:** Any new optional column added to the Drizzle schema must also have a corresponding `addColumnIfMissing` call here. Required (NOT NULL) columns cannot be added this way — they need a default value or migration strategy.
