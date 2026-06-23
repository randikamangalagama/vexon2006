import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area,
} from "recharts";
import {
  TrendingUp, TrendingDown, DollarSign, Users, Camera, Video, Layers,
  AlertCircle, CheckCircle2, BarChart3, BookOpen, Calculator, Megaphone,
  Globe, RefreshCw, ArrowUpRight, ArrowDownRight, ShieldCheck, Target,
  Zap, Clock, Star, AlertTriangle, Lightbulb, PiggyBank, Activity,
  UserCheck, Package, Calendar, Briefcase, Award,
} from "lucide-react";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const COLORS = ["#f59e0b","#8b5cf6","#10b981","#3b82f6","#ef4444","#f97316"];

type MonthData = { month: string; income: number; expenses: number; profit: number; orders: number };
type Priority = "critical" | "warning" | "positive" | "strategic" | "info";
type Horizon = "Immediate" | "This Quarter" | "Long-Term" | "Ongoing";

function formatRs(n: number) {
  if (n >= 1000000) return `Rs. ${(n / 1000000).toFixed(2)}M`;
  if (n >= 1000) return `Rs. ${(n / 1000).toFixed(0)}k`;
  return `Rs. ${n.toLocaleString()}`;
}
function pct(n: number, d: number) { return d === 0 ? 0 : Math.round((n / d) * 100); }

