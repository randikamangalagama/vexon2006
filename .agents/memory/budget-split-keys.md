---
name: Budget split keys — dual namespace
description: Settings table has two key-name families for split rates; budget route vs funds route use different key names.
---

The `settings` table stores split rates under two different key families depending on which route reads them:

- **Budget route** (`/api/budget/accounts`, `/api/budget/pockets`): reads `split_savings`, `split_equipment`, `split_expenses`
- **Funds route** (`/api/funds/settings` etc.): reads `savings_split_pct`, `equipment_split_pct`, `expenses_split_pct`

**Why:** Historical split — the funds subsystem was built first with `_split_pct` suffix; the budget accounts system added later used `split_` prefix. They coexist in the same settings table.

**How to apply:** When the Settings page saves budget splits (BudgetSplitsTab), it must write `split_savings` / `split_equipment` / `split_expenses`. When the Budget page reads from `settQ` (fund-settings query), it uses `savings_split_pct` etc. Don't mix them.
