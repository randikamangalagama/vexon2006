---
name: Equipment mark-purchased endpoint
description: REST endpoint to graduate a wishlist item to owned inventory.
---

`POST /api/equipment/:id/mark-purchased` sets `isOwned=true`, `status="available"`, `purchaseDate=today` on the equipment row. Returns the updated item.

**Why:** Wishlist items (isOwned=false) need a one-click path to owned inventory without opening the edit dialog.

**How to apply:** Frontend WishlistEquipmentCard calls this endpoint with a confirm dialog, then refreshes the list. The endpoint is in `artifacts/api-server/src/routes/equipment.ts`.