function Trend({ value, label }: { value: number; label: string }) {
  const up = value >= 0;
  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${up ? "text-emerald-400" : "text-red-400"}`}>
      {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {Math.abs(value)}% {label}
    </span>
  );
}

const PRIORITY_CFG: Record<Priority, { border: string; badge: string; label: string }> = {
  critical:  { border: "border-l-4 border-l-red-500",    badge: "bg-red-500/15 text-red-400 border-red-500/30",      label: "Critical" },
  warning:   { border: "border-l-4 border-l-yellow-500", badge: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30", label: "Attention" },
  positive:  { border: "border-l-4 border-l-emerald-500",badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30", label: "Positive" },
  strategic: { border: "border-l-4 border-l-blue-500",   badge: "bg-blue-500/15 text-blue-400 border-blue-500/30",   label: "Strategic" },
  info:      { border: "border-l-4 border-l-muted",      badge: "bg-muted/60 text-muted-foreground border-border",   label: "Note" },
};

function InsightCard({ icon: Icon, title, text, action, priority = "info", horizon }: {
  icon: any; title: string; text: string; action?: string;
  priority?: Priority; horizon?: Horizon;
}) {
  const cfg = PRIORITY_CFG[priority];
  return (
    <div className={`p-4 rounded-lg bg-card border ${cfg.border} space-y-2.5`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="font-semibold text-sm">{title}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {horizon && <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{horizon}</span>}
          <span className={`text-xs px-2 py-0.5 rounded border font-medium ${cfg.badge}`}>{cfg.label}</span>
        </div>
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed pl-6">{text}</p>
      {action && (
        <div className="pl-6 pt-2 border-t border-border/40">
          <span className="text-xs font-semibold text-primary">→ Action: </span>
          <span className="text-xs text-muted-foreground leading-relaxed">{action}</span>
        </div>
      )}
    </div>
  );
}

function SectionLabel({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mt-5 mb-2 pb-2 border-b border-border/50">
      <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{title}</span>
      <span className="text-xs text-muted-foreground ml-2">— {desc}</span>
    </div>
  );
}

export default function Insights() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [monthlyData, setMonthlyData] = useState<MonthData[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [budget, setBudget] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  async function fetchAll(y: number) {
    setLoading(true);
    try {
      const [ordersRes, clientsRes, budgetRes] = await Promise.all([
        fetch(`/api/orders`), fetch(`/api/clients`), fetch(`/api/budget`),
      ]);
      const [ord, cli, bud] = await Promise.all([ordersRes.json(), clientsRes.json(), budgetRes.json()]);
      setOrders(Array.isArray(ord) ? ord : []);
      setClients(Array.isArray(cli) ? cli : []);
      setBudget(Array.isArray(bud) ? bud : []);
      const monthly: MonthData[] = MONTHS.map((month, idx) => {
        const m = idx + 1;
        const mo = (Array.isArray(ord) ? ord : []).filter((o: any) => { const d = new Date(o.eventDate); return d.getFullYear() === y && d.getMonth() + 1 === m; });
        const mb = (Array.isArray(bud) ? bud : []).filter((b: any) => { const d = new Date(b.date); return d.getFullYear() === y && d.getMonth() + 1 === m; });
        const income   = mb.filter((b: any) => b.type === "income").reduce((s: number, b: any) => s + Number(b.amount), 0);
        const expenses = mb.filter((b: any) => b.type === "expense").reduce((s: number, b: any) => s + Number(b.amount), 0);
        return { month, income, expenses, profit: income - expenses, orders: mo.length };
      });
      setMonthlyData(monthly);
    } finally { setLoading(false); setRefreshing(false); }
  }

  useEffect(() => { fetchAll(year); }, [year]);

  // ── Core metrics ────────────────────────────────────────────────────────────
  const metrics = useMemo(() => {
    const now = new Date();
    const thisMonth = now.getMonth();
    const prevMonth = thisMonth === 0 ? 11 : thisMonth - 1;
    const thisM = monthlyData[thisMonth] || { income: 0, expenses: 0, profit: 0, orders: 0 };
    const prevM = monthlyData[prevMonth] || { income: 1, expenses: 0, profit: 0, orders: 0 };

    const totalIncome   = monthlyData.reduce((s, m) => s + m.income, 0);
    const totalExpenses = monthlyData.reduce((s, m) => s + m.expenses, 0);
    const totalProfit   = totalIncome - totalExpenses;

    const yearOrders = orders.filter(o => new Date(o.eventDate).getFullYear() === year);
    const totalOrders  = yearOrders.length;
    const totalRevenue = yearOrders.reduce((s, o) => s + Number(o.amount), 0);
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    const revenueGrowth = prevM.income > 0 ? Math.round(((thisM.income - prevM.income) / prevM.income) * 100) : 0;
    const profitMargin  = totalIncome > 0 ? Math.round((totalProfit / totalIncome) * 100) : 0;
    const expenseRatio  = totalIncome > 0 ? Math.round((totalExpenses / totalIncome) * 100) : 0;

    // Service breakdown
    const serviceBreakdown = [
      { name: "Photography",   value: orders.filter(o => o.serviceType === "photography").length,
        revenue: orders.filter(o => o.serviceType === "photography").reduce((s,o) => s+Number(o.amount),0) },
      { name: "Videography",   value: orders.filter(o => o.serviceType === "videography").length,
        revenue: orders.filter(o => o.serviceType === "videography").reduce((s,o) => s+Number(o.amount),0) },
      { name: "Photo + Video", value: orders.filter(o => o.serviceType === "both").length,
        revenue: orders.filter(o => o.serviceType === "both").reduce((s,o) => s+Number(o.amount),0) },
    ].filter(s => s.value > 0);

    const completedOrders = orders.filter(o => o.status === "fully_completed" || o.status === "completed").length;
    const cancelledOrders = orders.filter(o => o.status === "cancelled").length;
    const completionRate  = orders.length > 0 ? Math.round((completedOrders / orders.length) * 100) : 0;

    const unpaidOrders  = orders.filter(o => o.paymentStatus === "unpaid" || o.paymentStatus === "deposit_paid");
    const unpaidRevenue = unpaidOrders.reduce((s, o) => s + Math.max(0, Number(o.amount) - Number(o.depositPaid || 0)), 0);

    const peakIdx  = monthlyData.reduce((best, m, i) => m.income > (monthlyData[best]?.income || 0) ? i : best, 0);
    const slowIdx  = monthlyData.reduce((worst, m, i) => { if (m.income === 0) return worst; return m.income < (monthlyData[worst]?.income || Infinity) ? i : worst; }, -1);
    const peakMonth = MONTHS[peakIdx];
    const slowMonth = slowIdx >= 0 ? MONTHS[slowIdx] : null;

    // Client metrics
    const clientOrderMap = clients.map(c => ({
      ...c,
      orderCount:   orders.filter(o => o.clientId === c.id).length,
      totalRevenue: orders.filter(o => o.clientId === c.id).reduce((s, o) => s + Number(o.amount), 0),
    }));
    const topClients = [...clientOrderMap].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 3);
    const top3Revenue = topClients.reduce((s, c) => s + c.totalRevenue, 0);
    const revenueConcentration = totalIncome > 0 ? Math.round((top3Revenue / totalIncome) * 100) : 0;
    const repeatClients   = clients.filter(c => orders.filter(o => o.clientId === c.id).length > 1).length;
    const clientRetention = clients.length > 0 ? Math.round((repeatClients / clients.length) * 100) : 0;
    const avgRevenuePerClient = clients.length > 0 ? Math.round(totalRevenue / clients.length) : 0;
    const clv = repeatClients > 0
      ? Math.round(clientOrderMap.filter(c => c.orderCount > 1).reduce((s, c) => s + c.totalRevenue, 0) / repeatClients)
      : 0;

    // Expense analysis
    const expensesByCategory = budget.filter(b => b.type === "expense").reduce((acc: Record<string,number>, b) => {
      const cat = b.category || "General";
      acc[cat] = (acc[cat] || 0) + Number(b.amount);
      return acc;
    }, {} as Record<string,number>);
    const topExpenseCategory = (Object.entries(expensesByCategory) as [string, number][]).sort((a, b) => b[1] - a[1])[0];
    const avgMonthlyExpenses  = totalExpenses > 0 ? Math.round(totalExpenses / 12) : 0;
    const breakEvenOrders     = avgOrderValue > 0 && avgMonthlyExpenses > 0 ? Math.ceil(avgMonthlyExpenses / avgOrderValue) : 0;

    // Active months (months with income > 0)
    const activeMonths = monthlyData.filter(m => m.income > 0).length;

    // Month-over-month growth trend
    const nonZeroMonths = monthlyData.filter(m => m.income > 0);
    const growthRates = nonZeroMonths.slice(1).map((m, i) => {
      const prev = nonZeroMonths[i];
      return prev.income > 0 ? ((m.income - prev.income) / prev.income) * 100 : 0;
    });
    const avgGrowthRate = growthRates.length > 0 ? Math.round(growthRates.reduce((s, r) => s + r, 0) / growthRates.length) : 0;

    // Highest revenue service
    const topService = serviceBreakdown.length > 0 ? serviceBreakdown.reduce((best, s) => s.revenue > best.revenue ? s : best) : null;

    // Business health score (0–100)
    let healthScore = 40;
    if (profitMargin >= 50) healthScore += 25;
    else if (profitMargin >= 30) healthScore += 15;
    else if (profitMargin >= 10) healthScore += 5;
    else if (totalIncome > 0) healthScore -= 5;
    if (clientRetention >= 30) healthScore += 12;
    else if (clientRetention >= 15) healthScore += 6;
    if (completionRate >= 90) healthScore += 10;
    else if (completionRate >= 70) healthScore += 5;
    if (unpaidRevenue === 0 && totalIncome > 0) healthScore += 8;
    else if (unpaidRevenue > totalIncome * 0.3) healthScore -= 8;
    if (revenueConcentration > 80 && clients.length > 1) healthScore -= 8;
    if (activeMonths >= 8) healthScore += 5;
    healthScore = Math.max(0, Math.min(100, healthScore));

    return {
      totalIncome, totalExpenses, totalProfit, totalOrders, totalRevenue,
      avgOrderValue, revenueGrowth, profitMargin, expenseRatio,
      serviceBreakdown, completedOrders, cancelledOrders, completionRate, unpaidRevenue,
      unpaidOrders: unpaidOrders.length, peakMonth, slowMonth, clientRetention,
      totalClients: clients.length, repeatClients, avgRevenuePerClient, clv,
      topClients, revenueConcentration, expensesByCategory, topExpenseCategory,
      avgMonthlyExpenses, breakEvenOrders, activeMonths, avgGrowthRate,
      topService, healthScore,
    };
  }, [monthlyData, orders, clients, budget, year]);

  // ── Expert panels ────────────────────────────────────────────────────────────
  const economistInsights = useMemo(() => ({
    positioning: [
      metrics.totalIncome === 0 ? {
        icon: AlertCircle, title: "No Revenue Data Yet", priority: "warning" as Priority, horizon: "Immediate" as Horizon,
        text: "Add your first budget income entries and orders to begin seeing economic analysis. The more data you log, the more precise your insights will be.",
        action: "Log at least 3 months of income and expense entries to generate meaningful trend data.",
      } : metrics.totalIncome < 100000 ? {
        icon: TrendingUp, title: "Early-Stage Revenue Position", priority: "warning" as Priority, horizon: "This Quarter" as Horizon,
        text: `Your annual revenue of ${formatRs(metrics.totalIncome)} indicates an early-stage operation. Sri Lanka's photography/videography market has studios generating Rs. 500k–3M annually. Establishing consistent monthly bookings is the top priority at this stage.`,
        action: "Target 3–4 confirmed bookings per month to reach the Rs. 500k annual threshold and cover operational costs.",
      } : metrics.totalIncome < 500000 ? {
        icon: TrendingUp, title: "Growing Revenue Base", priority: "info" as Priority, horizon: "This Quarter" as Horizon,
        text: `Revenue of ${formatRs(metrics.totalIncome)} for the year places you in the growing segment. You are building momentum — the next milestone is consistent monthly income that covers expenses and generates a reliable partner take-home.`,
        action: "Set a monthly revenue target of Rs. 50,000+. Review pricing to increase per-booking value.",
      } : {
        icon: Star, title: "Established Revenue Position", priority: "positive" as Priority, horizon: "Long-Term" as Horizon,
        text: `Revenue of ${formatRs(metrics.totalIncome)} places Vexon Studios in the established tier of Sri Lanka's creative industry. Focus shifts from survival to scaling — expand capacity, hire part-time support, or add a third service stream.`,
        action: "Consider formal business registration if not yet done, and explore studio rental income as a secondary revenue stream.",
      },
      {
        icon: Activity, title: `Profit Margin: ${metrics.profitMargin}%`,
        priority: metrics.profitMargin >= 50 ? "positive" as Priority : metrics.profitMargin >= 25 ? "info" as Priority : metrics.profitMargin > 0 ? "warning" as Priority : "critical" as Priority,
        horizon: "Ongoing" as Horizon,
        text: metrics.totalIncome === 0
          ? "No income recorded. Profit margin will appear once you log budget entries and orders."
          : metrics.profitMargin >= 50
          ? `Exceptional — your ${metrics.profitMargin}% margin far exceeds the creative services industry benchmark of 20–35%. This indicates excellent cost discipline. At this level, a portion of profit should be reinvested into marketing and equipment to sustain growth.`
          : metrics.profitMargin >= 25
          ? `Your ${metrics.profitMargin}% margin is within the healthy industry range of 20–35%. There is room to push toward 40%+ by negotiating recurring costs (editing software, fuel, transport) and raising prices by 10–15% for peak-season bookings.`
          : metrics.profitMargin > 0
          ? `A ${metrics.profitMargin}% margin is below sustainable levels. Identify fixed versus variable expenses. If most costs are equipment/software, that is manageable — if it is fuel and labour, those must be passed on to clients through higher pricing.`
          : `Negative or zero margin means expenses equal or exceed income. This is unsustainable. Conduct an immediate expense audit and freeze non-essential spending until income exceeds expenses.`,
        action: metrics.profitMargin < 30 && metrics.totalIncome > 0 ? `Raise your base package price by Rs. ${Math.round(metrics.avgOrderValue * 0.12).toLocaleString()} (12%) — this alone could add ${formatRs(metrics.totalOrders * metrics.avgOrderValue * 0.12)} to annual profit without increasing workload.` : undefined,
      },
    ],
    risks: [
      {
        icon: AlertTriangle, title: "Revenue Concentration Risk",
        priority: metrics.revenueConcentration > 80 && metrics.totalClients > 3 ? "warning" as Priority : "info" as Priority,
        horizon: "Long-Term" as Horizon,
        text: metrics.totalClients < 3
          ? "Build your client base to at least 10 active clients to properly analyze revenue concentration. Relying on 1–2 clients for all revenue is a high-risk position."
          : metrics.revenueConcentration > 80
          ? `Your top 3 clients represent ${metrics.revenueConcentration}% of total revenue — a high concentration risk. If one client reduces bookings, your revenue drops significantly. This is a structural vulnerability.`
          : `Your top 3 clients represent ${metrics.revenueConcentration}% of revenue — a healthy distribution. Continue acquiring diverse clients across corporate, wedding, and individual segments to maintain this balance.`,
        action: metrics.revenueConcentration > 70 ? "Actively target 3–5 new client segments this quarter — corporate clients are excellent for counter-seasonal volume." : undefined,
      },
      {
        icon: Globe, title: "Seasonal Economic Pattern",
        priority: metrics.slowMonth ? "strategic" as Priority : "info" as Priority,
        horizon: "This Quarter" as Horizon,
        text: metrics.peakMonth && metrics.slowMonth
          ? `${metrics.peakMonth} is your strongest month — revenue peaks align with [wedding/event] season. ${metrics.slowMonth} is your slowest. This seasonality creates cash flow gaps that must be planned for in advance.`
          : metrics.activeMonths < 3
          ? "Too few months of data to identify seasonal patterns. Log at least 6 months of income data to see reliable patterns."
          : `You have active revenue in ${metrics.activeMonths} of 12 months, indicating ${metrics.activeMonths >= 9 ? "good year-round activity" : "significant seasonal downtime"}. Off-season months need targeted client acquisition.`,
        action: `Before your next peak season (${metrics.peakMonth}), ensure equipment is serviced, contracts are ready, and your calendar is pre-booked by at least 50%.`,
      },
    ],
    growth: [
      {
        icon: TrendingUp, title: `Month-over-Month Growth: ${metrics.avgGrowthRate > 0 ? "+" : ""}${metrics.avgGrowthRate}%`,
        priority: metrics.avgGrowthRate > 10 ? "positive" as Priority : metrics.avgGrowthRate >= 0 ? "info" as Priority : "warning" as Priority,
        horizon: "This Quarter" as Horizon,
        text: metrics.activeMonths < 2
          ? "Insufficient months of revenue data to calculate growth trend. Keep logging your monthly income and this metric will populate automatically."
          : metrics.avgGrowthRate > 15
          ? `Strong momentum — ${metrics.avgGrowthRate}% average monthly growth indicates the business is in an expansion phase. This rate is exceptional. Protect it by not overextending capacity — a quality drop will reverse growth faster than anything else.`
          : metrics.avgGrowthRate > 0
          ? `Steady growth of ${metrics.avgGrowthRate}% per month on average. Consistent positive growth is healthy. To accelerate, focus on increasing your average order value rather than just booking volume — same effort, more revenue.`
          : `Growth is flat or negative. Review whether this is seasonal or structural. If bookings are declining, it signals a pricing, marketing, or client satisfaction issue that needs immediate attention.`,
        action: metrics.avgGrowthRate < 5 ? "Run a 30-day targeted campaign — post 3 portfolio pieces per week on social media and offer a referral incentive to existing clients to generate new bookings." : undefined,
      },
    ],
  }), [metrics]);

  const analystInsights = useMemo(() => ({
    operations: [
      {
        icon: BarChart3, title: `Completion Rate: ${metrics.completionRate}%`,
        priority: metrics.completionRate >= 90 ? "positive" as Priority : metrics.completionRate >= 70 ? "warning" as Priority : "critical" as Priority,
        horizon: "Ongoing" as Horizon,
        text: orders.length === 0
          ? "No orders recorded yet. Create your first order to begin tracking completion metrics."
          : metrics.completionRate >= 90
          ? `Outstanding — ${metrics.completedOrders} of ${orders.length} orders completed at a ${metrics.completionRate}% rate. This reflects strong client follow-through and operational reliability. This is a key differentiator in the Sri Lanka market.`
          : metrics.completionRate >= 70
          ? `${metrics.completedOrders} of ${orders.length} orders completed. ${metrics.cancelledOrders > 0 ? `${metrics.cancelledOrders} cancellation(s) are worth investigating` : "Review in-progress orders"} — understanding why orders do not reach completion helps reduce churn.`
          : `A ${metrics.completionRate}% completion rate is below acceptable levels. Investigate whether cancellations stem from client-side, pricing disputes, or scheduling conflicts and address the root cause.`,
        action: metrics.cancelledOrders > 0 ? "Contact clients with cancelled bookings to understand why. Even a brief conversation yields valuable insight for process improvement." : undefined,
      },
      {
        icon: Target, title: `Average Order Value: ${formatRs(metrics.avgOrderValue)}`,
        priority: metrics.avgOrderValue >= 10000 ? "positive" as Priority : metrics.avgOrderValue >= 3000 ? "info" as Priority : metrics.totalOrders > 0 ? "warning" as Priority : "info" as Priority,
        horizon: "This Quarter" as Horizon,
        text: metrics.avgOrderValue === 0
          ? "No confirmed order revenue yet. Set pricing for your packages and create your first paid order."
          : metrics.avgOrderValue >= 15000
          ? `Your average order value of ${formatRs(metrics.avgOrderValue)} is in the premium tier. Most clients are choosing high-value packages — this is excellent for profitability. Protect this by delivering exceptional quality consistently.`
          : metrics.avgOrderValue >= 5000
          ? `An AOV of ${formatRs(metrics.avgOrderValue)} is solid. The next step is introducing add-ons (drone shots, same-day previews, extended editing hours, highlight reels) that can push each booking 20–30% higher without significant additional effort.`
          : `Your average order value of ${formatRs(metrics.avgOrderValue)} suggests clients are booking entry-level packages. Introduce tiered pricing (Silver/Gold/Platinum) to guide clients toward higher-value options and improve revenue per shoot.`,
        action: metrics.avgOrderValue < 10000 && metrics.totalOrders > 0 ? `Creating a "Premium Add-On Package" priced at Rs. ${Math.round(metrics.avgOrderValue * 0.3).toLocaleString()} — if only 30% of clients add it, annual revenue increases by ${formatRs(metrics.totalOrders * metrics.avgOrderValue * 0.09)}.` : undefined,
      },
    ],
    clients: [
      {
        icon: UserCheck, title: `Client Retention: ${metrics.clientRetention}%`,
        priority: metrics.clientRetention >= 30 ? "positive" as Priority : metrics.clientRetention >= 15 ? "info" as Priority : "warning" as Priority,
        horizon: "Long-Term" as Horizon,
        text: metrics.totalClients < 3
          ? "Build your client database to at least 5 clients to generate meaningful retention analysis."
          : metrics.clientRetention >= 40
          ? `${metrics.clientRetention}% of your clients have returned for repeat bookings — exceptional. Repeat clients are 5x cheaper to retain than acquiring new ones. This is your most valuable business asset.`
          : metrics.clientRetention >= 20
          ? `${metrics.repeatClients} of ${metrics.totalClients} clients have booked more than once — a ${metrics.clientRetention}% retention rate. The industry average for creative services is 25–35%. You are near the benchmark. Systematic follow-ups will push this higher.`
          : `Only ${metrics.clientRetention}% of clients have returned. This suggests either a first-time-heavy clientele (e.g., wedding-focused) or a post-booking engagement gap. Post-delivery follow-up systems are essential.`,
        action: "Send a personal follow-up message to every client 30 days after file delivery — ask for a Google review and mention an upcoming promotion. This simple habit significantly increases repeat bookings.",
      },
      {
        icon: Award, title: `Client Lifetime Value: ${metrics.clv > 0 ? formatRs(metrics.clv) : "—"}`,
        priority: metrics.clv >= 20000 ? "positive" as Priority : metrics.clv > 0 ? "info" as Priority : "info" as Priority,
        horizon: "Long-Term" as Horizon,
        text: metrics.clv === 0
          ? "CLV calculates once you have repeat clients. Focus first on delivering exceptional quality to encourage clients to return."
          : `Your repeat clients generate ${formatRs(metrics.clv)} in lifetime value on average — each new client who becomes a loyal patron is worth this much to the business. Investing Rs. 2,000–3,000 in client appreciation (thank-you gifts, loyalty discounts) is justified by this return.`,
        action: metrics.clv > 0 ? "Identify your top 3 highest-CLV clients and offer them an exclusive 'loyalty priority booking' — first access to peak season dates before public availability." : undefined,
      },
    ],
    portfolio: [
      {
        icon: Layers, title: "Service Portfolio Performance",
        priority: metrics.serviceBreakdown.length > 1 ? "info" as Priority : "strategic" as Priority,
        horizon: "This Quarter" as Horizon,
        text: metrics.serviceBreakdown.length === 0
          ? "No service data yet. Create orders and tag them as Photography, Videography, or both to see your service breakdown."
          : metrics.topService
          ? `${metrics.topService.name} generates ${formatRs(metrics.topService.revenue)} — your highest-revenue service. ${metrics.serviceBreakdown.length === 1 ? "You currently offer only one service type. Adding a secondary service (e.g., Videography alongside Photography) increases revenue per client by 60–80%." : `Combined Photo+Video packages command the highest price. Push these in every client proposal as the recommended option.`}`
          : "Review your service mix to identify which generates the most revenue.",
        action: metrics.serviceBreakdown.length === 1 ? "Pilot a combined package for your next 3 bookings and price it at 1.6× your single-service rate to validate client appetite." : "Feature combined packages prominently in your proposal deck — lead with the bundle, not individual services.",
      },
    ],
  }), [metrics, orders]);

  const accountantInsights = useMemo(() => ({
    pl: [
      {
        icon: PiggyBank, title: "Profit & Loss Summary",
        priority: metrics.totalProfit > 0 ? "positive" as Priority : metrics.totalIncome > 0 ? "critical" as Priority : "info" as Priority,
        horizon: "Ongoing" as Horizon,
        text: metrics.totalIncome === 0
          ? "No financial entries yet. Start recording income and expense budget entries to generate your P&L summary."
          : `Gross Income: ${formatRs(metrics.totalIncome)} | Total Expenses: ${formatRs(metrics.totalExpenses)} | Net Profit: ${formatRs(metrics.totalProfit)} (${metrics.profitMargin}% margin). ${metrics.totalProfit > 0 ? "The business is operating profitably." : "Expenses exceed income — immediate action is required to achieve positive cash flow."}`,
        action: metrics.totalProfit < 0 && metrics.totalIncome > 0 ? "Freeze all discretionary spending immediately. List every expense and categorize as essential vs. non-essential. Eliminate the bottom 20% of non-essential costs first." : undefined,
      },
      {
        icon: Calculator, title: `Expense-to-Revenue Ratio: ${metrics.expenseRatio}%`,
        priority: metrics.expenseRatio <= 35 ? "positive" as Priority : metrics.expenseRatio <= 55 ? "warning" as Priority : metrics.totalIncome > 0 ? "critical" as Priority : "info" as Priority,
        horizon: "Ongoing" as Horizon,
        text: metrics.totalIncome === 0
          ? "Record your income and expense entries to calculate your expense ratio."
          : metrics.expenseRatio <= 35
          ? `Excellent cost control — only ${metrics.expenseRatio}% of income goes to expenses. This is below the 40% target for creative studios. You retain ${100 - metrics.expenseRatio}% of every rupee earned.`
          : metrics.expenseRatio <= 55
          ? `${metrics.expenseRatio}% of income is consumed by expenses — above the optimal 35–40% range. Identify which expense categories are growing and whether they scale with income or are fixed.`
          : `At ${metrics.expenseRatio}%, expenses are consuming the majority of your income. This is not sustainable. Every Rs. earned loses more than half to costs — review all expenses immediately.`,
        action: metrics.expenseRatio > 40 && metrics.totalIncome > 0 ? `The top expense category is "${metrics.topExpenseCategory ? metrics.topExpenseCategory[0] : "unrecorded"}". Negotiate, reduce, or eliminate costs in this category first — even a 20% reduction saves ${formatRs(metrics.topExpenseCategory ? metrics.topExpenseCategory[1] * 0.2 : 0)} this year.` : undefined,
      },
    ],
    cashflow: [
      {
        icon: AlertTriangle, title: `Uncollected Revenue: ${formatRs(metrics.unpaidRevenue)}`,
        priority: metrics.unpaidRevenue > 0 ? metrics.unpaidRevenue > metrics.totalIncome * 0.3 ? "critical" as Priority : "warning" as Priority : "positive" as Priority,
        horizon: "Immediate" as Horizon,
        text: metrics.unpaidRevenue === 0 && metrics.totalIncome > 0
          ? "Zero outstanding balances — all bookings are fully paid or deposited. This is exceptional cash flow management and significantly reduces financial risk."
          : metrics.unpaidRevenue === 0
          ? "No uncollected revenue. Log your orders with payment status to track this metric."
          : `Rs. ${metrics.unpaidRevenue.toLocaleString()} is owed across ${metrics.unpaidOrders} order(s). This money is earned but not yet in your hands — it is a real risk, especially if clients delay payment.`,
        action: metrics.unpaidRevenue > 0 ? "Implement a strict payment policy: 50% non-refundable deposit at booking confirmation, 100% balance due before final files are delivered — no exceptions. Update all existing contracts to reflect this." : undefined,
      },
      {
        icon: Briefcase, title: `Monthly Break-Even: ${metrics.breakEvenOrders > 0 ? `${metrics.breakEvenOrders} orders/month` : "—"}`,
        priority: "info" as Priority, horizon: "Ongoing" as Horizon,
        text: metrics.breakEvenOrders === 0
          ? "Break-even analysis will appear once you have recorded both expenses and order revenue. This tells you the minimum bookings needed each month to cover all costs."
          : `You need approximately ${metrics.breakEvenOrders} order(s) per month at your current average price of ${formatRs(metrics.avgOrderValue)} to cover monthly expenses of ${formatRs(metrics.avgMonthlyExpenses)}. Any booking above this number is pure profit.`,
        action: `If you have ${metrics.breakEvenOrders} confirmed bookings for next month, you break even. Every additional booking generates ${formatRs(metrics.avgOrderValue * metrics.profitMargin / 100)} in net profit.`,
      },
    ],
    records: [
      {
        icon: BookOpen, title: "Expense Category Tracking",
        priority: Object.keys(metrics.expensesByCategory).length < 3 ? "warning" as Priority : "info" as Priority,
        horizon: "Ongoing" as Horizon,
        text: Object.keys(metrics.expensesByCategory).length === 0
          ? "No expense categories recorded. Begin categorizing all expenses in the Budget section."
          : `You have ${Object.keys(metrics.expensesByCategory).length} expense categories tracked. ${metrics.topExpenseCategory ? `"${metrics.topExpenseCategory[0]}" is your largest at ${formatRs(metrics.topExpenseCategory[1])}.` : ""} Proper categorization is essential for tax preparation and identifying cost-reduction opportunities.`,
        action: "Tag every budget expense with a specific category: Equipment, Transport, Editing Software, Marketing, Printing, or Miscellaneous. This takes 10 seconds per entry and saves hours at tax time.",
      },
      {
        icon: DollarSign, title: "Partner Profit Sharing (Dilshan & Tharusha)",
        priority: "info" as Priority, horizon: "Ongoing" as Horizon,
        text: `Record all withdrawals by Dilshan and Tharusha in the Budget pocket tracker. At ${metrics.profitMargin}% margin on ${formatRs(metrics.totalIncome)} income, the distributable profit is ${formatRs(metrics.totalProfit)}. A formal 50/50 split would be ${formatRs(metrics.totalProfit / 2)} each. Log every pocket transfer to maintain transparency.`,
        action: "Set a fixed 'draw day' once per month where both partners withdraw an agreed amount. This builds financial discipline and prevents irregular cash flow disruption.",
      },
      {
        icon: ShieldCheck, title: "Records & Tax Readiness",
        priority: "strategic" as Priority, horizon: "Long-Term" as Horizon,
        text: "Your data export feature generates a complete JSON backup of all orders, clients, and budget entries. In Sri Lanka, sole traders and small businesses must maintain income/expense records for 5 years. Your current system meets this requirement if you export monthly.",
        action: "Export your database backup at the end of every month. Store it in Google Drive or an external drive. This takes 30 seconds and protects years of business data.",
      },
    ],
  }), [metrics]);

  const marketerInsights = useMemo(() => ({
    positioning: [
      {
        icon: Star, title: "Your Core Service Identity",
        priority: "strategic" as Priority, horizon: "Long-Term" as Horizon,
        text: metrics.topService
          ? `${metrics.topService.name} is your revenue leader at ${formatRs(metrics.topService.revenue)} — this is your signature offering. Your brand story, portfolio, and social media should lead with your strongest work in this category. Own this niche before expanding.`
          : "Define your primary service. The most profitable studios are known for one thing done exceptionally well — wedding photography, corporate video, or product photography. Niche positioning commands premium pricing.",
        action: "Curate your top 10 portfolio pieces in your lead service category. These should be the first thing a potential client sees on your website, Instagram, and WhatsApp business profile.",
      },
      {
        icon: Target, title: "3-Tier Pricing Architecture",
        priority: "strategic" as Priority, horizon: "This Quarter" as Horizon,
        text: `Currently your average booking is ${formatRs(metrics.avgOrderValue)}. A structured 3-tier approach — Silver (${formatRs(Math.round(metrics.avgOrderValue * 0.7))}) / Gold (${formatRs(Math.round(metrics.avgOrderValue * 1.0))}) / Platinum (${formatRs(Math.round(metrics.avgOrderValue * 1.6))}) — anchors client perception. The Platinum tier makes Gold look like great value, naturally upgrading the average booking.`,
        action: `Design your Platinum package to include everything Gold offers plus: drone footage, highlight reel, same-day preview, and premium print product. Price it at Rs. ${Math.round(metrics.avgOrderValue * 1.6).toLocaleString()} and present it first in every proposal.`,
      },
    ],
    acquisition: [
      {
        icon: Users, title: `Client Referral Engine (${metrics.totalClients} clients in database)`,
        priority: metrics.totalClients >= 5 ? "strategic" as Priority : "info" as Priority,
        horizon: "This Quarter" as Horizon,
        text: metrics.totalClients < 3
          ? "Once you have 5+ clients in your database, a structured referral program becomes your lowest-cost acquisition channel. Start logging clients now."
          : `You have ${metrics.totalClients} clients. If just 20% refer one new client each, that is ${Math.round(metrics.totalClients * 0.2)} new bookings worth ${formatRs(Math.round(metrics.totalClients * 0.2 * metrics.avgOrderValue))} — at near-zero marketing cost. Word-of-mouth is the dominant booking driver in the Sri Lanka photography market.`,
        action: `Message your top 5 clients personally: "If you refer a friend and they book with us, you'll receive Rs. 2,000 off your next session." Track referrals manually in notes for now.`,
      },
      {
        icon: Calendar, title: "Seasonal Booking Calendar",
        priority: "strategic" as Priority, horizon: "This Quarter" as Horizon,
        text: metrics.peakMonth
          ? `Your peak revenue is in ${metrics.peakMonth}. In Sri Lanka, photography demand spikes around the December–February wedding season, April (Avurudu), and December (year-end corporate events). ${metrics.slowMonth ? `Your slowest month (${metrics.slowMonth}) needs a specific campaign to generate bookings.` : ""}`
          : "Map your booking calendar against Sri Lanka's event calendar: December–February (weddings), April (Avurudu functions), June–August (school events/graduations), December (corporate year-ends). Plan promotions 6–8 weeks before each peak.",
        action: metrics.slowMonth
          ? `Launch a "${metrics.slowMonth} Special" campaign 6 weeks before the slow month — offer product photography, corporate headshots, or personal branding sessions targeting business clients who are counter-seasonal to weddings.`
          : "Create a 12-month content calendar with promotional campaigns timed to Sri Lanka's key event seasons.",
      },
    ],
    retention: [
      {
        icon: Megaphone, title: "Post-Delivery Client Experience",
        priority: "strategic" as Priority, horizon: "Ongoing" as Horizon,
        text: "The delivery moment is your most powerful marketing opportunity. A client who receives their photos/videos with a personal message, a preview highlight, and a Google review request is 3× more likely to refer you and book again. Most studios treat delivery as the end — make it the beginning of a long relationship.",
        action: "Create a delivery checklist: (1) Send files, (2) Personal thank-you message, (3) Request Google review with direct link, (4) Follow-up in 30 days. Implement this for every single order.",
      },
      {
        icon: Globe, title: "Digital Presence & Social Proof",
        priority: "info" as Priority, horizon: "Long-Term" as Horizon,
        text: `With ${metrics.completedOrders} completed shoots in your history, you have a substantial portfolio. Each completed shoot should produce at least 3 pieces of social content — a reel, a carousel, and a behind-the-scenes clip. Consistent posting at 3–4× per week on Instagram and Facebook is the most effective organic marketing strategy for photography studios in Sri Lanka.`,
        action: "Allocate 2 hours per week to content creation. Batch-create posts from recent shoots — edit 10 posts in one session and schedule them throughout the week using Meta Business Suite (free).",
      },
      {
        icon: Package, title: "Upsell & Add-On Strategy",
        priority: "strategic" as Priority, horizon: "This Quarter" as Horizon,
        text: `At an average order of ${formatRs(metrics.avgOrderValue)}, a structured add-on menu can increase revenue per booking by 20–40% without additional marketing spend. Popular add-ons in the Sri Lanka market: drone footage (Rs. 5,000–8,000), same-day preview (Rs. 3,000), physical album (Rs. 8,000–15,000), extra editing hour (Rs. 1,500), social media highlight reel (Rs. 4,000).`,
        action: "Add an 'Extras Menu' page to your client proposal. Present it after confirming the base package — not before. Clients who have already said yes to the main booking are far more receptive to add-ons.",
      },
    ],
  }), [metrics]);

  // ── Health score config ──────────────────────────────────────────────────────
  const healthColor = metrics.healthScore >= 70 ? "text-emerald-400" : metrics.healthScore >= 45 ? "text-yellow-400" : "text-red-400";
  const healthLabel = metrics.healthScore >= 70 ? "Strong" : metrics.healthScore >= 45 ? "Developing" : "Needs Attention";
  const healthBarColor = metrics.healthScore >= 70 ? "bg-emerald-500" : metrics.healthScore >= 45 ? "bg-yellow-500" : "bg-red-500";

  if (loading && monthlyData.length === 0) {
    return <div className="text-center p-12 text-muted-foreground animate-pulse">Analysing business data...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Business Insights</h1>
          <p className="text-muted-foreground mt-1">Expert-panel analysis and strategic guidance based on your live data.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[2024, 2025, 2026, 2027].map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => { setRefreshing(true); fetchAll(year); }} disabled={refreshing}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Revenue",    value: formatRs(metrics.totalIncome),   sub: <Trend value={metrics.revenueGrowth} label="vs last month" />, icon: TrendingUp, color: "text-primary" },
          { label: "Net Profit",       value: formatRs(metrics.totalProfit),   sub: <span className="text-xs text-muted-foreground">{metrics.profitMargin}% margin</span>, icon: DollarSign, color: metrics.totalProfit >= 0 ? "text-emerald-400" : "text-red-400" },
          { label: "Total Expenses",   value: formatRs(metrics.totalExpenses), sub: <span className="text-xs text-muted-foreground">{metrics.expenseRatio}% of income</span>, icon: TrendingDown, color: "text-orange-400" },
          { label: "Total Orders",     value: String(metrics.totalOrders),     sub: <span className="text-xs text-muted-foreground">{metrics.completionRate}% completed</span>, icon: Camera, color: "text-blue-400" },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="pt-5">
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-sm text-muted-foreground">{k.label}</div>
                  <div className={`text-2xl font-bold mt-1 ${k.color}`}>{k.value}</div>
                  <div className="mt-1">{k.sub}</div>
                </div>
                <k.icon className={`w-5 h-5 ${k.color} opacity-60`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader><CardTitle className="text-base">Monthly P&amp;L — {year}</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={monthlyData.length ? monthlyData : []} barSize={10}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any) => [`Rs. ${Number(v).toLocaleString()}`, ""]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  <Legend />
                  <Bar dataKey="income"   name="Income"   fill="#f59e0b" radius={[3,3,0,0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[3,3,0,0]} />
                  <Bar dataKey="profit"   name="Profit"   fill="#10b981" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader><CardTitle className="text-base">Service Breakdown</CardTitle></CardHeader>
          <CardContent>
            {metrics.serviceBreakdown.length === 0 ? (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground text-sm">No orders yet</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={metrics.serviceBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} innerRadius={36} paddingAngle={3}>
                      {metrics.serviceBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 mt-2">
                  {metrics.serviceBreakdown.map((s, i) => (
                    <div key={s.name} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                        {s.name}
                      </span>
                      <div className="text-right">
                        <div className="font-medium">{s.value} orders ({pct(s.value, orders.length)}%)</div>
                        <div className="text-xs text-muted-foreground">{formatRs(s.revenue)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Revenue trend */}
      <Card>
        <CardHeader><CardTitle className="text-base">Revenue & Orders Trend — {year}</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={monthlyData.length ? monthlyData : []}>
              <defs>
                <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: any, n: string) => [`Rs. ${Number(v).toLocaleString()}`, n]} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 }} />
              <Legend />
              <Area type="monotone" dataKey="income"   name="Income"  stroke="#f59e0b" fill="url(#incomeGrad)" strokeWidth={2} />
              <Area type="monotone" dataKey="profit"   name="Profit"  stroke="#10b981" fill="url(#profitGrad)"  strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Extended metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Avg Order",        value: formatRs(metrics.avgOrderValue) },
          { label: "Clients",          value: String(metrics.totalClients) },
          { label: "Uncollected",      value: formatRs(metrics.unpaidRevenue) },
          { label: "Retention Rate",   value: `${metrics.clientRetention}%` },
          { label: "Repeat Client CLV", value: metrics.clv > 0 ? formatRs(metrics.clv) : "—" },
          { label: "Rev/Client",       value: metrics.avgRevenuePerClient > 0 ? formatRs(metrics.avgRevenuePerClient) : "—" },
        ].map((s) => (
          <div key={s.label} className="bg-card border rounded-lg p-3 text-center">
            <div className="text-xs text-muted-foreground uppercase tracking-wider leading-tight">{s.label}</div>
            <div className="text-lg font-bold mt-1 text-primary">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Business Health Score + Expert Panel */}
      <div>
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <Badge className="bg-primary/15 text-primary border-primary/30 px-3 py-1 text-xs font-semibold">Expert Consultant Panel</Badge>
          <span className="text-xs text-muted-foreground">Fully automated — updated from your live orders, clients, and budget data</span>
        </div>

        {/* Health score card */}
        <Card className="mb-4">
          <CardContent className="py-4">
            <div className="flex items-center justify-between gap-6 flex-wrap">
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Business Health Score</div>
                <div className="flex items-center gap-3">
                  <span className={`text-4xl font-black ${healthColor}`}>{metrics.healthScore}</span>
                  <span className="text-muted-foreground text-sm">/ 100</span>
                  <Badge className={`${metrics.healthScore >= 70 ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : metrics.healthScore >= 45 ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/30" : "bg-red-500/15 text-red-400 border-red-500/30"} border`}>{healthLabel}</Badge>
                </div>
              </div>
              <div className="flex-1 min-w-48 space-y-1.5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Overall health</span><span>{metrics.healthScore}%</span>
                </div>
                <div className="h-3 rounded-full bg-muted overflow-hidden">
                  <div className={`h-full rounded-full transition-all duration-700 ${healthBarColor}`} style={{ width: `${metrics.healthScore}%` }} />
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Based on: profit margin, retention, completion rate, cash collection, diversification</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="economist">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="economist" className="text-xs sm:text-sm"><span className="hidden sm:inline">Economist</span><span className="sm:hidden">Economy</span></TabsTrigger>
            <TabsTrigger value="analyst"   className="text-xs sm:text-sm"><span className="hidden sm:inline">Analyst</span><span className="sm:hidden">Ops</span></TabsTrigger>
            <TabsTrigger value="accountant"className="text-xs sm:text-sm"><span className="hidden sm:inline">Accountant</span><span className="sm:hidden">Finance</span></TabsTrigger>
            <TabsTrigger value="marketer"  className="text-xs sm:text-sm"><span className="hidden sm:inline">Marketer</span><span className="sm:hidden">Market</span></TabsTrigger>
          </TabsList>

          {/* ECONOMIST */}
          <TabsContent value="economist" className="mt-4 space-y-1">
            <p className="text-xs text-muted-foreground italic mb-3">Analysing revenue sustainability, profitability benchmarks, economic risk, and growth trajectory.</p>
            <SectionLabel title="Market Position" desc="Where Vexon Studios stands in the current market" />
            {economistInsights.positioning.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Risk Assessment" desc="Economic vulnerabilities and structural risks" />
            {economistInsights.risks.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Growth Trajectory" desc="Momentum and forward projections" />
            {economistInsights.growth.map((ins, i) => <InsightCard key={i} {...ins} />)}
          </TabsContent>

          {/* ANALYST */}
          <TabsContent value="analyst" className="mt-4 space-y-1">
            <p className="text-xs text-muted-foreground italic mb-3">Evaluating operational performance, order quality, client value, and portfolio efficiency.</p>
            <SectionLabel title="Operations" desc="Completion quality and order value metrics" />
            {analystInsights.operations.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Client Intelligence" desc="Retention, lifetime value, and client behaviour" />
            {analystInsights.clients.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Service Portfolio" desc="What you offer vs. what drives revenue" />
            {analystInsights.portfolio.map((ins, i) => <InsightCard key={i} {...ins} />)}
          </TabsContent>

          {/* ACCOUNTANT */}
          <TabsContent value="accountant" className="mt-4 space-y-1">
            <p className="text-xs text-muted-foreground italic mb-3">Reviewing P&amp;L health, expense control, cash collection, break-even, and financial records.</p>
            <SectionLabel title="Profit & Loss" desc="Income, expenses, and margin analysis" />
            {accountantInsights.pl.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Cash Flow" desc="Receivables, break-even, and liquidity" />
            {accountantInsights.cashflow.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Records & Compliance" desc="Categorisation, partner accounts, and tax readiness" />
            {accountantInsights.records.map((ins, i) => <InsightCard key={i} {...ins} />)}
          </TabsContent>

          {/* MARKETER */}
          <TabsContent value="marketer" className="mt-4 space-y-1">
            <p className="text-xs text-muted-foreground italic mb-3">Brand positioning, pricing architecture, client acquisition, retention, and growth campaigns.</p>
            <SectionLabel title="Brand & Pricing" desc="How Vexon is positioned and how to increase ticket size" />
            {marketerInsights.positioning.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Client Acquisition" desc="Referrals, seasonal campaigns, and new channels" />
            {marketerInsights.acquisition.map((ins, i) => <InsightCard key={i} {...ins} />)}
            <SectionLabel title="Retention & Upsell" desc="Post-delivery experience, digital presence, and add-ons" />
            {marketerInsights.retention.map((ins, i) => <InsightCard key={i} {...ins} />)}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
