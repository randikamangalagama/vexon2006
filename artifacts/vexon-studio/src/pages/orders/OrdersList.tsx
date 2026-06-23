import { useState } from "react";
import { Link } from "wouter";
import { useListOrders, getListOrdersQueryKey } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Calendar as CalendarIcon, Camera, Video, Hash, Layers } from "lucide-react";
import { format } from "date-fns";

const statusColors: Record<string, string> = {
  pending: "outline",
  confirmed: "secondary",
  in_progress: "secondary",
  completed: "default",
  fully_completed: "default",
  cancelled: "destructive",
};

const paymentStatusColors: Record<string, string> = {
  unpaid: "text-red-400",
  deposit_paid: "text-yellow-400",
  fully_paid: "text-emerald-400",
};

const paymentStatusLabels: Record<string, string> = {
  unpaid: "Unpaid",
  deposit_paid: "Deposit Paid",
  fully_paid: "Fully Paid",
};

export default function OrdersList() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");

  const { data: orders, isLoading } = useListOrders(
    {
      status: status !== "all" ? status : undefined,
      type: type !== "all" ? type : undefined,
      search: search || undefined,
    },
    { query: { queryKey: getListOrdersQueryKey({ status: status !== "all" ? status : undefined, type: type !== "all" ? type : undefined, search: search || undefined }) } }
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
          <p className="text-muted-foreground mt-1">Manage your photography and videography bookings.</p>
        </div>
        <Link href="/orders/new">
          <Button><Plus className="w-4 h-4 mr-2" />New Order</Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 items-center bg-card p-4 rounded-lg border">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by Order ID, Client Name, Location..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Service Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Services</SelectItem>
            <SelectItem value="photography">Photography</SelectItem>
            <SelectItem value="videography">Videography</SelectItem>
            <SelectItem value="both">Photo + Video</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card rounded-lg border overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground animate-pulse">Loading orders...</div>
        ) : orders?.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center">
            <Camera className="w-12 h-12 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-lg font-medium">No orders found</h3>
            <p className="text-muted-foreground mt-1 mb-4">Try adjusting your search or create a new order.</p>
            <Link href="/orders/new"><Button variant="outline">Create Order</Button></Link>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {orders?.map((order) => (
              <Link key={order.id} href={`/orders/${order.id}`} className="flex items-center justify-between p-4 hover:bg-muted/50 transition-colors group cursor-pointer block">
                <div className="flex items-start gap-4">
                  <div className={`mt-1 p-2 rounded-md ${(order.serviceType as string) === "photography" ? "bg-primary/10 text-primary" : (order.serviceType as string) === "both" ? "bg-emerald-500/10 text-emerald-500" : "bg-purple-500/10 text-purple-500"}`}>
                    {(order.serviceType as string) === "photography" ? <Camera className="w-5 h-5" /> : (order.serviceType as string) === "both" ? <Layers className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-lg group-hover:text-primary transition-colors">{order.clientName}</span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1 font-mono">
                        <Hash className="w-3 h-3" />{order.orderCode}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center text-sm text-muted-foreground mt-1 gap-3">
                      <span className="font-medium text-foreground/80">{order.subType}</span>
                      <span className="flex items-center gap-1">
                        <CalendarIcon className="w-3 h-3" />
                        {format(new Date(order.eventDate), "MMM d, yyyy")}
                      </span>
                      {order.eventLocation && <span className="text-xs">{order.eventLocation}</span>}
                    </div>
                  </div>
                </div>
                <div className="text-right flex flex-col items-end gap-1.5">
                  <div className="font-bold text-lg">Rs. {order.amount.toLocaleString()}</div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium ${paymentStatusColors[order.paymentStatus] || "text-muted-foreground"}`}>
                      {paymentStatusLabels[order.paymentStatus] || order.paymentStatus}
                    </span>
                    <Badge variant={(statusColors[order.status] as any) || "outline"} className="text-xs">
                      {order.status.replace("_", " ").toUpperCase()}
                    </Badge>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
