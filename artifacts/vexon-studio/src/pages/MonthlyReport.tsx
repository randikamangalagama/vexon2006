import { useState } from "react";
import { useGetMonthlyReport, getGetMonthlyReportQueryKey, useGenerateMonthlyReport } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, getDaysInMonth } from "date-fns";
import { Download, FileBarChart, RefreshCw, TrendingUp, TrendingDown, DollarSign, Users, ShoppingBag, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { printHtml } from "@/lib/print";

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString()}`;

type PocketItem = { allocated: number; balance: number; totalExpenses?: number };
type ReportData = {
  year: number; month: number; monthName: string; generatedAt: string;
  studioSettings: { name: string; phone: string; email: string; address: string; logo?: string };
  summary: {
    totalIncome: number; totalExpenses: number; netProfit: number;
    totalOrders: number; completedOrders: number; newClients: number;
  };
  pocketBreakdown: {
    splits: { savings: number; equipment: number; expenses: number; profit: number };
    pockets: { savings: PocketItem; equipment: PocketItem; expenses: PocketItem; profit: PocketItem };
    partnerShares: { id: number; name: string; profitSharePercentage: number; share: number }[];
  };
  orders: any[];
  budgetEntries: any[];
  expenseByCategory: { category: string; amount: number }[];
  incomeByCategory: { category: string; amount: number }[];
};

function printReport(report: ReportData, year: number) {
  const s = report.studioSettings ?? { name: "Vexon Studio", phone: "", email: "", address: "", logo: undefined };
  const { pocketBreakdown: pb, summary } = report;
  const pocketConfig = [
    { key: "savings",   label: "Savings",   color: "#059669", bg: "#ecfdf5" },
    { key: "equipment", label: "Equipment", color: "#d97706", bg: "#fffbeb" },
    { key: "expenses",  label: "Expenses",  color: "#7c3aed", bg: "#f5f3ff" },
    { key: "profit",    label: "Partners Pool", color: "#e11d48", bg: "#fff1f2" },
  ] as const;

  const html = `<!DOCTYPE html>
