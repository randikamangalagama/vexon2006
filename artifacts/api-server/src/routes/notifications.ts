import { Router } from "express";
import { db, ordersTable, clientsTable, monthlyReportsTable, equipmentTable } from "@workspace/db";
import { eq, and } from "@workspace/db";
import { isBefore, addDays, parseISO } from "date-fns";

const router = Router();

router.get("/", async (req, res) => {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const notifications: any[] = [];

  const orders = await db
    .select({ order: ordersTable, clientName: clientsTable.name })
    .from(ordersTable)
    .leftJoin(clientsTable, eq(ordersTable.clientId, clientsTable.id));

  for (const { order, clientName } of orders) {
    if (order.status === "fully_completed" || order.status === "cancelled") continue;

    const eventDate = new Date(order.eventDate);
    const diffDays = Math.ceil((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays >= 0 && diffDays <= 7) {
      notifications.push({
        id: `event-${order.id}`,
        type: "upcoming_event",
        title: `Event in ${diffDays === 0 ? "TODAY" : `${diffDays}d`}`,
        message: `${clientName} — ${order.subType || order.serviceType} on ${order.eventDate}`,
        orderId: order.id,
        orderCode: order.orderCode,
        daysUntil: diffDays,
        priority: diffDays === 0 ? "critical" : diffDays <= 2 ? "high" : "medium",
      });
    }

    if (order.editingDeadline) {
      const deadline = new Date(order.editingDeadline);
      const deadlineDiff = Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (deadlineDiff >= 0 && deadlineDiff <= 5 && order.status !== "completed" && order.status !== "fully_completed") {
        notifications.push({
          id: `deadline-${order.id}`,
          type: "deadline_due",
          title: `Editing deadline in ${deadlineDiff === 0 ? "TODAY" : `${deadlineDiff}d`}`,
          message: `${clientName} — ${order.subType || order.serviceType} editing due ${order.editingDeadline}`,
          orderId: order.id,
          orderCode: order.orderCode,
          daysUntil: deadlineDiff,
          priority: deadlineDiff === 0 ? "critical" : deadlineDiff <= 2 ? "high" : "medium",
        });
      }
    }

    const balance = Number(order.amount) - (Number(order.depositPaid) || 0);
    if (balance > 0 && order.paymentStatus !== "fully_paid" && order.status === "completed") {
      notifications.push({
        id: `balance-${order.id}`,
        type: "balance_due",
        title: "Balance unpaid",
        message: `${clientName} — Rs. ${balance.toLocaleString()} still outstanding (${order.orderCode})`,
        orderId: order.id,
        orderCode: order.orderCode,
        daysUntil: undefined,
        priority: "high",
      });
    }
  }

  // Equipment maintenance due notifications (within 14 days)
  const allEquipment = await db.select().from(equipmentTable);
  for (const item of allEquipment) {
    if (!item.isOwned || !item.nextMaintenance) continue;
    try {
      const maintDate = parseISO(item.nextMaintenance);
      const isOverdue = isBefore(maintDate, today);
      const isDueSoon = isBefore(maintDate, addDays(today, 14));
      if (isOverdue || isDueSoon) {
        const daysUntil = Math.ceil((maintDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        notifications.push({
          id: `maintenance-${item.id}`,
          type: "equipment_maintenance",
          title: isOverdue ? "Maintenance overdue" : `Maintenance in ${daysUntil}d`,
          message: `${item.name}${item.brand ? ` (${item.brand})` : ""} — service due ${item.nextMaintenance}`,
          daysUntil: isOverdue ? 0 : daysUntil,
          priority: isOverdue ? "high" : daysUntil <= 3 ? "high" : "medium",
        });
      }
    } catch {
      // invalid date — skip
    }
  }

  // Monthly report notification
  const prevMonth = today.getMonth() === 0 ? 12 : today.getMonth();
  const prevYear = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();

  const existingReport = await db
    .select()
    .from(monthlyReportsTable)
    .where(
      and(
        eq(monthlyReportsTable.year, prevYear),
        eq(monthlyReportsTable.month, prevMonth)
      )
    );

  if (existingReport.length === 0 && today.getDate() <= 3) {
    notifications.push({
      id: `report-${prevYear}-${prevMonth}`,
      type: "monthly_report",
      title: "Monthly report ready",
      message: `Your ${prevMonth}/${prevYear} monthly report is available for download.`,
      daysUntil: 0,
      priority: "medium",
    });
  }

  // Sort: critical first
  const priorityRank = { critical: 0, high: 1, medium: 2, low: 3 };
  notifications.sort((a, b) => (priorityRank[a.priority as keyof typeof priorityRank] ?? 3) - (priorityRank[b.priority as keyof typeof priorityRank] ?? 3));

  void todayStr;
  res.json(notifications);
});

export default router;
