import { useState } from "react";
import { useGetNotifications, getGetNotificationsQueryKey } from "@workspace/api-client-react";
import { Bell, BellRing, X, Calendar, Clock, DollarSign, FileText, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";

const priorityColors = {
  critical: "bg-red-500",
  high: "bg-orange-400",
  medium: "bg-yellow-400",
  low: "bg-blue-400",
};

const typeIcons: Record<string, any> = {
  upcoming_event: Calendar,
  deadline_due: Clock,
  balance_due: DollarSign,
  monthly_report: FileText,
  equipment_maintenance: Wrench,
};

export function NotificationPanel() {
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const { data: rawNotifications, refetch } = useGetNotifications({
    query: { queryKey: getGetNotificationsQueryKey(), refetchInterval: 60000 },
  });

  const notifications = Array.isArray(rawNotifications) ? rawNotifications : [];
  const count = notifications.length;
  const critical = notifications.filter((n) => n.priority === "critical" || n.priority === "high").length;

  return (
    <div className="relative">
      <button
        onClick={() => { setOpen(!open); if (!open) refetch(); }}
        className="relative p-2 rounded-md hover:bg-muted transition-colors"
      >
        {count > 0 ? (
          <BellRing className={`w-5 h-5 ${critical > 0 ? "text-orange-400" : "text-muted-foreground"}`} />
        ) : (
          <Bell className="w-5 h-5 text-muted-foreground" />
        )}
        {count > 0 && (
          <span className={`absolute -top-0.5 -right-0.5 w-4 h-4 text-[10px] flex items-center justify-center rounded-full text-white font-bold ${critical > 0 ? "bg-red-500" : "bg-primary"}`}>
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 z-50 w-80 bg-popover border rounded-xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-primary" />
                <span className="font-semibold text-sm">Notifications</span>
                {count > 0 && <Badge variant="secondary" className="text-xs">{count}</Badge>}
              </div>
              <button onClick={() => setOpen(false)}>
                <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {!notifications || notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-20" />
                  All clear — no alerts right now
                </div>
              ) : (
                notifications.map((n) => {
                  const Icon = typeIcons[n.type] || Bell;
                  return (
                    <div
                      key={n.id}
                      onClick={() => { if (n.orderId) { setLocation(`/orders/${n.orderId}`); setOpen(false); } }}
                      className={`flex gap-3 px-4 py-3 border-b last:border-b-0 hover:bg-muted/50 transition-colors ${n.orderId ? "cursor-pointer" : ""}`}
                    >
                      <div className="flex-shrink-0 mt-0.5">
                        <div className={`w-2 h-2 rounded-full mt-1.5 ${priorityColors[n.priority]}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span className="text-sm font-medium leading-tight">{n.title}</span>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{n.message}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
