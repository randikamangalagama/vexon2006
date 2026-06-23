import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { printHtml } from "@/lib/print";

// ─── Constants ────────────────────────────────────────────────────────────────
const BASE = "/api";

const EXPENSE_CATEGORIES = [
  "Transport",
  "Food & Beverage",
  "Utilities / Electricity",
  "Maintenance",
  "Other",
];
const rs = (n: number) =>
  `Rs. ${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

// The 4 allocated fund pockets (no cash/bank holding — those are metadata only)
const POCKET_KEYS = ["savings", "equipment", "expenses", "profit"] as const;
type PocketKey = typeof POCKET_KEYS[number];

const POCKET_META: Record<PocketKey, {
  label: string; sublabel: string;
  stripe: string; textColor: string; badgeBg: string; borderColor: string; ringColor: string;
}> = {
  savings:   { label: "Savings Account",       sublabel: "Long-term reserves",         stripe: "bg-emerald-500", textColor: "text-emerald-400", badgeBg: "bg-emerald-500/20 text-emerald-300", borderColor: "border-emerald-500/30", ringColor: "ring-emerald-500/20" },
  equipment: { label: "Equipment & Emergency", sublabel: "Equipment & reserve fund",    stripe: "bg-orange-500",  textColor: "text-orange-400",  badgeBg: "bg-orange-500/20 text-orange-300",  borderColor: "border-orange-500/30",  ringColor: "ring-orange-500/20"  },
  expenses:  { label: "Expenses Cash",         sublabel: "Main Cash · Operational",    stripe: "bg-violet-500",  textColor: "text-violet-400",  badgeBg: "bg-violet-500/20 text-violet-300",  borderColor: "border-violet-500/30",  ringColor: "ring-violet-500/20"  },
  profit:    { label: "Partners Pool",         sublabel: "Partners' profit split",     stripe: "bg-rose-500",    textColor: "text-rose-400",    badgeBg: "bg-rose-500/20 text-rose-300",      borderColor: "border-rose-500/30",    ringColor: "ring-rose-500/20"    },
};

const ACCOUNT_LABEL: Record<string, string> = {
  savings: "Savings Account", equipment: "Equipment & Emergency",
  expenses: "Expenses Cash", profit: "Partners Pool",
  cash: "Cash", bank: "Bank",
  profit_dilshan: "Dilshan (Withdrawal)", profit_tharusha: "Tharusha (Withdrawal)",
};

// ─── Types ────────────────────────────────────────────────────────────────────
type Movement = {
  id: number; fromAccount: string | null; toAccount: string | null;
  amount: number; description: string; movementType: string; status: string;
  paymentRefId: number | null; date: string; createdAt: string;
};
type PaymentWithSplits = Movement & { splits: Movement[] };
type Balances = {
  savings: number; equipment: number; expenses: number; profit: number;
  profitCredited: number; dilshanWithdrawn: number; tharushaWithdrawn: number;
  monthlyReceived: number;
};
type Settings = Record<string, string>;
type BudgetEntry = {
  id: number; type: string; amount: number; category: string;
  description: string; date: string; paymentMode?: string;
};
type PocketData = {
  id: number; name: string; profitSharePercentage: number;
  totalReceived: number; profitShare: number; pendingReceivable: number;
};
type PocketDetail = { allocated: number; balance: number; totalExpenses?: number };
type AccountsData = {
  totalIncome: number; totalExpenses: number;
  splits: { savings: number; equipment: number; expenses: number; profit: number };
  pockets: { savings: PocketDetail; equipment: PocketDetail; expenses: PocketDetail; profit: PocketDetail };
  partners: { id: number; name: string; profitSharePercentage: number; share: number }[];
  expenseByCategory: { category: string; amount: number }[];
};

// ─── Main Component ───────────────────────────────────────────────────────────
export default function Budget() {
  const qc = useQueryClient();
  const now = new Date();
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1);
  const [filterYear,  setFilterYear]  = useState(now.getFullYear());
  const [useFilter, setUseFilter] = useState(false);

  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const EMPTY_EXPENSE = { amount: "", category: EXPENSE_CATEGORIES[0], description: "", date: todayStr };
  const [expOpen, setExpOpen] = useState(false);
  const [expForm, setExpForm] = useState({ ...EMPTY_EXPENSE });
  const [expSaving, setExpSaving] = useState(false);
  const [expError,  setExpError]  = useState("");

  // Queries
  const balQ = useQuery<Balances>({
    queryKey: ["fund-balances", useFilter, filterMonth, filterYear],
    queryFn: () => {
      const url = useFilter
        ? `${BASE}/funds/balances?month=${filterMonth}&year=${filterYear}`
        : `${BASE}/funds/balances`;
      return fetch(url).then((r) => r.json());
    },
    refetchInterval: 8000,
  });
  const pendQ = useQuery<Movement[]>({
    queryKey: ["fund-pending"],
    queryFn: () => fetch(`${BASE}/funds/pending`).then((r) => r.json()),
    refetchInterval: 5000,
  });
  const paymentsQ = useQuery<PaymentWithSplits[]>({
    queryKey: ["fund-payments"],
    queryFn: () => fetch(`${BASE}/funds/payments`).then((r) => r.json()),
    refetchInterval: 8000,
  });
  const movQ = useQuery<Movement[]>({
    queryKey: ["fund-movements"],
    queryFn: () => fetch(`${BASE}/funds/movements`).then((r) => r.json()),
    refetchInterval: 8000,
  });
  const settQ = useQuery<Settings>({
    queryKey: ["fund-settings"],
    queryFn: () => fetch(`${BASE}/funds/settings`).then((r) => r.json()),
  });
  const entriesQ = useQuery<BudgetEntry[]>({
    queryKey: ["budget-entries"],
    queryFn: () => fetch(`${BASE}/budget`).then((r) => r.json()),
    refetchInterval: 12000,
  });
  const pocketsQ = useQuery<PocketData[]>({
    queryKey: ["budget-pockets", useFilter, filterMonth, filterYear],
    queryFn: () => {
      const qs = useFilter ? `?month=${filterMonth}&year=${filterYear}` : "";
      return fetch(`${BASE}/budget/pockets${qs}`).then((r) => r.json());
    },
    refetchInterval: 12000,
  });
  const accountsQ = useQuery<AccountsData>({
    queryKey: ["budget-accounts", useFilter, filterMonth, filterYear],
    queryFn: () => {
      const qs = useFilter ? `?month=${filterMonth}&year=${filterYear}` : "";
      return fetch(`${BASE}/budget/accounts${qs}`).then((r) => r.json());
    },
    refetchInterval: 12000,
  });

  const refetchAll = () => {
    qc.invalidateQueries({ queryKey: ["fund-balances"] });
    qc.invalidateQueries({ queryKey: ["fund-pending"] });
    qc.invalidateQueries({ queryKey: ["fund-payments"] });
    qc.invalidateQueries({ queryKey: ["fund-movements"] });
    qc.invalidateQueries({ queryKey: ["budget-pockets"] });
    qc.invalidateQueries({ queryKey: ["budget-accounts"] });
    qc.invalidateQueries({ queryKey: ["budget-entries"] });
  };

  async function saveExpense() {
    if (!expForm.amount || Number(expForm.amount) <= 0) return;
    // Guard: check expenses pocket has enough balance
    const available = accts?.pockets?.expenses?.balance ?? null;
    if (available !== null && Number(expForm.amount) > available + 0.01) {
      setExpError(`Insufficient Expenses pocket balance — available: ${rs(available)}`);
      return;
    }
    setExpError("");
    setExpSaving(true);
    try {
      const res = await fetch(`${BASE}/budget`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "expense",
          category: expForm.category,
          description: expForm.description || expForm.category,
          amount: Number(expForm.amount),
          date: expForm.date,
          paymentMode: "cash",
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setExpError(err.error || "Failed to save expense");
        return;
      }
      setExpOpen(false);
      setExpForm({ ...EMPTY_EXPENSE });
      setExpError("");
      refetchAll();
    } finally {
      setExpSaving(false);
    }
  }

  // Mutations
  const confirmSplitsMut = useMutation({
    mutationFn: (paymentId: number) =>
      fetch(`${BASE}/funds/confirm-splits/${paymentId}`, { method: "POST" }).then((r) => r.json()),
    onSuccess: refetchAll,
  });
  const confirmOneMut = useMutation({
    mutationFn: (id: number) =>
      fetch(`${BASE}/funds/confirm-split/${id}`, { method: "POST" }).then((r) => r.json()),
    onSuccess: refetchAll,
  });
  const deleteMovMut = useMutation({
    mutationFn: (id: number) =>
      fetch(`${BASE}/funds/movement/${id}`, { method: "DELETE" }).then((r) => r.json()),
    onSuccess: refetchAll,
  });

  // Derived data
  const DEFAULT_BAL: Balances = { savings: 0, equipment: 0, expenses: 0, profit: 0, profitCredited: 0, dilshanWithdrawn: 0, tharushaWithdrawn: 0, monthlyReceived: 0 };
  const rawBal = balQ.data ?? {};
  const bal: Balances = { ...DEFAULT_BAL, ...Object.fromEntries(Object.entries(rawBal).map(([k, v]) => [k, Number(v) || 0])) } as Balances;
  const pending   = pendQ.data     ?? [];
  const payments  = paymentsQ.data ?? [];
  const movements = movQ.data      ?? [];
  const settings  = settQ.data     ?? {};

  const savPct = parseInt(settings.savings_split_pct   || "25");
  const equPct = parseInt(settings.equipment_split_pct || "25");
  const expPct = parseInt(settings.expenses_split_pct  || "25");
  const proPct = Math.max(0, 100 - savPct - equPct - expPct);

  // Group pending splits by parent payment ID
  const pendingByPayment = useMemo(() => {
    const g: Record<number, Movement[]> = {};
    for (const p of pending) {
      const k = p.paymentRefId ?? -1;
      if (!g[k]) g[k] = [];
      g[k].push(p);
    }
    return g;
  }, [pending]);

  const pendingPaymentIds = payments.filter((p) => pendingByPayment[p.id]?.length > 0).map((p) => p.id);
  const pendingCount = pendingPaymentIds.length;

  // Dynamic pockets (partners)
  const pockets = pocketsQ.data ?? [];

  // Budget accounts (computed from budget_entries + dynamic splits)
  const accts = accountsQ.data;
  const acctSplits = accts?.splits ?? { savings: savPct, equipment: equPct, expenses: expPct, profit: proPct };

  // Legacy partner calculations (still used in ReportPanel)
  const dilshanShare     = bal.profitCredited / 2;
  const tharushaShare    = bal.profitCredited / 2;
  const dilshanNotTaken  = Math.max(0, dilshanShare  - bal.dilshanWithdrawn);
  const tharushaNotTaken = Math.max(0, tharushaShare - bal.tharushaWithdrawn);

  // Monthly stats from budget entries
  const filteredEntries = useMemo(() => {
    if (!entriesQ.data) return [];
    if (!useFilter) return entriesQ.data;
    return entriesQ.data.filter((e) => {
      const d = new Date(e.date);
      return d.getMonth() + 1 === filterMonth && d.getFullYear() === filterYear;
    });
  }, [entriesQ.data, useFilter, filterMonth, filterYear]);
  const monthlyExpenses = filteredEntries.filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0);
  const netResult = bal.monthlyReceived - monthlyExpenses;

  const totalAllocated = bal.savings + bal.equipment + bal.expenses + bal.profit;
  const yearOptions: number[] = [];
  for (let y = now.getFullYear() - 3; y <= now.getFullYear() + 1; y++) yearOptions.push(y);
  const periodLabel = useFilter ? `${MONTHS[filterMonth - 1]} ${filterYear}` : "All time";

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="max-w-screen-xl mx-auto p-4 space-y-4">

        {/* ═══ PAGE HEADER ═══ */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[3px]">Vexon Studio</p>
            <h1 className="text-xl font-extrabold text-white tracking-tight mt-0.5">Financial Control Centre</h1>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setUseFilter(!useFilter)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${useFilter ? "bg-blue-600 border-blue-500 text-white" : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200"}`}
            >
              <span>⊞</span> {useFilter ? `${MONTHS[filterMonth - 1]} ${filterYear}` : "Filter by Month"}
            </button>
            {useFilter && (
              <>
                <Select value={String(filterMonth)} onValueChange={(v) => setFilterMonth(+v)}>
                  <SelectTrigger className="w-32 bg-slate-800 border-slate-700 text-white h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={String(filterYear)} onValueChange={(v) => setFilterYear(+v)}>
                  <SelectTrigger className="w-24 bg-slate-800 border-slate-700 text-white h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </>
            )}
          </div>
        </div>

        {/* ═══ STAT CARDS ═══ */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-emerald-950/60 border border-emerald-800/40 rounded-xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-emerald-500">Monthly Income</p>
            <p className="text-2xl font-black text-emerald-300 mt-1.5 tabular-nums">{rs(bal.monthlyReceived)}</p>
            <p className="text-[11px] text-emerald-700 mt-1">{periodLabel} · from orders</p>
          </div>
          <div className="bg-red-950/60 border border-red-800/40 rounded-xl p-4">
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-red-500">Monthly Expenses</p>
            <p className="text-2xl font-black text-red-300 mt-1.5 tabular-nums">{rs(monthlyExpenses)}</p>
            <p className="text-[11px] text-red-800 mt-1">Operational costs</p>
          </div>
          <div className={`border rounded-xl p-4 ${netResult >= 0 ? "bg-blue-950/60 border-blue-800/40" : "bg-amber-950/60 border-amber-800/40"}`}>
            <p className={`text-[10px] font-bold uppercase tracking-[2px] ${netResult >= 0 ? "text-blue-500" : "text-amber-500"}`}>Net Result</p>
            <p className={`text-2xl font-black mt-1.5 tabular-nums ${netResult >= 0 ? "text-blue-300" : "text-amber-300"}`}>
              {netResult < 0 ? "−" : ""}{rs(Math.abs(netResult))}
            </p>
            <p className={`text-[11px] mt-1 ${netResult >= 0 ? "text-blue-800" : "text-amber-800"}`}>Income − Expenses</p>
          </div>
        </div>

        {/* ═══ PENDING BANNER ═══ */}
        {pendingCount > 0 && (
          <div className="flex items-center gap-3 bg-amber-950/50 border border-amber-700/50 rounded-xl p-3">
            <div className="w-8 h-8 rounded-full bg-amber-700/50 flex items-center justify-center text-amber-300 text-sm font-black shrink-0">
              {pendingCount}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-amber-300 font-bold text-sm">
                {pendingCount} incoming payment{pendingCount !== 1 ? "s" : ""} awaiting allocation
              </p>
              <p className="text-amber-600 text-xs mt-0.5">Go to Payments tab → Accept to distribute into fund accounts</p>
            </div>
            <Badge className="bg-amber-700/60 text-amber-200 text-xs font-bold shrink-0">Action Required</Badge>
          </div>
        )}

        {/* ═══ MAIN TABS ═══ */}
        <Tabs defaultValue="accounts">
          <TabsList className="bg-slate-900 border border-slate-800 h-auto p-1 gap-0.5">
            {[
              { key: "accounts", label: "Accounts" },
              { key: "payments", label: `Payments${pendingCount > 0 ? ` (${pendingCount})` : ""}` },
              { key: "transfers", label: "Transfers" },
              { key: "partners", label: "Partners" },
              { key: "report", label: "Report" },
              { key: "settings", label: "Settings" },
            ].map((t) => (
              <TabsTrigger key={t.key} value={t.key}
                className={`text-xs px-3 py-1.5 ${t.key === "payments" && pendingCount > 0 ? "data-[state=active]:text-amber-300" : ""}`}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* ═════ ACCOUNTS TAB ═════ */}
          <TabsContent value="accounts" className="mt-4 space-y-4">
            {/* Income header */}
            <div className="bg-gradient-to-r from-slate-800/80 to-slate-800/40 border border-slate-700/60 rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[2px] text-slate-400">Total Income · {periodLabel}</p>
                <p className="text-3xl font-black text-white mt-1 tabular-nums">
                  {accts ? rs(accts.totalIncome) : rs(bal.monthlyReceived)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {accts ? `${rs(accts.totalExpenses)} expenses deducted from Expenses pocket` : "Computed from budget entries"}
                </p>
              </div>
              <div className="text-right hidden sm:block">
                <p className="text-xs text-slate-500">Split rates</p>
                <div className="mt-1.5 space-y-0.5 text-xs">
                  <div className="flex gap-2 items-center justify-end"><span className="text-emerald-400">Savings</span><span className="text-slate-300 font-mono">{acctSplits.savings}%</span></div>
                  <div className="flex gap-2 items-center justify-end"><span className="text-orange-400">Equipment</span><span className="text-slate-300 font-mono">{acctSplits.equipment}%</span></div>
                  <div className="flex gap-2 items-center justify-end"><span className="text-violet-400">Expenses</span><span className="text-slate-300 font-mono">{acctSplits.expenses}%</span></div>
                  <div className="flex gap-2 items-center justify-end"><span className="text-rose-400">Partners</span><span className="text-slate-300 font-mono">{acctSplits.profit}%</span></div>
                </div>
              </div>
            </div>

            {/* Add Expense button + Dialog */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-violet-400">Expenses Pocket</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Log daily operational expenses to deduct from the Expenses pocket</p>
              </div>
              <button
                onClick={() => { setExpForm({ ...EMPTY_EXPENSE }); setExpOpen(true); }}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white font-bold text-sm transition-colors shadow-lg shadow-violet-900/40"
              >
                <span className="text-base leading-none">＋</span> Log Expense
              </button>
            </div>

            {/* Expense Modal */}
            <Dialog open={expOpen} onOpenChange={(o) => { if (!expSaving) setExpOpen(o); }}>
              <DialogContent className="bg-slate-900 border border-slate-700 text-white max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-violet-500 inline-block" />
                    Log Daily Expense
                  </DialogTitle>
                  <DialogDescription className="text-slate-400 text-xs">
                    Record an operational expense. The amount will be deducted from the Expenses pocket.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-2">
                  {/* Amount */}
                  <div className="space-y-1.5">
                    <Label className="text-slate-300 text-xs font-semibold uppercase tracking-wide">Amount (Rs.) *</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold pointer-events-none">Rs.</span>
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="0.00"
                        value={expForm.amount}
                        onChange={(e) => setExpForm((f) => ({ ...f, amount: e.target.value }))}
                        className="bg-slate-800 border-slate-600 text-white pl-10 h-10 text-base font-bold"
                        autoFocus
                      />
                    </div>
                  </div>

                  {/* Category */}
                  <div className="space-y-1.5">
                    <Label className="text-slate-300 text-xs font-semibold uppercase tracking-wide">Category *</Label>
                    <Select value={expForm.category} onValueChange={(v) => setExpForm((f) => ({ ...f, category: v }))}>
                      <SelectTrigger className="bg-slate-800 border-slate-600 text-white h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-slate-800 border-slate-700">
                        {EXPENSE_CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c} className="text-white focus:bg-slate-700">{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5">
                    <Label className="text-slate-300 text-xs font-semibold uppercase tracking-wide">Description / Note</Label>
                    <Input
                      placeholder="e.g. Fuel for shoot, Electricity bill…"
                      value={expForm.description}
                      onChange={(e) => setExpForm((f) => ({ ...f, description: e.target.value }))}
                      className="bg-slate-800 border-slate-600 text-white h-10"
                    />
                  </div>

                  {/* Date */}
                  <div className="space-y-1.5">
                    <Label className="text-slate-300 text-xs font-semibold uppercase tracking-wide">Date *</Label>
                    <Input
                      type="date"
                      value={expForm.date}
                      onChange={(e) => setExpForm((f) => ({ ...f, date: e.target.value }))}
                      className="bg-slate-800 border-slate-600 text-white h-10"
                    />
                  </div>

                  {/* Preview deduction */}
                  {Number(expForm.amount) > 0 && (
                    <div className="bg-violet-950/60 border border-violet-700/40 rounded-lg px-3 py-2 flex items-center justify-between">
                      <span className="text-violet-300 text-xs font-semibold">Expenses pocket deduction</span>
                      <span className="text-violet-200 font-black text-sm tabular-nums">− {rs(Number(expForm.amount))}</span>
                    </div>
                  )}

                  {/* Validation error */}
                  {expError && (
                    <div className="bg-red-950/50 border border-red-700/50 rounded-lg px-3 py-2 text-xs text-red-400 font-semibold">
                      {expError}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={() => { setExpOpen(false); setExpError(""); }}
                      disabled={expSaving}
                      className="flex-1 px-4 py-2 rounded-lg border border-slate-600 text-slate-300 hover:border-slate-500 hover:text-white text-sm font-semibold transition-colors disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={saveExpense}
                      disabled={expSaving || !expForm.amount || Number(expForm.amount) <= 0 || !expForm.date}
                      className="flex-1 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {expSaving ? "Saving…" : "Save Expense"}
                    </button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            {/* 4 Pocket Cards — computed from budget_entries */}
            <div className="grid grid-cols-2 gap-3">
              {POCKET_KEYS.map((key) => {
                const meta = POCKET_META[key];
                const pct = acctSplits[key];
                const pocket = accts?.pockets[key];
                const balance = pocket?.balance ?? 0;
                const allocated = pocket?.allocated ?? 0;
                const isExpenses = key === "expenses";
                const deducted = isExpenses ? (pocket?.totalExpenses ?? 0) : 0;
                return (
                  <div key={key} className={`relative bg-slate-900 border ${meta.borderColor} rounded-xl overflow-hidden`}>
                    <div className={`absolute left-0 top-0 bottom-0 w-[3px] ${meta.stripe}`} />
                    <div className="p-4 pl-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className={`text-[11px] font-black uppercase tracking-widest ${meta.textColor}`}>{meta.label}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {isExpenses && deducted > 0 ? `${rs(allocated)} − ${rs(deducted)} spent` : meta.sublabel}
                          </p>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.badgeBg}`}>{pct}%</span>
                      </div>
                      <p className={`text-[26px] font-black tabular-nums leading-none ${balance < 0 ? "text-red-400" : "text-white"}`}>
                        {balance < 0 ? "−" : ""}{rs(Math.abs(balance))}
                      </p>
                      {accts && (
                        <p className="text-[10px] text-slate-600 mt-1 tabular-nums">
                          Allocated: {rs(allocated)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Partners share breakdown */}
            {accts && accts.partners.length > 0 && (
              <div className="bg-slate-900 border border-rose-500/15 rounded-xl p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-rose-400 mb-3">Partners Pool Breakdown · {rs(accts.pockets.profit.balance)}</p>
                <div className={`grid gap-3 ${accts.partners.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
                  {accts.partners.map((p) => (
                    <div key={p.id} className="bg-slate-800/60 border border-slate-700/50 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-7 h-7 rounded-full bg-rose-950 border border-rose-700/50 flex items-center justify-center font-black text-rose-300 text-xs">
                          {p.name[0].toUpperCase()}
                        </div>
                        <span className="font-bold text-white text-sm">{p.name}</span>
                        <span className="ml-auto text-[10px] text-rose-400 font-bold">{p.profitSharePercentage}%</span>
                      </div>
                      <p className="text-lg font-black text-white tabular-nums">{rs(p.share)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Expense category breakdown */}
            {accts && accts.expenseByCategory.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-violet-400 mb-3">Expenses Pocket — Spending Breakdown</p>
                <div className="space-y-2">
                  {accts.expenseByCategory.map((e) => {
                    const pct = accts.totalExpenses > 0 ? (e.amount / accts.totalExpenses) * 100 : 0;
                    return (
                      <div key={e.category} className="flex items-center gap-3">
                        <div className="w-28 shrink-0 text-xs text-slate-400 truncate">{e.category}</div>
                        <div className="flex-1 bg-slate-800 rounded-full h-1.5">
                          <div className="bg-violet-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="w-24 text-right text-xs font-bold text-white tabular-nums shrink-0">{rs(e.amount)}</div>
                      </div>
                    );
                  })}
                  <div className="pt-2 border-t border-slate-800 flex justify-between text-sm font-black">
                    <span className="text-slate-400">Total Spent</span>
                    <span className="text-red-400 tabular-nums">{rs(accts.totalExpenses)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Grand total footer */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-xs">Total Income</span>
                  <span className="font-black text-white tabular-nums">{rs(accts?.totalIncome ?? 0)}</span>
                </div>
                <div className="text-slate-700 text-xs">−</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-xs">Total Expenses</span>
                  <span className="font-bold text-red-400 tabular-nums">{rs(accts?.totalExpenses ?? 0)}</span>
                </div>
                <div className="text-slate-700 text-xs">=</div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-xs">Net</span>
                  <span className={`font-black tabular-nums ${(accts?.totalIncome ?? 0) - (accts?.totalExpenses ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {rs((accts?.totalIncome ?? 0) - (accts?.totalExpenses ?? 0))}
                  </span>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* ═════ PAYMENTS TAB ═════ */}
          <TabsContent value="payments" className="mt-4 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">{payments.length} payments logged</p>
                <p className="text-xs text-slate-500 mt-0.5">Each order payment auto-appears here as pending splits</p>
              </div>
              <LogPaymentDialog savPct={savPct} equPct={equPct} expPct={expPct} proPct={proPct} onSuccess={refetchAll} />
            </div>

            {/* ── Pending section ── */}
            {pendingCount > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  <p className="text-xs font-black uppercase tracking-widest text-amber-400">
                    Pending Allocations — Awaiting Acceptance
                  </p>
                </div>
                {payments
                  .filter((p) => pendingByPayment[p.id]?.length > 0)
                  .map((p) => (
                    <PendingPaymentCard
                      key={p.id}
                      payment={p}
                      splits={pendingByPayment[p.id] ?? []}
                      onConfirmAll={() => confirmSplitsMut.mutate(p.id)}
                      onConfirmOne={(id) => confirmOneMut.mutate(id)}
                      onDelete={(id) => deleteMovMut.mutate(id)}
                    />
                  ))}
              </div>
            )}

            {/* ── Payment history ── */}
            <div className="space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-[2px] text-slate-500">
                Payment History — {payments.length} total
              </p>
              {payments.length === 0
                ? <EmptyState msg="No payments recorded yet. When you add orders with deposits or mark orders as paid, they will appear here automatically." />
                : payments.map((p) => {
                    const hasPending = (pendingByPayment[p.id]?.length ?? 0) > 0;
                    return (
                      <div key={p.id} className={`bg-slate-900 border rounded-xl overflow-hidden ${hasPending ? "border-amber-700/40" : "border-slate-800"}`}>
                        <div className="px-4 py-3 flex items-center justify-between">
                          <div>
                            <p className="font-black text-white text-base tabular-nums">{rs(p.amount)}</p>
                            <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{p.description}</p>
                          </div>
                          <div className="text-right shrink-0 ml-3">
                            <Badge className={p.toAccount === "bank" ? "bg-blue-900/60 text-blue-300 border border-blue-700/40" : "bg-slate-800 text-slate-300 border border-slate-700"}>
                              via {p.toAccount === "bank" ? "Bank" : "Cash"}
                            </Badge>
                            <p className="text-[11px] text-slate-500 mt-1">{p.date}</p>
                          </div>
                        </div>
                        {p.splits.length > 0 && (
                          <div className="border-t border-slate-800 px-4 py-2.5 grid grid-cols-4 gap-2">
                            {POCKET_KEYS.map((pk) => {
                              const split = p.splits.find((s) => s.toAccount === pk);
                              if (!split) return null;
                              const meta = POCKET_META[pk];
                              return (
                                <div key={pk} className="text-center">
                                  <p className={`text-[10px] font-bold uppercase tracking-wide ${meta.textColor}`}>
                                    {pk === "expenses" ? "Expenses" : pk === "equipment" ? "Equipment" : pk === "profit" ? "Partners" : "Savings"}
                                  </p>
                                  <p className="text-xs font-black text-white tabular-nums mt-0.5">{rs(split.amount)}</p>
                                  <span className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-full mt-0.5 ${split.status === "confirmed" ? "bg-emerald-900/60 text-emerald-400" : "bg-amber-900/60 text-amber-400"}`}>
                                    {split.status === "confirmed" ? "✓ Done" : "Pending"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
            </div>
          </TabsContent>

          {/* ═════ TRANSFERS TAB ═════ */}
          <TabsContent value="transfers" className="mt-4 space-y-5">
            <div>
              <p className="text-sm font-semibold text-white">Manual Fund Transfers</p>
              <p className="text-xs text-slate-500 mt-0.5">Move money between fund pockets or record partner withdrawals</p>
            </div>
            <ManualTransferPanel onSuccess={refetchAll} partners={pockets} />
            <Separator className="border-slate-800" />
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[2px] text-slate-500">Transfer History</p>
              {movements.filter((m) => m.movementType === "transfer").length === 0
                ? <EmptyState msg="No manual transfers recorded yet" />
                : movements.filter((m) => m.movementType === "transfer").map((m) => (
                    <div key={m.id} className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white tabular-nums">{rs(m.amount)}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {ACCOUNT_LABEL[m.fromAccount ?? ""] ?? m.fromAccount ?? "—"}
                          <span className="text-slate-600 mx-1.5">→</span>
                          {ACCOUNT_LABEL[m.toAccount ?? ""] ?? m.toAccount ?? "—"}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{m.description}</p>
                      </div>
                      <div className="flex items-center gap-2 ml-3 shrink-0">
                        <p className="text-xs text-slate-500">{m.date}</p>
                        <button
                          onClick={() => deleteMovMut.mutate(m.id)}
                          className="text-slate-600 hover:text-red-400 transition-colors text-sm"
                          title="Delete"
                        >✕</button>
                      </div>
                    </div>
                  ))}
            </div>
          </TabsContent>

          {/* ═════ PARTNERS TAB ═════ */}
          <TabsContent value="partners" className="mt-4 space-y-5">
            {pocketsQ.isLoading ? (
              <div className="text-center text-slate-500 py-8 text-sm animate-pulse">Loading partner data…</div>
            ) : pockets.length === 0 ? (
              <div className="border border-dashed border-slate-800 rounded-xl py-10 text-center text-slate-600 text-sm">
                No active partners configured.{" "}
                <a href="/settings" className="text-blue-400 hover:underline">Go to Settings → Partners</a> to add some.
              </div>
            ) : (
              <div className={`grid gap-4 ${pockets.length === 1 ? "grid-cols-1 max-w-sm" : pockets.length > 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                {pockets.map((p) => {
                  const partnerKey = `profit_${p.name.toLowerCase().replace(/\s+/g, "_")}`;
                  return (
                    <div key={p.id} className="bg-slate-900 border border-rose-500/20 rounded-xl p-4 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-rose-950 border border-rose-700/50 flex items-center justify-center font-black text-rose-300 text-base">
                          {p.name[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="font-black text-white">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.profitSharePercentage}% share of Partners Pool</p>
                        </div>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between items-center py-1.5 border-b border-slate-800">
                          <span className="text-slate-400">Total Earned</span>
                          <span className="font-black text-white tabular-nums">{rs(p.profitShare)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 border-b border-slate-800">
                          <span className="text-slate-400">Already Received</span>
                          <span className="font-bold text-red-400 tabular-nums">{rs(p.totalReceived)}</span>
                        </div>
                        <div className="flex justify-between items-center py-1.5">
                          <span className="text-white font-bold">Not Yet Taken</span>
                          <span className={`font-black text-base tabular-nums ${p.pendingReceivable > 0 ? "text-amber-300" : "text-slate-600"}`}>
                            {rs(p.pendingReceivable)}
                          </span>
                        </div>
                        {p.pendingReceivable > 0 && (
                          <div className="bg-amber-950/50 border border-amber-700/40 rounded-lg px-3 py-2 text-xs text-amber-400 text-center font-bold">
                            ⏳ Pending withdrawal · not yet taken
                          </div>
                        )}
                        {p.pendingReceivable <= 0 && p.profitShare > 0 && (
                          <div className="bg-emerald-950/30 border border-emerald-800/30 rounded-lg px-3 py-2 text-xs text-emerald-500 text-center">
                            ✓ Fully withdrawn
                          </div>
                        )}
                      </div>
                      <PartnerWithdrawDialog partnerKey={partnerKey} partnerName={p.name} available={p.pendingReceivable} onSuccess={refetchAll} />
                    </div>
                  );
                })}
              </div>
            )}

            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 text-sm">
              <p className="text-[10px] font-bold uppercase tracking-[2px] text-slate-500 mb-3">Partners Pool Summary</p>
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Total Credited to Partners Pool</span>
                <span className="font-bold text-white tabular-nums">{rs(bal.profitCredited)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800">
                <span className="text-slate-400">Total Withdrawn (all partners)</span>
                <span className="font-bold text-red-400 tabular-nums">
                  {rs(movements.filter((m) => m.fromAccount?.startsWith("profit_")).reduce((s, m) => s + m.amount, 0))}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-white font-bold">Currently in Pool</span>
                <span className="font-black text-emerald-400 tabular-nums">{rs(bal.profit)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[2px] text-slate-500">Withdrawal History</p>
              {(() => {
                const withdrawals = movements.filter((m) => m.fromAccount?.startsWith("profit_") && !["profit"].includes(m.fromAccount ?? ""));
                if (withdrawals.length === 0) return <EmptyState msg="No withdrawals recorded yet" />;
                return withdrawals.map((m) => {
                  const partnerName = pockets.find((p) => `profit_${p.name.toLowerCase().replace(/\s+/g, "_")}` === m.fromAccount)?.name ?? m.fromAccount ?? "Partner";
                  return (
                    <div key={m.id} className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white">
                          {partnerName}
                          <span className="text-slate-500 mx-1.5">·</span>
                          <span className="text-red-400 tabular-nums">{rs(m.amount)}</span>
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                      </div>
                      <p className="text-xs text-slate-500 ml-3">{m.date}</p>
                    </div>
                  );
                });
              })()}
            </div>
          </TabsContent>

          {/* ═════ REPORT TAB ═════ */}
          <TabsContent value="report" className="mt-4">
            <ReportPanel
              bal={bal} payments={payments} movements={movements}
              filteredEntries={filteredEntries} pending={pending}
              dilshanShare={dilshanShare} tharushaShare={tharushaShare}
              dilshanNotTaken={dilshanNotTaken} tharushaNotTaken={tharushaNotTaken}
              accts={accts}
              periodLabel={periodLabel} useFilter={useFilter}
              filterMonth={filterMonth} filterYear={filterYear}
            />
          </TabsContent>

          {/* ═════ SETTINGS TAB ═════ */}
          <TabsContent value="settings" className="mt-4">
            <div className="space-y-5">
              <div>
                <p className="text-sm font-bold text-white">Fund Split Configuration</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  These rates are read-only here. To change them, visit{" "}
                  <a href="/settings" className="text-blue-400 hover:underline font-semibold">Settings → Budget Splits</a>.
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
                {[
                  { key: "savings",   label: "Savings Account",             val: savPct, meta: POCKET_META.savings   },
                  { key: "equipment", label: "Equipment & Emergency",        val: equPct, meta: POCKET_META.equipment },
                  { key: "expenses",  label: "Expenses Cash (Main Cash)",    val: expPct, meta: POCKET_META.expenses  },
                  { key: "profit",    label: "Partners Pool (auto)",         val: proPct, meta: POCKET_META.profit    },
                ].map((f) => (
                  <div key={f.key} className="flex items-center gap-4">
                    <div className={`w-3 h-3 rounded-full ${f.meta.stripe} shrink-0`} />
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-bold ${f.meta.textColor}`}>{f.label}</p>
                    </div>
                    <div className="w-20 h-8 flex items-center justify-center rounded border border-slate-700 bg-slate-800 text-white text-sm font-black tabular-nums shrink-0">
                      {f.val}%
                    </div>
                  </div>
                ))}
              </div>
              <a
                href="/settings"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-sm font-semibold transition-colors border border-slate-700"
              >
                ⚙ Edit in Settings → Budget Splits
              </a>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ─────────────────────── PendingPaymentCard ────────────────────────────────
function PendingPaymentCard({ payment, splits, onConfirmAll, onConfirmOne, onDelete }: {
  payment: PaymentWithSplits;
  splits: Movement[];
  onConfirmAll: () => void;
  onConfirmOne: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="bg-amber-950/30 border border-amber-700/50 rounded-xl overflow-hidden">
      <div className="px-4 py-3 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <p className="font-black text-white text-base tabular-nums">{rs(payment.amount)}</p>
            <Badge className={payment.toAccount === "bank" ? "bg-blue-900/60 text-blue-300 border border-blue-700/40" : "bg-slate-800 text-slate-300 border border-slate-700"}>
              via {payment.toAccount === "bank" ? "Bank" : "Cash"}
            </Badge>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{payment.description}</p>
          <p className="text-[11px] text-slate-500">{payment.date}</p>
        </div>
        <Button
          size="sm"
          onClick={onConfirmAll}
          className="bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs shrink-0 ml-3"
        >
          ✓ Accept All
        </Button>
      </div>
      <div className="border-t border-amber-800/40 px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-2.5">Pending Split — Accept to allocate</p>
        <div className="grid grid-cols-4 gap-2">
          {POCKET_KEYS.map((pk) => {
            const split = splits.find((s) => s.toAccount === pk);
            if (!split) return null;
            const meta = POCKET_META[pk];
            return (
              <div key={pk} className="bg-slate-900/60 border border-slate-800 rounded-lg p-2.5 text-center">
                <p className={`text-[10px] font-bold uppercase tracking-wide ${meta.textColor}`}>
                  {pk === "expenses" ? "Expenses" : pk === "equipment" ? "Equipment" : pk === "profit" ? "Partners" : "Savings"}
                </p>
                <p className="text-sm font-black text-white tabular-nums mt-0.5">{rs(split.amount)}</p>
                <button
                  onClick={() => onConfirmOne(split.id)}
                  className="mt-1.5 text-[9px] font-bold text-amber-400 hover:text-emerald-400 transition-colors bg-amber-900/40 hover:bg-emerald-900/40 px-2 py-0.5 rounded-full"
                >
                  Accept
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────── LogPaymentDialog ─────────────────────────────────
function LogPaymentDialog({ savPct, equPct, expPct, proPct, onSuccess }: {
  savPct: number; equPct: number; expPct: number; proPct: number; onSuccess: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [via, setVia] = useState("cash");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  const amt = parseFloat(amount) || 0;
  const preview = {
    savings:   Math.round(amt * savPct) / 100,
    equipment: Math.round(amt * equPct) / 100,
    expenses:  Math.round(amt * expPct) / 100,
    profit:    Math.round(amt * proPct) / 100,
  };

  const handleLog = async () => {
    if (!amt || amt <= 0) return;
    setLoading(true);
    await fetch(`${BASE}/funds/log-payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amt, via, description: description || "Payment received", date }),
    });
    setLoading(false);
    setAmount(""); setDescription("");
    setOpen(false);
    onSuccess();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs">+ Log Payment</Button>
      </DialogTrigger>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-black">Log Manual Payment</DialogTitle>
          <DialogDescription className="sr-only">Log a manual cash or bank payment entry into the fund system</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-slate-400 text-xs">Amount (Rs.)</Label>
            <Input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" placeholder="0.00"
              className="mt-1 bg-slate-800 border-slate-700 text-white" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-slate-400 text-xs">Received via</Label>
              <Select value={via} onValueChange={setVia}>
                <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-400 text-xs">Date</Label>
              <Input value={date} onChange={(e) => setDate(e.target.value)} type="date"
                className="mt-1 bg-slate-800 border-slate-700 text-white" />
            </div>
          </div>
          <div>
            <Label className="text-slate-400 text-xs">Description (optional)</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Payment received"
              className="mt-1 bg-slate-800 border-slate-700 text-white" />
          </div>
          {amt > 0 && (
            <div className="bg-slate-800/60 rounded-lg p-3 space-y-1.5 text-xs">
              <p className="text-slate-400 font-bold uppercase tracking-wide mb-2">Split Preview</p>
              {(["savings","equipment","expenses","profit"] as const).map((k) => {
                const meta = POCKET_META[k];
                return (
                  <div key={k} className="flex justify-between">
                    <span className={meta.textColor}>{meta.label}</span>
                    <span className="font-bold text-white tabular-nums">Rs. {preview[k].toFixed(2)}</span>
                  </div>
                );
              })}
            </div>
          )}
          <Button onClick={handleLog} disabled={!amt || loading}
            className="w-full bg-emerald-700 hover:bg-emerald-600 text-white font-bold">
            {loading ? "Logging..." : "Log Payment — Create Pending Splits"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────── ManualTransferPanel ──────────────────────────────
function ManualTransferPanel({ onSuccess, partners }: { onSuccess: () => void; partners: PocketData[] }) {
  const partnerFromOptions = partners.map((p) => ({
    value: `profit_${p.name.toLowerCase().replace(/\s+/g, "_")}`,
    label: `${p.name} — Partner Withdrawal`,
  }));
  const defaultFrom = partnerFromOptions[0]?.value ?? "savings";

  const [fromAccount, setFromAccount] = useState(defaultFrom);
  const [toAccount, setToAccount] = useState("savings");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  const isWithdrawal = fromAccount.startsWith("profit_") && fromAccount !== "profit";

  const handleSubmit = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;
    setLoading(true);
    await fetch(`${BASE}/funds/movement`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromAccount, toAccount: isWithdrawal ? null : toAccount,
        amount: amt, description: description || (isWithdrawal ? "Partner withdrawal" : "Fund transfer"),
        movementType: isWithdrawal ? "partner_withdrawal" : "transfer", date,
      }),
    });
    setLoading(false);
    setAmount(""); setDescription("");
    onSuccess();
  };

  const fromOptions = [
    ...partnerFromOptions,
    { value: "savings",   label: "Savings Account" },
    { value: "equipment", label: "Equipment & Emergency" },
    { value: "expenses",  label: "Expenses Cash" },
    { value: "profit",    label: "Partners Pool" },
  ];
  const toOptions = [
    { value: "savings",   label: "Savings Account" },
    { value: "equipment", label: "Equipment & Emergency" },
    { value: "expenses",  label: "Expenses Cash" },
    { value: "profit",    label: "Partners Pool" },
  ];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
      <div>
        <Label className="text-slate-400 text-xs">From Account</Label>
        <Select value={fromAccount} onValueChange={setFromAccount}>
          <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {fromOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {!isWithdrawal && (
        <div>
          <Label className="text-slate-400 text-xs">To Account</Label>
          <Select value={toAccount} onValueChange={setToAccount}>
            <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {toOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      {isWithdrawal && (
        <div className="bg-rose-950/40 border border-rose-800/40 rounded-lg px-3 py-2 text-xs text-rose-400">
          Partner withdrawal — money leaves the Partners Pool to the partner
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-slate-400 text-xs">Amount (Rs.)</Label>
          <Input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" placeholder="0.00"
            className="mt-1 bg-slate-800 border-slate-700 text-white" />
        </div>
        <div>
          <Label className="text-slate-400 text-xs">Date</Label>
          <Input value={date} onChange={(e) => setDate(e.target.value)} type="date"
            className="mt-1 bg-slate-800 border-slate-700 text-white" />
        </div>
      </div>
      <div>
        <Label className="text-slate-400 text-xs">Description (optional)</Label>
        <Input value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder={isWithdrawal ? "Partner withdrawal" : "Fund transfer"}
          className="mt-1 bg-slate-800 border-slate-700 text-white" />
      </div>
      <Button onClick={handleSubmit} disabled={!parseFloat(amount) || loading}
        className={`w-full font-bold ${isWithdrawal ? "bg-rose-800 hover:bg-rose-700" : "bg-blue-700 hover:bg-blue-600"} text-white`}>
        {loading ? "Recording..." : isWithdrawal ? "Record Withdrawal" : "Transfer Funds"}
      </Button>
    </div>
  );
}

// ─────────────────────── PartnerWithdrawDialog ────────────────────────────
function PartnerWithdrawDialog({ partnerKey, partnerName, available, onSuccess }: {
  partnerKey: string; partnerName: string; available: number; onSuccess: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);

  const handleWithdraw = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;
    setLoading(true);
    await fetch(`${BASE}/funds/movement`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromAccount: partnerKey, toAccount: null,
        amount: amt, description: description || `${partnerName} withdrawal`,
        movementType: "partner_withdrawal", date,
      }),
    });
    setLoading(false);
    setAmount(""); setDescription("");
    setOpen(false);
    onSuccess();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm"
          className="w-full border-rose-700/50 text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 text-xs font-bold">
          Record Withdrawal
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-white font-black">{partnerName} — Withdrawal</DialogTitle>
          <DialogDescription className="sr-only">Record a partner profit withdrawal from the pool</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="bg-slate-800/60 rounded-lg px-3 py-2 text-sm">
            <span className="text-slate-400">Available to withdraw: </span>
            <span className="font-black text-amber-300 tabular-nums">{rs(available)}</span>
          </div>
          <div>
            <Label className="text-slate-400 text-xs">Amount (Rs.)</Label>
            <Input value={amount} onChange={(e) => setAmount(e.target.value)} type="number"
              max={available} placeholder="0.00"
              className="mt-1 bg-slate-800 border-slate-700 text-white" />
          </div>
          <div>
            <Label className="text-slate-400 text-xs">Date</Label>
            <Input value={date} onChange={(e) => setDate(e.target.value)} type="date"
              className="mt-1 bg-slate-800 border-slate-700 text-white" />
          </div>
          <div>
            <Label className="text-slate-400 text-xs">Note (optional)</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder={`${partnerName} withdrawal`}
              className="mt-1 bg-slate-800 border-slate-700 text-white" />
          </div>
          <Button onClick={handleWithdraw} disabled={!parseFloat(amount) || loading}
            className="w-full bg-rose-800 hover:bg-rose-700 text-white font-bold">
            {loading ? "Recording..." : "Record Withdrawal"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────── SplitSettingsPanel ───────────────────────────────
function SplitSettingsPanel({ savPct, equPct, expPct, proPct, onSuccess }: {
  savPct: number; equPct: number; expPct: number; proPct: number; onSuccess: () => void;
}) {
  const [sav, setSav] = useState(String(savPct));
  const [equ, setEqu] = useState(String(equPct));
  const [exp, setExp] = useState(String(expPct));
  const [loading, setLoading] = useState(false);

  const total = (parseInt(sav) || 0) + (parseInt(equ) || 0) + (parseInt(exp) || 0);
  const partnerPct = Math.max(0, 100 - total);
  const valid = total <= 100;

  const handleSave = async () => {
    setLoading(true);
    await fetch(`${BASE}/funds/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ savings_split_pct: sav, equipment_split_pct: equ, expenses_split_pct: exp }),
    });
    setLoading(false);
    onSuccess();
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-bold text-white">Fund Split Configuration</p>
        <p className="text-xs text-slate-500 mt-0.5">Set what percentage of each incoming payment goes to each fund pocket. Partners Pool gets the remainder.</p>
      </div>
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
        {[
          { key: "savings",   label: "Savings Account",       val: sav, set: setSav, meta: POCKET_META.savings },
          { key: "equipment", label: "Equipment & Emergency", val: equ, set: setEqu, meta: POCKET_META.equipment },
          { key: "expenses",  label: "Expenses Cash (Main Cash)", val: exp, set: setExp, meta: POCKET_META.expenses },
        ].map((f) => (
          <div key={f.key} className="flex items-center gap-4">
            <div className={`w-3 h-3 rounded-full ${f.meta.stripe} shrink-0`} />
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-bold ${f.meta.textColor}`}>{f.label}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Input value={f.val} onChange={(e) => f.set(e.target.value)} type="number" min="0" max="100"
                className="w-20 bg-slate-800 border-slate-700 text-white text-center text-sm font-bold h-8" />
              <span className="text-slate-400 text-sm font-bold">%</span>
            </div>
          </div>
        ))}
        <Separator className="border-slate-800" />
        <div className="flex items-center gap-4">
          <div className={`w-3 h-3 rounded-full ${POCKET_META.profit.stripe} shrink-0`} />
          <div className="flex-1">
            <p className={`text-xs font-bold ${POCKET_META.profit.textColor}`}>Partners Pool</p>
            <p className="text-[10px] text-slate-500">Calculated automatically (100% − above)</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className={`w-20 h-8 flex items-center justify-center rounded border text-sm font-bold tabular-nums ${!valid ? "border-red-700 bg-red-950/40 text-red-400" : "border-slate-700 bg-slate-800 text-white"}`}>
              {partnerPct}%
            </div>
            <span className="text-slate-400 text-sm font-bold">%</span>
          </div>
        </div>
        {!valid && (
          <div className="bg-red-950/50 border border-red-800/50 rounded-lg px-3 py-2 text-xs text-red-400 font-bold">
            Total exceeds 100% — please reduce one of the values above
          </div>
        )}
      </div>
      <Button onClick={handleSave} disabled={!valid || loading}
        className="bg-blue-700 hover:bg-blue-600 text-white font-bold">
        {loading ? "Saving..." : "Save Split Configuration"}
      </Button>
    </div>
  );
}

// ─────────────────────── ReportPanel ─────────────────────────────────────
function ReportPanel({ bal, payments, movements, filteredEntries, pending, dilshanShare, tharushaShare, dilshanNotTaken, tharushaNotTaken, accts, periodLabel, useFilter, filterMonth, filterYear }: {
  bal: Balances; payments: PaymentWithSplits[]; movements: Movement[];
  filteredEntries: BudgetEntry[]; pending: Movement[];
  dilshanShare: number; tharushaShare: number; dilshanNotTaken: number; tharushaNotTaken: number;
  accts?: AccountsData;
  periodLabel: string; useFilter: boolean; filterMonth: number; filterYear: number;
}) {
  const totalPayments = payments.reduce((s, p) => s + p.amount, 0);
  const confirmedSplits = payments.flatMap((p) => p.splits.filter((s) => s.status === "confirmed"));
  const pendingSplits   = payments.flatMap((p) => p.splits.filter((s) => s.status === "pending"));
  const totalExpenses = filteredEntries.filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0);
  const totalIncome   = filteredEntries.filter((e) => e.type === "income").reduce((s, e) => s + e.amount, 0);
  const net = totalPayments - totalExpenses;
  const transfers = movements.filter((m) => m.movementType === "transfer");
  const partnerW  = movements.filter((m) => m.fromAccount === "profit_dilshan" || m.fromAccount === "profit_tharusha");
  const entries   = filteredEntries;
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

  const fmtAmt = (n: number) => `Rs. ${Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const splitSum = (acc: string, splits: Movement[]) => splits.filter((s) => s.toAccount === acc).reduce((s, m) => s + m.amount, 0);

  const printReport = () => {
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Vexon Studio — Financial Report (${periodLabel})</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #fff; color: #1e293b; font-size: 13px; line-height: 1.5; }
    .page { max-width: 900px; margin: 0 auto; padding: 32px 28px; }

    /* Header */
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; padding-bottom: 20px; border-bottom: 2px solid #1e293b; }
    .logo { font-size: 22px; font-weight: 900; letter-spacing: -0.5px; color: #0f172a; }
    .logo span { color: #3b82f6; }
    .logo-sub { font-size: 11px; color: #64748b; margin-top: 3px; letter-spacing: 0.5px; }
    .doc-info { text-align: right; }
    .doc-info h2 { font-size: 16px; font-weight: 800; color: #1e293b; margin-bottom: 4px; }
    .doc-info p { font-size: 12px; color: #64748b; }

    /* KPI grid */
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 28px; }
    .kpi-box { padding: 14px 16px; border-radius: 10px; }
    .kpi-box label { display: block; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; margin-bottom: 5px; }
    .kpi-box .val { font-size: 22px; font-weight: 900; font-variant-numeric: tabular-nums; }
    .kpi-green { background: #f0fdf4; border: 1.5px solid #86efac; }
    .kpi-green label { color: #14532d; }
    .kpi-green .val { color: #15803d; }
    .kpi-red { background: #fef2f2; border: 1.5px solid #fca5a5; }
    .kpi-red label { color: #991b1b; }
    .kpi-red .val { color: #dc2626; }
    .kpi-blue { background: #eff6ff; border: 1.5px solid #93c5fd; }
    .kpi-blue label { color: #1e40af; }
    .kpi-blue .val { color: #2563eb; }
    .kpi-amber { background: #fffbeb; border: 1.5px solid #fcd34d; }
    .kpi-amber label { color: #92400e; }
    .kpi-amber .val { color: #d97706; }

    /* Sections */
    .section { margin-bottom: 32px; }
    .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; color: #3b82f6; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 14px; }

    /* Account grid */
    .account-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 14px; }
    .account-card { border: 1.5px solid #e2e8f0; border-radius: 8px; padding: 14px; border-left: 4px solid; }
    .account-card.savings   { border-left-color: #10b981; }
    .account-card.equipment { border-left-color: #f97316; }
    .account-card.expenses  { border-left-color: #8b5cf6; }
    .account-card.profit    { border-left-color: #f43f5e; }
    .account-card .acc-name { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: #64748b; }
    .account-card .acc-bal  { font-size: 20px; font-weight: 900; color: #0f172a; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .account-card .acc-sub  { font-size: 10px; color: #94a3b8; }

    /* Tables */
    table { width: 100%; border-collapse: collapse; }
    thead th { background: #1e293b; color: #f1f5f9; font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; padding: 9px 12px; text-align: left; }
    thead th:last-child { text-align: right; }
    tbody tr:nth-child(even) td { background: #f8fafc; }
    tbody td { padding: 7px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; vertical-align: top; color: #334155; }
    tbody td.num { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
    tbody td.sub { font-size: 11px; color: #94a3b8; }
    .total-row td { background: #1e293b !important; color: #f1f5f9; font-weight: 800; font-size: 14px; padding: 10px 12px; }
    .total-row td.num { text-align: right; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 20px; font-size: 10px; font-weight: 700; }
    .badge-ok { background: #dcfce7; color: #14532d; }
    .badge-pending { background: #fef3c7; color: #78350f; }
    .badge-cash { background: #f1f5f9; color: #475569; }
    .badge-bank { background: #dbeafe; color: #1e3a8a; }

    /* Partner */
    .partner-row { display: grid; gap: 16px; margin-bottom: 12px; }
    .partner-card { border: 1.5px solid #e2e8f0; border-radius: 10px; padding: 16px; }
    .partner-card h3 { font-size: 16px; font-weight: 800; margin: 0 0 12px; }
    .p-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 5px; }
    .p-row .lbl { color: #64748b; }
    .p-row .highlight { font-weight: 800; }
    .not-taken { background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 8px; padding: 8px 12px; margin-top: 10px; text-align: center; font-size: 12px; font-weight: 700; color: #92400e; }

    .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; color: #94a3b8; font-size: 11px; }
    .confidential { font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
    @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .page { padding: 24px 20px; } }
  </style>
</head>
<body>
<div class="page">
  <div class="header">
    <div>
      <div class="logo">VEXON <span>STUDIO</span></div>
      <div class="logo-sub">Photography &amp; Videography · Vexon Studios</div>
    </div>
    <div class="doc-info">
      <h2>Financial Report</h2>
      <p>Period: <strong>${periodLabel}</strong></p>
      <p>Generated: ${today}</p>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-box kpi-green">
      <label>Total Income</label>
      <div class="val">${fmtAmt(bal.monthlyReceived)}</div>
    </div>
    <div class="kpi-box kpi-red">
      <label>Total Expenses</label>
      <div class="val">${fmtAmt(totalExpenses)}</div>
    </div>
    <div class="kpi-box ${net >= 0 ? "kpi-blue" : "kpi-amber"}">
      <label>Net Result</label>
      <div class="val">${net < 0 ? "−" : ""}${fmtAmt(Math.abs(net))}</div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Fund Account Balances</div>
    <div class="account-grid">
      ${(["savings","equipment","expenses","profit"] as const).map((k) => {
        const labels: Record<string,string> = { savings: "Savings Account", equipment: "Equipment & Emergency", expenses: "Expenses Cash · Main Cash", profit: "Partners Pool" };
        return `<div class="account-card ${k}">
          <div class="acc-name">${labels[k]}</div>
          <div class="acc-bal">${fmtAmt(bal[k])}</div>
          <div class="acc-sub">Allocated fund pocket</div>
        </div>`;
      }).join("")}
    </div>
    <p style="font-size:12px;color:#64748b;text-align:right">Grand Total Allocated: <strong style="color:#0f172a">${fmtAmt(bal.savings + bal.equipment + bal.expenses + bal.profit)}</strong></p>
  </div>

  <div class="section">
    <div class="section-title">Payment Log &amp; Fund Allocations</div>
    <table>
      <thead>
        <tr><th>Date</th><th>Description</th><th>Via</th><th style="text-align:right">Total</th><th style="text-align:right">Savings</th><th style="text-align:right">Equipment</th><th style="text-align:right">Expenses</th><th style="text-align:right">Partners</th><th>Status</th></tr>
      </thead>
      <tbody>
        ${payments.length === 0
          ? `<tr><td colspan="9" style="text-align:center;padding:20px;color:#94a3b8">No payments in this period</td></tr>`
          : payments.map((p) => {
              const sp = (acc: string) => { const s = p.splits.find((s) => s.toAccount === acc); return s ? fmtAmt(s.amount) : "—"; };
              const allOk = p.splits.length > 0 && p.splits.every((s) => s.status === "confirmed");
              return `<tr>
                <td class="sub">${p.date}</td>
                <td>${p.description}</td>
                <td><span class="badge ${p.toAccount === "bank" ? "badge-bank" : "badge-cash"}">${p.toAccount === "bank" ? "Bank" : "Cash"}</span></td>
                <td class="num">${fmtAmt(p.amount)}</td>
                <td style="text-align:right;font-size:12px;color:#15803d">${sp("savings")}</td>
                <td style="text-align:right;font-size:12px;color:#c2410c">${sp("equipment")}</td>
                <td style="text-align:right;font-size:12px;color:#6d28d9">${sp("expenses")}</td>
                <td style="text-align:right;font-size:12px;color:#be123c">${sp("profit")}</td>
                <td><span class="badge ${allOk ? "badge-ok" : "badge-pending"}">${allOk ? "Confirmed" : "Pending"}</span></td>
              </tr>`;
            }).join("")}
        <tr class="total-row">
          <td colspan="3">TOTAL RECEIVED</td>
          <td class="num">${fmtAmt(totalPayments)}</td>
          <td class="num" style="font-size:12px">${fmtAmt(splitSum("savings", confirmedSplits))}</td>
          <td class="num" style="font-size:12px">${fmtAmt(splitSum("equipment", confirmedSplits))}</td>
          <td class="num" style="font-size:12px">${fmtAmt(splitSum("expenses", confirmedSplits))}</td>
          <td class="num" style="font-size:12px">${fmtAmt(splitSum("profit", confirmedSplits))}</td>
          <td></td>
        </tr>
      </tbody>
    </table>
    ${pendingSplits.length > 0 ? `<p style="margin-top:10px;font-size:12px;color:#92400e;background:#fffbeb;padding:8px 12px;border-radius:8px;border:1px solid #fcd34d">⚠ ${pendingSplits.length} split(s) pending — accept them in the Payments tab to finalise.</p>` : ""}
  </div>

  ${entries.filter((e) => e.type === "expense").length > 0 ? `
  <div class="section">
    <div class="section-title">Expense Entries</div>
    <table>
      <thead><tr><th>Date</th><th>Category</th><th>Description</th><th style="text-align:right">Amount</th></tr></thead>
      <tbody>
        ${entries.filter((e) => e.type === "expense").map((e) => `<tr>
          <td class="sub">${e.date}</td>
          <td>${e.category}</td>
          <td class="sub">${e.description}</td>
          <td class="num" style="color:#dc2626">−${fmtAmt(e.amount)}</td>
        </tr>`).join("")}
        <tr class="total-row">
          <td colspan="3">TOTAL EXPENSES</td>
          <td class="num">${fmtAmt(totalExpenses)}</td>
        </tr>
      </tbody>
    </table>
  </div>` : ""}

  <div class="section">
    <div class="section-title">Partners' Profit Summary</div>
    ${(accts?.partners ?? []).length === 0
      ? `<p style="color:#94a3b8;font-size:12px;padding:8px 0">No partners configured. Add partners in Settings → Partners.</p>`
      : `<div class="partner-row" style="grid-template-columns:repeat(${(accts?.partners ?? []).length},1fr)">
      ${(accts?.partners ?? []).map((p) => `<div class="partner-card">
        <h3>${p.name}</h3>
        <div class="p-row"><span class="lbl">Share</span><span class="highlight">${p.profitSharePercentage}%</span></div>
        <div class="p-row"><span class="lbl">Profit Earned</span><span class="highlight">${fmtAmt(p.share)}</span></div>
      </div>`).join("")}
    </div>`}
  </div>

  <div class="footer">
    <span>Vexon Studio Management System</span>
    <span class="confidential">Confidential</span>
    <span>${periodLabel} · Generated ${today}</span>
  </div>
</div>
<script>window.onload = () => window.print();</script>
</body>
</html>`;
    printHtml(html, `Vexon-Financial-Report-${periodLabel.replace(/\s+/g, "-")}.html`);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold text-white">Financial Report</p>
          <p className="text-xs text-slate-400 mt-0.5">Period: {periodLabel}</p>
        </div>
        <Button onClick={printReport} className="bg-blue-700 hover:bg-blue-600 text-white font-bold">
          🖨 Print / Export PDF
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="bg-emerald-950/60 border border-emerald-800/40 rounded-xl p-3 text-center">
          <p className="text-[10px] text-emerald-500 uppercase tracking-widest font-bold">Total Income</p>
          <p className="text-lg font-black text-emerald-300 mt-1 tabular-nums">{rs(bal.monthlyReceived)}</p>
        </div>
        <div className="bg-red-950/60 border border-red-800/40 rounded-xl p-3 text-center">
          <p className="text-[10px] text-red-500 uppercase tracking-widest font-bold">Total Expenses</p>
          <p className="text-lg font-black text-red-300 mt-1 tabular-nums">{rs(totalExpenses)}</p>
        </div>
        <div className={`border rounded-xl p-3 text-center ${net >= 0 ? "bg-blue-950/60 border-blue-800/40" : "bg-amber-950/60 border-amber-800/40"}`}>
          <p className={`text-[10px] uppercase tracking-widest font-bold ${net >= 0 ? "text-blue-500" : "text-amber-500"}`}>Net Result</p>
          <p className={`text-lg font-black mt-1 tabular-nums ${net >= 0 ? "text-blue-300" : "text-amber-300"}`}>
            {net < 0 ? "−" : ""}{rs(Math.abs(net))}
          </p>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-800/50">
          <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">Fund Account Balances</p>
        </div>
        <div className="grid grid-cols-2 gap-0">
          {POCKET_KEYS.map((k, i) => {
            const meta = POCKET_META[k];
            return (
              <div key={k} className={`p-4 ${i % 2 === 0 ? "border-r border-slate-800" : ""} ${i < 2 ? "border-b border-slate-800" : ""}`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${meta.textColor}`}>{meta.label}</p>
                <p className="text-xl font-black text-white tabular-nums mt-1.5">{rs(bal[k])}</p>
              </div>
            );
          })}
        </div>
        <div className="px-4 py-3 bg-slate-800/50 flex justify-between text-sm">
          <span className="text-slate-400 font-bold">Grand Total</span>
          <span className="font-black text-white tabular-nums">{rs(bal.savings + bal.equipment + bal.expenses + bal.profit)}</span>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-800/50">
          <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">Partners Summary</p>
        </div>
        <div className={`p-4 grid gap-6 text-sm ${(accts?.partners ?? []).length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
          {(accts?.partners ?? []).map((p) => (
            <div key={p.id} className="space-y-1.5">
              <p className="font-black text-white text-base">{p.name}</p>
              <div className="flex justify-between"><span className="text-slate-400">Share</span><span className="font-bold text-slate-300 tabular-nums">{p.profitSharePercentage}%</span></div>
              <div className="flex justify-between border-t border-slate-800 pt-1.5 font-bold">
                <span className="text-slate-300">Profit Earned</span>
                <span className="text-white tabular-nums">{rs(p.share)}</span>
              </div>
            </div>
          ))}
          {(accts?.partners ?? []).length === 0 && (
            <p className="text-slate-500 text-xs col-span-2">No partners configured. Add partners in Settings → Partners.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────── EmptyState ───────────────────────────────────────
function EmptyState({ msg }: { msg: string }) {
  return (
    <div className="border border-dashed border-slate-800 rounded-xl py-8 px-4 text-center text-slate-600 text-sm">
      {msg}
    </div>
  );
}
