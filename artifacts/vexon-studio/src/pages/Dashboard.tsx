import {
  useGetDashboardSummary, getGetDashboardSummaryQueryKey,
  useGetMonthlyRevenue, getGetMonthlyRevenueQueryKey,
  useGetRecentOrders, getGetRecentOrdersQueryKey,
  useGetMonthlyFinancials, getGetMonthlyFinancialsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, CartesianGrid,
} from "recharts";
import { Camera, Video, TrendingUp, Clock } from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

const statusColors: Record<string, string> = {
  pending: "secondary",
  confirmed: "secondary",
  in_progress: "secondary",
  completed: "default",
  fully_completed: "default",
  cancelled: "destructive",
};

const tooltipStyle = {
  contentStyle: { backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px' },
  itemStyle: { color: '#f59e0b' },
  cursor: { fill: 'rgba(255,255,255,0.05)' },
};

function formatRs(n: number) {
  return `Rs. ${n.toLocaleString()}`;
}

export default function Dashboard() {
  const { data: summary } = useGetDashboardSummary({ query: { queryKey: getGetDashboardSummaryQueryKey() } });
  const { data: revenue } = useGetMonthlyRevenue({ query: { queryKey: getGetMonthlyRevenueQueryKey() } });
  const { data: recentOrders } = useGetRecentOrders({ query: { queryKey: getGetRecentOrdersQueryKey() } });
  const { data: financials } = useGetMonthlyFinancials({ query: { queryKey: getGetMonthlyFinancialsQueryKey() } });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Studio Overview</h1>
        <p className="text-muted-foreground mt-2">{format(new Date(), "EEEE, MMMM d, yyyy")} — Welcome back.</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatRs(summary?.thisMonthRevenue || 0)}</div>
            <p className="text-xs text-muted-foreground mt-1">{summary?.thisMonthOrders} orders this month</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
            <Clock className="h-4 w-4 text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-400">{summary?.pendingOrders}</div>
            <p className="text-xs text-muted-foreground mt-1">{summary?.confirmedOrders} confirmed</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Photography</CardTitle>
            <Camera className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.photographyOrders}</div>
            <p className="text-xs text-muted-foreground mt-1">Total sessions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Videography</CardTitle>
            <Video className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.videographyOrders}</div>
            <p className="text-xs text-muted-foreground mt-1">Total projects</p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Bar Chart + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <Card className="col-span-2">
          <CardHeader><CardTitle>Monthly Revenue</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={Array.isArray(revenue) ? revenue : []}>
                  <XAxis dataKey="month" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `Rs.${(v/1000).toFixed(0)}k`} />
                  <Tooltip {...tooltipStyle} formatter={(v: any) => [`Rs. ${Number(v).toLocaleString()}`, "Revenue"]} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent Orders</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(Array.isArray(recentOrders) ? recentOrders : []).slice(0, 6).map((order) => (
                <Link key={order.id} href={`/orders/${order.id}`} className="flex items-center justify-between p-2.5 rounded-lg border hover:border-primary/50 transition-colors group">
                  <div>
                    <div className="font-medium text-sm group-hover:text-primary">{order.clientName}</div>
                    <div className="text-xs text-muted-foreground">{order.subType}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium">Rs. {order.amount.toLocaleString()}</div>
                    <Badge variant={(statusColors[order.status] as any) || "outline"} className="text-[10px] mt-0.5">
                      {order.status.replace("_", " ")}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* P&L Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Income, Expenses &amp; Profit — {new Date().getFullYear()}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={Array.isArray(financials) ? financials : []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="month" stroke="#888" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#888" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `Rs.${(v/1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '8px' }}
                  formatter={(v: any) => [`Rs. ${Number(v).toLocaleString()}`]}
                />
                <Legend iconType="circle" iconSize={8} />
                <Line type="monotone" dataKey="income" stroke="#10b981" strokeWidth={2} dot={false} name="Income" />
                <Line type="monotone" dataKey="expenses" stroke="#ef4444" strokeWidth={2} dot={false} name="Expenses" />
                <Line type="monotone" dataKey="profit" stroke="#f59e0b" strokeWidth={2.5} dot={false} name="Profit" strokeDasharray="4 2" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