<html><head><title>${s.name} — ${report.monthName} Financial Report</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #111; background: white; font-size: 12px; }
  .page { max-width: 960px; margin: 0 auto; padding: 48px 56px; }

  /* HEADER */
  .report-header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 24px; border-bottom: 3px solid #0f172a; margin-bottom: 28px; }
  .studio-brand { }
  .studio-name { font-size: 26px; font-weight: 900; text-transform: uppercase; letter-spacing: -0.5px; color: #0f172a; }
  .studio-meta { margin-top: 6px; font-size: 11px; color: #64748b; line-height: 1.6; }
  .report-title-block { text-align: right; }
  .report-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #94a3b8; }
  .report-month { font-size: 22px; font-weight: 900; color: #0f172a; margin-top: 4px; }
  .report-generated { font-size: 10px; color: #94a3b8; margin-top: 4px; }

  /* SECTION HEADINGS */
  .section-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; color: #64748b; margin-bottom: 10px; margin-top: 28px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; }

  /* KPI GRID */
  .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 4px; }
  .kpi-card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; }
  .kpi-card.income { border-color: #bbf7d0; background: #f0fdf4; }
  .kpi-card.expense { border-color: #fecaca; background: #fef2f2; }
  .kpi-card.profit-positive { border-color: #bae6fd; background: #f0f9ff; }
  .kpi-card.profit-negative { border-color: #fed7aa; background: #fff7ed; }
  .kpi-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #94a3b8; margin-bottom: 5px; }
  .kpi-value { font-size: 20px; font-weight: 800; }
  .kpi-value.green { color: #059669; }
  .kpi-value.red { color: #dc2626; }
  .kpi-value.blue { color: #0284c7; }
  .kpi-value.amber { color: #d97706; }
  .kpi-value.neutral { color: #0f172a; }

  /* POCKET GRID */
  .pocket-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .pocket-card { border-radius: 10px; padding: 12px 16px; border: 1px solid #e2e8f0; }
  .pocket-label { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 5px; }
  .pocket-pct { font-size: 11px; font-weight: 700; }
  .pocket-balance { font-size: 17px; font-weight: 800; margin-top: 4px; }
  .pocket-alloc { font-size: 9px; color: #94a3b8; margin-top: 3px; }

  /* PARTNER TABLE */
  .partner-grid { display: grid; gap: 8px; }
  .partner-row { display: flex; align-items: center; justify-content: space-between; background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 10px 14px; }
  .partner-name { font-weight: 700; font-size: 13px; color: #0f172a; }
  .partner-pct { font-size: 11px; color: #e11d48; font-weight: 600; }
  .partner-share { font-size: 16px; font-weight: 800; color: #e11d48; }

  /* TABLES */
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  thead tr { background: #f8fafc; }
  th { text-align: left; padding: 8px 10px; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8; font-weight: 700; border-bottom: 1px solid #e2e8f0; }
  td { padding: 9px 10px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: #fafafa; }
  .mono { font-family: 'Courier New', monospace; }
  .text-right { text-align: right; }
  .text-center { text-align: center; }
  .fw-bold { font-weight: 700; }
  .text-green { color: #059669; }
  .text-red { color: #dc2626; }
  .text-muted { color: #94a3b8; }
  .status-pill { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
  .status-completed { background: #dcfce7; color: #15803d; }
  .status-confirmed { background: #dbeafe; color: #1d4ed8; }
  .status-pending { background: #fef9c3; color: #854d0e; }
  .status-other { background: #f1f5f9; color: #64748b; }

  /* CATEGORY BARS */
  .cat-row { display: flex; align-items: center; gap: 10px; margin-bottom: 7px; }
  .cat-label { width: 120px; font-size: 10px; color: #475569; flex-shrink: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cat-bar-bg { flex: 1; background: #f1f5f9; border-radius: 4px; height: 6px; }
  .cat-bar { height: 6px; border-radius: 4px; }
  .cat-amount { width: 80px; text-align: right; font-size: 10px; font-weight: 700; color: #0f172a; flex-shrink: 0; }

  /* SUMMARY ROW */
  .summary-row { display: flex; gap: 24px; flex-wrap: wrap; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; margin-top: 16px; }
  .summary-item { }
  .summary-item .label { font-size: 9px; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; font-weight: 700; }
  .summary-item .value { font-size: 14px; font-weight: 800; color: #0f172a; margin-top: 2px; }

  /* FOOTER */
  .footer { margin-top: 48px; padding-top: 14px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
  .footer-left { font-size: 10px; color: #94a3b8; }
  .footer-right { font-size: 10px; color: #94a3b8; font-weight: 600; }
  .confidential { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; padding: 2px 8px; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #94a3b8; }

  @media print { .page { padding: 30px; } }
</style></head><body><div class="page">

  <!-- HEADER -->
  <div class="report-header">
    <div class="studio-brand" style="display:flex;align-items:flex-start;gap:16px;">
      ${s.logo ? `<img src="${s.logo}" alt="Logo" style="max-height:56px;max-width:120px;object-fit:contain;margin-top:2px;" />` : ''}
      <div>
        <div class="studio-name">${s.name}</div>
        <div class="studio-meta">
          ${s.address ? s.address + '<br>' : ''}
          ${s.phone ? 'Tel: ' + s.phone : ''}${s.phone && s.email ? ' &nbsp;·&nbsp; ' : ''}${s.email ? 'Email: ' + s.email : ''}
        </div>
      </div>
    </div>
    <div class="report-title-block">
      <div class="report-label">Monthly Financial Report</div>
      <div class="report-month">${report.monthName}</div>
      <div class="report-generated">Generated: ${format(new Date(), "MMMM d, yyyy 'at' h:mm a")}</div>
    </div>
  </div>

  <!-- KPI SUMMARY -->
  <div class="section-title">Financial Summary</div>
  <div class="kpi-grid">
    <div class="kpi-card income">
      <div class="kpi-label">Total Income</div>
      <div class="kpi-value green">${rs(summary.totalIncome)}</div>
    </div>
    <div class="kpi-card expense">
      <div class="kpi-label">Total Expenses</div>
      <div class="kpi-value red">${rs(summary.totalExpenses)}</div>
    </div>
    <div class="kpi-card ${summary.netProfit >= 0 ? 'profit-positive' : 'profit-negative'}">
      <div class="kpi-label">Net Profit</div>
      <div class="kpi-value ${summary.netProfit >= 0 ? 'blue' : 'amber'}">${rs(summary.netProfit)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Total Orders</div>
      <div class="kpi-value neutral">${summary.totalOrders}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Completed</div>
      <div class="kpi-value green">${summary.completedOrders}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">New Clients</div>
      <div class="kpi-value neutral">${summary.newClients}</div>
    </div>
  </div>

  <!-- 4-POCKET BREAKDOWN -->
  <div class="section-title">Fund Pocket Allocation</div>
  <div class="pocket-grid">
    ${pocketConfig.map((p) => {
      const pkt = pb.pockets[p.key];
      const pct = pb.splits[p.key];
      const isExpenses = p.key === "expenses";
      const balance = pkt?.balance ?? 0;
      const allocated = pkt?.allocated ?? 0;
      return `<div class="pocket-card" style="background:${p.bg};border-color:${p.color}33">
        <div class="pocket-label" style="color:${p.color}">${p.label}</div>
        <div class="pocket-pct" style="color:${p.color}">${pct}% of income</div>
        <div class="pocket-balance" style="color:${balance < 0 ? '#dc2626' : p.color}">${balance < 0 ? '−' : ''}${rs(Math.abs(balance))}</div>
        <div class="pocket-alloc">Allocated: ${rs(allocated)}${isExpenses && pkt?.totalExpenses ? ` · Spent: ${rs(pkt.totalExpenses)}` : ''}</div>
      </div>`;
    }).join('')}
  </div>

  <!-- PARTNER SHARES -->
  ${pb.partnerShares.length > 0 ? `
  <div class="section-title">Partner Profit Distribution · Pool: ${rs(pb.pockets.profit?.balance ?? 0)}</div>
  <div class="partner-grid">
    ${pb.partnerShares.map((p) => `
    <div class="partner-row">
      <div>
        <div class="partner-name">${p.name}</div>
        <div class="partner-pct">${p.profitSharePercentage}% profit share</div>
      </div>
      <div class="partner-share">${rs(p.share)}</div>
    </div>`).join('')}
  </div>` : ''}

  <!-- ORDERS -->
  ${report.orders.length > 0 ? `
  <div class="section-title">Orders This Month (${report.orders.length})</div>
  <table>
    <thead><tr>
      <th>Code</th><th>Client</th><th>Service</th><th>Event Date</th>
      <th class="text-center">Status</th><th class="text-right">Amount</th><th class="text-right">Balance Due</th>
    </tr></thead>
    <tbody>
    ${report.orders.map((o: any) => {
      const statusClass = o.status === 'completed' || o.status === 'fully_completed' ? 'status-completed' : o.status === 'confirmed' ? 'status-confirmed' : o.status === 'pending' ? 'status-pending' : 'status-other';
      const statusLabel = o.status.replace(/_/g, ' ');
      const balDue = o.amount - (o.depositPaid || 0);
      return `<tr>
        <td class="mono fw-bold">${o.orderCode}</td>
        <td class="fw-bold">${o.clientName}</td>
        <td>${o.subType || o.serviceType || ''}</td>
        <td class="text-muted">${format(new Date(o.eventDate), 'MMM d, yyyy')}</td>
        <td class="text-center"><span class="status-pill ${statusClass}">${statusLabel}</span></td>
        <td class="text-right fw-bold">${rs(o.amount)}</td>
        <td class="text-right ${balDue > 0 ? 'text-red' : 'text-green'}">${balDue > 0 ? rs(balDue) : 'Paid'}</td>
      </tr>`;
    }).join('')}
    </tbody>
  </table>
  <div class="summary-row">
    <div class="summary-item"><div class="label">Total Order Value</div><div class="value">${rs(report.orders.reduce((s: number, o: any) => s + o.amount, 0))}</div></div>
    <div class="summary-item"><div class="label">Deposits Collected</div><div class="value">${rs(report.orders.reduce((s: number, o: any) => s + (o.depositPaid || 0), 0))}</div></div>
    <div class="summary-item"><div class="label">Balance Outstanding</div><div class="value text-red">${rs(report.orders.reduce((s: number, o: any) => s + Math.max(0, o.amount - (o.depositPaid || 0)), 0))}</div></div>
  </div>` : ''}

  <!-- EXPENSES BREAKDOWN -->
  ${report.expenseByCategory.length > 0 ? `
  <div class="section-title">Expense Breakdown by Category · Total: ${rs(summary.totalExpenses)}</div>
  ${report.expenseByCategory.map((e: any) => {
    const pct = summary.totalExpenses > 0 ? (e.amount / summary.totalExpenses) * 100 : 0;
    return `<div class="cat-row">
      <div class="cat-label">${e.category}</div>
      <div class="cat-bar-bg"><div class="cat-bar" style="width:${pct}%;background:#7c3aed55"></div></div>
      <div class="cat-amount">${rs(e.amount)}</div>
    </div>`;
  }).join('')}` : ''}

  <!-- INCOME BREAKDOWN -->
  ${report.incomeByCategory.length > 0 ? `
  <div class="section-title">Income Breakdown by Category · Total: ${rs(summary.totalIncome)}</div>
  ${report.incomeByCategory.map((e: any) => {
    const pct = summary.totalIncome > 0 ? (e.amount / summary.totalIncome) * 100 : 0;
    return `<div class="cat-row">
      <div class="cat-label">${e.category}</div>
      <div class="cat-bar-bg"><div class="cat-bar" style="width:${pct}%;background:#05966955"></div></div>
      <div class="cat-amount text-green">${rs(e.amount)}</div>
    </div>`;
  }).join('')}` : ''}

  <!-- TRANSACTIONS -->
  ${report.budgetEntries.length > 0 ? `
  <div class="section-title">All Transactions (${report.budgetEntries.length})</div>
  <table>
    <thead><tr>
      <th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Mode</th><th class="text-right">Amount</th>
    </tr></thead>
    <tbody>
    ${report.budgetEntries.map((e: any) => `
    <tr>
      <td class="text-muted">${format(new Date(e.date), 'MMM d')}</td>
      <td><span class="status-pill ${e.type === 'income' ? 'status-completed' : 'status-pending'}">${e.type.toUpperCase()}</span></td>
      <td>${e.category}</td>
      <td>${e.description}</td>
      <td class="text-muted">${(e.paymentMode || '').replace(/_/g, ' ')}</td>
      <td class="text-right fw-bold ${e.type === 'income' ? 'text-green' : 'text-red'}">${e.type === 'income' ? '+' : '−'}${rs(e.amount)}</td>
    </tr>`).join('')}
    </tbody>
  </table>` : ''}

  <!-- FOOTER -->
  <div class="footer">
    <div class="footer-left">${s.name} · ${s.address || ''} · ${s.phone || ''}</div>
    <div class="footer-right"><span class="confidential">Confidential</span></div>
  </div>

</div><script>window.print();</script></body></html>`;

  printHtml(html, `${report.monthName.replace(/\s+/g, "-")}-Report.html`);
}

export default function MonthlyReport() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const { toast } = useToast();
  const isLastDay = now.getDate() === getDaysInMonth(now);

  const { data: report, refetch, isLoading } = useGetMonthlyReport(
    year, month,
    { query: { queryKey: getGetMonthlyReportQueryKey(year, month) } }
  );
  const r = report as unknown as ReportData | undefined;

  const generate = useGenerateMonthlyReport();
  const handleGenerate = () => {
    generate.mutate({ year, month }, {
      onSuccess: () => { toast({ title: "Report generated" }); refetch(); },
      onError: () => toast({ title: "Failed to generate", variant: "destructive" }),
    });
  };

  const pb = r?.pocketBreakdown;
  const pocketConfig = [
    { key: "savings"  as const, label: "Savings",        color: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-950/30", badge: "bg-emerald-900/50 text-emerald-300" },
    { key: "equipment" as const, label: "Equipment",      color: "text-orange-400",  border: "border-orange-500/20",  bg: "bg-orange-950/30",  badge: "bg-orange-900/50 text-orange-300"  },
    { key: "expenses" as const, label: "Expenses",        color: "text-violet-400",  border: "border-violet-500/20",  bg: "bg-violet-950/30",  badge: "bg-violet-900/50 text-violet-300"  },
    { key: "profit"   as const, label: "Partners Pool",   color: "text-rose-400",    border: "border-rose-500/20",    bg: "bg-rose-950/30",    badge: "bg-rose-900/50 text-rose-300"      },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold">Monthly Report</h1>
          <p className="text-muted-foreground mt-1">Professional financial summary with fund pocket breakdown.</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
            <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
            <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i} value={(i + 1).toString()}>{m}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
            <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
            <SelectContent>{[2024, 2025, 2026, 2027].map((y) => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" onClick={handleGenerate} disabled={generate.isPending}>
            <RefreshCw className={`w-4 h-4 mr-2 ${generate.isPending ? "animate-spin" : ""}`} />Generate
          </Button>
          {r && (
            <Button onClick={() => printReport(r, year)} className="bg-primary">
              <Download className="w-4 h-4 mr-2" />Export PDF
            </Button>
          )}
        </div>
      </div>

      {isLastDay && (
        <div className="bg-primary/10 border border-primary/30 rounded-xl p-4 flex items-center gap-3">
          <FileBarChart className="w-5 h-5 text-primary" />
          <div>
            <div className="font-semibold text-primary">End of Month</div>
            <div className="text-sm text-muted-foreground">Today is the last day of the month. Generate and save your report.</div>
          </div>
          <Button size="sm" className="ml-auto" onClick={handleGenerate}>Generate Now</Button>
        </div>
      )}

      {isLoading ? (
        <div className="text-center py-16 text-muted-foreground animate-pulse">Loading report...</div>
      ) : !r ? (
        <div className="text-center py-16 text-muted-foreground">
          <FileBarChart className="w-12 h-12 mx-auto mb-4 opacity-20" />
          <p>No report data yet. Click "Generate" to build the report for {MONTHS[month - 1]} {year}.</p>
        </div>
      ) : (
        <>
          {/* Studio branding bar */}
          {r.studioSettings && (
            <div className="bg-slate-900 border border-slate-700/50 rounded-xl px-4 py-3 flex items-center justify-between flex-wrap gap-2">
              <span className="font-black text-white text-base tracking-tight">{r.studioSettings.name}</span>
              <div className="flex items-center gap-4 text-xs text-slate-400">
                {r.studioSettings.address && <span>{r.studioSettings.address}</span>}
                {r.studioSettings.phone && <span>{r.studioSettings.phone}</span>}
                {r.studioSettings.email && <span>{r.studioSettings.email}</span>}
              </div>
            </div>
          )}

          {/* KPI Summary */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              { label: "Total Income",    value: rs(r.summary.totalIncome),    icon: TrendingUp,    cls: "text-emerald-400", border: "border-emerald-500/20" },
              { label: "Total Expenses",  value: rs(r.summary.totalExpenses),  icon: TrendingDown,  cls: "text-red-400",     border: "border-red-500/20"     },
              { label: "Net Profit",      value: rs(r.summary.netProfit),      icon: DollarSign,    cls: r.summary.netProfit >= 0 ? "text-blue-400" : "text-amber-400", border: r.summary.netProfit >= 0 ? "border-blue-500/20" : "border-amber-500/20" },
              { label: "Total Orders",    value: String(r.summary.totalOrders),   icon: ShoppingBag,   cls: "text-white",       border: "border-slate-700" },
              { label: "Completed",       value: String(r.summary.completedOrders), icon: CheckCircle, cls: "text-emerald-400", border: "border-emerald-500/20" },
              { label: "New Clients",     value: String(r.summary.newClients),  icon: Users,         cls: "text-white",       border: "border-slate-700" },
            ].map(({ label, value, icon: Icon, cls, border }) => (
              <Card key={label} className={`${border} bg-slate-900/50`}>
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-slate-400 font-medium">{label}</div>
                    <Icon className={`w-4 h-4 ${cls} opacity-60`} />
                  </div>
                  <div className={`text-2xl font-black tabular-nums ${cls}`}>{value}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Fund Pocket Breakdown */}
          {pb && (
            <Card className="bg-slate-900/50 border-slate-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  Fund Pocket Allocation
                  <Badge variant="outline" className="text-[10px] ml-2 border-slate-600 text-slate-400">
                    {MONTHS[month - 1]} {year}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {pocketConfig.map(({ key, label, color, border, bg, badge }) => {
                    const pkt = pb.pockets[key];
                    const pct = pb.splits[key];
                    const balance = pkt?.balance ?? 0;
                    const allocated = pkt?.allocated ?? 0;
                    const isExpenses = key === "expenses";
                    const deducted = isExpenses ? (pkt?.totalExpenses ?? 0) : 0;
                    return (
                      <div key={key} className={`${bg} border ${border} rounded-xl p-4`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className={`text-[11px] font-black uppercase tracking-widest ${color}`}>{label}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge}`}>{pct}%</span>
                        </div>
                        <p className={`text-[24px] font-black tabular-nums leading-none ${balance < 0 ? "text-red-400" : "text-white"}`}>
                          {balance < 0 ? "−" : ""}{rs(Math.abs(balance))}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {isExpenses && deducted > 0
                            ? `${rs(allocated)} allocated · ${rs(deducted)} spent`
                            : `${rs(allocated)} allocated`}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Partner shares */}
                {pb.partnerShares.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-rose-400 mb-2">
                      Partner Shares · Pool: {rs(pb.pockets.profit?.balance ?? 0)}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {pb.partnerShares.map((p) => (
                        <div key={p.id} className="bg-rose-950/20 border border-rose-500/20 rounded-xl p-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-rose-900/60 border border-rose-700/40 flex items-center justify-center font-black text-rose-300 text-xs">
                              {p.name[0].toUpperCase()}
                            </div>
                            <div>
                              <p className="font-bold text-white text-sm">{p.name}</p>
                              <p className="text-[10px] text-rose-400">{p.profitSharePercentage}% profit share</p>
                            </div>
                          </div>
                          <p className="text-lg font-black text-white tabular-nums">{rs(p.share)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Orders */}
          <Card className="bg-slate-900/50 border-slate-700/50">
            <CardHeader className="pb-3"><CardTitle className="text-base">Orders · {r.orders.length} total</CardTitle></CardHeader>
            <CardContent>
              {r.orders.length === 0 ? <p className="text-slate-500 text-sm py-4">No orders this period.</p> : (
                <div className="divide-y divide-slate-800">
                  {r.orders.map((o: any) => (
                    <div key={o.id} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-bold text-white text-sm">{o.clientName}</div>
                        <div className="text-xs text-slate-500 mt-0.5 font-mono">{o.orderCode} · {o.subType || o.serviceType} · {format(new Date(o.eventDate), "MMM d")}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-white tabular-nums">{rs(o.amount)}</div>
                        <div className="text-[10px] text-slate-500 capitalize mt-0.5">{o.status.replace(/_/g, " ")}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Expense breakdown */}
          {r.expenseByCategory.length > 0 && (
            <Card className="bg-slate-900/50 border-slate-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Expense Breakdown · {rs(r.summary.totalExpenses)}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {r.expenseByCategory.map((e: any) => {
                    const pct = r.summary.totalExpenses > 0 ? (e.amount / r.summary.totalExpenses) * 100 : 0;
                    return (
                      <div key={e.category} className="flex items-center gap-3">
                        <div className="w-32 shrink-0 text-xs text-slate-400 truncate">{e.category}</div>
                        <div className="flex-1 bg-slate-800 rounded-full h-1.5">
                          <div className="bg-violet-500 h-1.5 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="w-24 text-right text-xs font-bold text-white tabular-nums shrink-0">{rs(e.amount)}</div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Transactions */}
          <Card className="bg-slate-900/50 border-slate-700/50">
            <CardHeader className="pb-3"><CardTitle className="text-base">Transactions · {r.budgetEntries.length} total</CardTitle></CardHeader>
            <CardContent>
              {r.budgetEntries.length === 0 ? <p className="text-slate-500 text-sm py-4">No transactions this period.</p> : (
                <div className="divide-y divide-slate-800">
                  {r.budgetEntries.map((e: any, i: number) => (
                    <div key={i} className="flex items-center justify-between py-3">
                      <div>
                        <div className="font-medium text-sm text-white">{e.description}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{e.category} · {format(new Date(e.date), "MMM d")} · {e.paymentMode?.replace(/_/g, " ")}</div>
                      </div>
                      <div className={`font-black tabular-nums ${e.type === "income" ? "text-emerald-400" : "text-red-400"}`}>
                        {e.type === "income" ? "+" : "−"}{rs(e.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
