import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Plus, Wrench, AlertTriangle, Search, Edit, Trash2, Package, ShoppingCart, Clock, Star, Download, CheckCircle2 } from "lucide-react";
import { format, parseISO, isBefore, addDays, addMonths } from "date-fns";
import { printHtml } from "@/lib/print";

type Equipment = {
  id: number; name: string; brand: string | null; model: string | null;
  category: string; serialNumber: string | null; purchaseDate: string | null;
  purchasePrice: number | null; status: string; condition: string | null;
  lastServicedDate: string | null; nextMaintenance: string | null;
  notes: string | null; isOwned: boolean; createdAt: string;
};

const CATEGORIES = ["camera_body", "lens", "lighting", "audio", "drone", "stabilizer", "memory_storage", "computer", "accessories", "other"];
const CATEGORY_LABELS: Record<string, string> = {
  camera_body: "Camera Body", lens: "Lens", lighting: "Lighting", audio: "Audio",
  drone: "Drone", stabilizer: "Stabilizer / Gimbal", memory_storage: "Memory & Storage",
  computer: "Computer / Editing", accessories: "Accessories", other: "Other",
};
const STATUS_COLORS: Record<string, string> = {
  available:    "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  in_use:       "bg-blue-500/10 text-blue-400 border-blue-500/20",
  maintenance:  "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  needs_repair: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  retired:      "bg-zinc-500/10 text-zinc-400 border-zinc-500/20",
};
const STATUS_LABELS: Record<string, string> = {
  available: "Available", in_use: "In Use", maintenance: "Maintenance",
  needs_repair: "Needs Repair", retired: "Retired",
};
const CONDITION_COLORS: Record<string, string> = {
  excellent: "text-emerald-400", good: "text-primary", fair: "text-yellow-400", poor: "text-red-400",
};

const EMPTY_FORM = {
  name: "", brand: "", model: "", category: "camera_body", serialNumber: "",
  purchaseDate: "", purchasePrice: "", status: "available", condition: "excellent",
  lastServicedDate: "", nextMaintenance: "", notes: "", isOwned: true,
};

const rs = (n: number) => `Rs. ${n.toLocaleString()}`;

// ─── PDF export helpers ────────────────────────────────────────────────────────
function printPDF(html: string, filename: string) {
  printHtml(html, filename);
}

function exportInventoryPDF(items: Equipment[]) {
  const rows = items.map(i => `
    <tr>
      <td class="fw-bold">${i.name}</td>
      <td>${i.brand ?? ""}${i.model ? ` · ${i.model}` : ""}</td>
      <td>${CATEGORY_LABELS[i.category] ?? i.category}</td>
      <td><span class="pill ${i.status === "available" ? "green" : i.status === "needs_repair" ? "red" : "amber"}">${STATUS_LABELS[i.status] ?? i.status}</span></td>
      <td class="text-muted">${i.condition ?? ""}</td>
      <td class="text-muted">${i.serialNumber ?? ""}</td>
      <td class="text-right">${i.purchasePrice != null ? `Rs. ${Number(i.purchasePrice).toLocaleString()}` : "—"}</td>
      <td class="text-muted">${i.nextMaintenance ? format(parseISO(i.nextMaintenance), "MMM d, yyyy") : "—"}</td>
      <td class="text-muted">${i.lastServicedDate ? format(parseISO(i.lastServicedDate), "MMM d, yyyy") : "—"}</td>
    </tr>`).join("");

  const totalValue = items.filter(i => i.purchasePrice != null).reduce((s, i) => s + (i.purchasePrice ?? 0), 0);

  const html = `<!DOCTYPE html><html><head><title>Equipment Inventory</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family: Arial, sans-serif; font-size:11px; color:#111; }
.page { max-width:1100px; margin:0 auto; padding:40px; }
.header { border-bottom:3px solid #0f172a; padding-bottom:16px; margin-bottom:20px; display:flex; justify-content:space-between; align-items:flex-end; }
.title { font-size:22px; font-weight:900; text-transform:uppercase; letter-spacing:-0.5px; }
.subtitle { font-size:10px; color:#64748b; margin-top:4px; }
.meta { text-align:right; font-size:10px; color:#64748b; }
.summary-row { display:flex; gap:20px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 16px; margin-bottom:20px; }
.summary-item .label { font-size:9px; text-transform:uppercase; letter-spacing:1px; color:#94a3b8; font-weight:700; }
.summary-item .val { font-size:15px; font-weight:800; margin-top:2px; }
table { width:100%; border-collapse:collapse; }
th { font-size:9px; text-transform:uppercase; letter-spacing:0.5px; color:#94a3b8; font-weight:700; padding:8px 10px; background:#f8fafc; border-bottom:1px solid #e2e8f0; text-align:left; }
td { padding:8px 10px; border-bottom:1px solid #f1f5f9; vertical-align:top; }
.fw-bold { font-weight:700; }
.text-right { text-align:right; }
.text-muted { color:#94a3b8; }
.pill { display:inline-block; padding:1px 7px; border-radius:999px; font-size:9px; font-weight:700; text-transform:uppercase; }
.green { background:#dcfce7; color:#15803d; }
.amber { background:#fef9c3; color:#854d0e; }
.red { background:#fee2e2; color:#b91c1c; }
.footer { margin-top:30px; border-top:1px solid #e2e8f0; padding-top:10px; font-size:9px; color:#94a3b8; display:flex; justify-content:space-between; }
@media print { .page { padding:24px; } }
</style></head><body><div class="page">
<div class="header">
  <div><div class="title">Equipment Inventory</div><div class="subtitle">Vexon Studios — Owned gear</div></div>
  <div class="meta">Generated: ${format(new Date(), "MMMM d, yyyy")}<br>${items.length} items · Portfolio value: Rs. ${Math.round(totalValue).toLocaleString()}</div>
</div>
<div class="summary-row">
  <div class="summary-item"><div class="label">Total Items</div><div class="val">${items.length}</div></div>
  <div class="summary-item"><div class="label">Portfolio Value</div><div class="val">Rs. ${Math.round(totalValue).toLocaleString()}</div></div>
  <div class="summary-item"><div class="label">Categories</div><div class="val">${new Set(items.map(i => i.category)).size}</div></div>
  <div class="summary-item"><div class="label">Need Attention</div><div class="val">${items.filter(i => i.status === "needs_repair" || i.status === "maintenance").length}</div></div>
</div>
<table>
  <thead><tr>
    <th>Name</th><th>Brand / Model</th><th>Category</th><th>Status</th>
    <th>Condition</th><th>Serial No.</th><th class="text-right">Value</th>
    <th>Next Service</th><th>Last Serviced</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table>
<div class="footer">
  <span>Vexon Studios · Confidential</span>
  <span>Equipment Inventory Report · ${format(new Date(), "MMMM d, yyyy")}</span>
</div>
</div><script>window.print();</script></body></html>`;

  printPDF(html, `Vexon-Inventory-${format(new Date(), "yyyy-MM-dd")}.html`);
}

function exportWishlistPDF(items: Equipment[]) {
  const rows = items.map(i => `
    <tr>
      <td class="fw-bold">${i.name}</td>
      <td>${i.brand ?? ""}${i.model ? ` · ${i.model}` : ""}</td>
      <td>${CATEGORY_LABELS[i.category] ?? i.category}</td>
      <td class="text-right est-price">${i.purchasePrice != null ? `Rs. ${Number(i.purchasePrice).toLocaleString()}` : "—"}</td>
      <td class="text-muted">${i.purchaseDate ? format(parseISO(i.purchaseDate), "MMM d, yyyy") : "—"}</td>
      <td class="text-muted">${i.notes ?? ""}</td>
    </tr>`).join("");

  const totalEst = items.filter(i => i.purchasePrice != null).reduce((s, i) => s + (i.purchasePrice ?? 0), 0);

  const html = `<!DOCTYPE html><html><head><title>Equipment Wishlist</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family: Arial, sans-serif; font-size:11px; color:#111; }
.page { max-width:900px; margin:0 auto; padding:40px; }
.header { border-bottom:3px solid #ea580c; padding-bottom:16px; margin-bottom:20px; display:flex; justify-content:space-between; align-items:flex-end; }
.title { font-size:22px; font-weight:900; text-transform:uppercase; letter-spacing:-0.5px; color:#ea580c; }
.subtitle { font-size:10px; color:#64748b; margin-top:4px; }
.meta { text-align:right; font-size:10px; color:#64748b; }
.summary-row { display:flex; gap:20px; background:#fff7ed; border:1px solid #fed7aa; border-radius:8px; padding:10px 16px; margin-bottom:20px; }
.summary-item .label { font-size:9px; text-transform:uppercase; letter-spacing:1px; color:#9a3412; font-weight:700; }
.summary-item .val { font-size:15px; font-weight:800; margin-top:2px; color:#ea580c; }
table { width:100%; border-collapse:collapse; }
th { font-size:9px; text-transform:uppercase; letter-spacing:0.5px; color:#94a3b8; font-weight:700; padding:8px 10px; background:#f8fafc; border-bottom:1px solid #e2e8f0; text-align:left; }
td { padding:8px 10px; border-bottom:1px solid #f1f5f9; vertical-align:top; }
.fw-bold { font-weight:700; }
.text-right { text-align:right; }
.text-muted { color:#94a3b8; }
.est-price { font-weight:800; color:#ea580c; }
.footer { margin-top:30px; border-top:1px solid #e2e8f0; padding-top:10px; font-size:9px; color:#94a3b8; display:flex; justify-content:space-between; }
@media print { .page { padding:24px; } }
</style></head><body><div class="page">
<div class="header">
  <div><div class="title">Equipment Wishlist</div><div class="subtitle">Vexon Studios — Items to purchase</div></div>
  <div class="meta">Generated: ${format(new Date(), "MMMM d, yyyy")}<br>${items.length} items · Est. total: Rs. ${Math.round(totalEst).toLocaleString()}</div>
</div>
<div class="summary-row">
  <div class="summary-item"><div class="label">Items to Buy</div><div class="val">${items.length}</div></div>
  <div class="summary-item"><div class="label">Estimated Total</div><div class="val">Rs. ${Math.round(totalEst).toLocaleString()}</div></div>
</div>
<table>
  <thead><tr>
    <th>Name</th><th>Brand / Model</th><th>Category</th>
    <th class="text-right">Est. Price</th><th>Target Date</th><th>Notes</th>
  </tr></thead>
  <tbody>${rows}</tbody>
</table>
<div class="footer">
  <span>Vexon Studios · Wishlist</span>
  <span>Equipment Wishlist · ${format(new Date(), "MMMM d, yyyy")}</span>
</div>
</div><script>window.print();</script></body></html>`;

  printPDF(html, `Vexon-Wishlist-${format(new Date(), "yyyy-MM-dd")}.html`);
}

export default function Equipment() {
  const { toast } = useToast();
  const [items, setItems] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/equipment");
      setItems(await res.json());
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  function openAdd(owned: boolean) {
    setEditing(null);
    setForm({ ...EMPTY_FORM, isOwned: owned });
    setDialogOpen(true);
  }

  function openEdit(item: Equipment) {
    setEditing(item);
    setForm({
      name: item.name, brand: item.brand || "", model: item.model || "",
      category: item.category, serialNumber: item.serialNumber || "",
      purchaseDate: item.purchaseDate || "", purchasePrice: item.purchasePrice != null ? String(item.purchasePrice) : "",
      status: item.status, condition: item.condition || "excellent",
      lastServicedDate: item.lastServicedDate || "", nextMaintenance: item.nextMaintenance || "",
      notes: item.notes || "", isOwned: item.isOwned,
    });
    setDialogOpen(true);
  }

  function handleLastServicedChange(value: string) {
    let nextMaint = form.nextMaintenance;
    if (value) {
      try {
        nextMaint = format(addMonths(parseISO(value), 6), "yyyy-MM-dd");
      } catch {}
    }
    setForm({ ...form, lastServicedDate: value, nextMaintenance: nextMaint });
  }

  async function save() {
    if (!form.name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const body = {
        ...form,
        purchasePrice: form.purchasePrice ? Number(form.purchasePrice) : null,
        serialNumber: form.serialNumber || null, brand: form.brand || null, model: form.model || null,
        purchaseDate: form.purchaseDate || null, lastServicedDate: form.lastServicedDate || null,
        nextMaintenance: form.nextMaintenance || null, notes: form.notes || null,
      };
      if (editing) {
        await fetch(`/api/equipment/${editing.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        toast({ title: "Equipment updated" });
      } else {
        await fetch("/api/equipment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        toast({ title: form.isOwned ? "Equipment added" : "Added to wishlist" });
      }
      setDialogOpen(false);
      load();
    } catch { toast({ title: "Failed to save", variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function remove(id: number) {
    if (!confirm("Delete this equipment item?")) return;
    await fetch(`/api/equipment/${id}`, { method: "DELETE" });
    toast({ title: "Deleted" });
    load();
  }

  async function markPurchased(id: number, name: string) {
    if (!confirm(`Mark "${name}" as purchased and move to inventory?`)) return;
    const res = await fetch(`/api/equipment/${id}/mark-purchased`, { method: "POST" });
    if (res.ok) {
      toast({ title: "Moved to inventory", description: `${name} has been marked as purchased.` });
      load();
    } else {
      toast({ title: "Failed", variant: "destructive" });
    }
  }

  function filtered(owned: boolean) {
    return items.filter((i) => {
      if (i.isOwned !== owned) return false;
      if (search && !i.name.toLowerCase().includes(search.toLowerCase()) && !i.brand?.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterCat !== "all" && i.category !== filterCat) return false;
      if (!owned && filterStatus !== "all") return true;
      if (filterStatus !== "all" && i.status !== filterStatus) return false;
      return true;
    });
  }

  function isMaintenanceSoon(date: string | null) {
    if (!date) return false;
    try { return isBefore(parseISO(date), addDays(new Date(), 14)); }
    catch { return false; }
  }

  function isMaintenanceOverdue(date: string | null) {
    if (!date) return false;
    try { return isBefore(parseISO(date), new Date()); }
    catch { return false; }
  }

  const owned    = filtered(true);
  const wishlist = filtered(false);
  const maintenanceDue = items.filter((i) => i.isOwned && isMaintenanceSoon(i.nextMaintenance));

  const portfolioValue   = items.filter((i) =>  i.isOwned && i.purchasePrice != null).reduce((s, i) => s + (i.purchasePrice ?? 0), 0);
  const wishlistEstimated = items.filter((i) => !i.isOwned && i.purchasePrice != null).reduce((s, i) => s + (i.purchasePrice ?? 0), 0);
  const needsAttention   = items.filter((i) =>  i.isOwned && (i.status === "needs_repair" || i.status === "maintenance")).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Equipment Manager</h1>
          <p className="text-muted-foreground mt-1">Track owned gear, maintenance schedules, and purchase wishlist.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Owned Items</div>
          <div className="text-2xl font-bold mt-1">{items.filter((i) => i.isOwned).length}</div>
          <div className="text-xs text-muted-foreground mt-1">Active inventory</div>
        </CardContent></Card>
        <Card className="border-primary/20"><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Portfolio Value</div>
          <div className="text-2xl font-bold mt-1 text-primary">{rs(portfolioValue)}</div>
          <div className="text-xs text-muted-foreground mt-1">Owned gear only</div>
        </CardContent></Card>
        <Card className={maintenanceDue.length > 0 ? "border-yellow-500/30" : ""}><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Maintenance Due</div>
          <div className={`text-2xl font-bold mt-1 ${maintenanceDue.length > 0 ? "text-yellow-400" : ""}`}>{maintenanceDue.length}</div>
          <div className="text-xs text-muted-foreground mt-1">Within 14 days</div>
        </CardContent></Card>
        <Card className="border-orange-500/10"><CardContent className="pt-5">
          <div className="text-sm text-muted-foreground">Wishlist Est. Cost</div>
          <div className="text-2xl font-bold mt-1 text-orange-400">{rs(wishlistEstimated)}</div>
          <div className="text-xs text-muted-foreground mt-1">{items.filter((i) => !i.isOwned).length} items to buy</div>
        </CardContent></Card>
      </div>

      {/* Maintenance Alerts */}
      {maintenanceDue.length > 0 && (
        <Card className="border-yellow-500/30 bg-yellow-500/5">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-yellow-400 font-semibold mb-2">
              <AlertTriangle className="w-4 h-4" />Maintenance Due Soon
            </div>
            <div className="flex flex-wrap gap-2">
              {maintenanceDue.map((i) => (
                <span key={i.id} className={`text-xs px-3 py-1 rounded-full border ${isMaintenanceOverdue(i.nextMaintenance) ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-yellow-500/10 text-yellow-300 border-yellow-500/20"}`}>
                  {i.name} — {i.nextMaintenance ? format(parseISO(i.nextMaintenance), "MMM d") : "overdue"}
                  {isMaintenanceOverdue(i.nextMaintenance) && " ⚠ OVERDUE"}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center bg-card p-4 rounded-lg border">
        <div className="flex-1 min-w-[180px] relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search equipment..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* ── TABS ── */}
      <Tabs defaultValue="owned">
        <TabsList>
          <TabsTrigger value="owned" className="flex items-center gap-2">
            <Package className="w-4 h-4" />Owned Inventory
            <Badge variant="secondary" className="ml-1 text-[10px]">{items.filter((i) => i.isOwned).length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="wishlist" className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" />Wishlist / To Purchase
            <Badge variant="outline" className="ml-1 text-[10px] border-orange-500/40 text-orange-400">{items.filter((i) => !i.isOwned).length}</Badge>
          </TabsTrigger>
        </TabsList>

        {/* ─── OWNED TAB ─── */}
        <TabsContent value="owned" className="mt-4">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div className="text-sm text-muted-foreground">
              <span className="font-semibold text-white">{owned.length}</span> items · Portfolio Value:&nbsp;
              <span className="font-bold text-primary">{rs(portfolioValue)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => exportInventoryPDF(owned.length > 0 ? owned : items.filter(i => i.isOwned))}>
                <Download className="w-4 h-4 mr-1.5" />Export PDF
              </Button>
              <Button onClick={() => openAdd(true)}>
                <Plus className="w-4 h-4 mr-2" />Add Equipment
              </Button>
            </div>
          </div>
          {loading ? <div className="text-center p-8 text-muted-foreground animate-pulse">Loading...</div> : owned.length === 0 ? (
            <Card><CardContent className="p-12 text-center">
              <Wrench className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
              <p className="text-muted-foreground">No owned equipment found. Add your first item.</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-3">
              {owned.map((item) => (
                <OwnedEquipmentCard key={item.id} item={item} onEdit={openEdit} onDelete={remove}
                  maintenanceSoon={isMaintenanceSoon(item.nextMaintenance)}
                  maintenanceOverdue={isMaintenanceOverdue(item.nextMaintenance)} />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ─── WISHLIST TAB ─── */}
        <TabsContent value="wishlist" className="mt-4">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div className="text-sm text-muted-foreground">
              <span className="font-semibold text-white">{wishlist.length}</span> items · Estimated Cost:&nbsp;
              <span className="font-bold text-orange-400">{rs(wishlistEstimated)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => exportWishlistPDF(wishlist.length > 0 ? wishlist : items.filter(i => !i.isOwned))}>
                <Download className="w-4 h-4 mr-1.5" />Export PDF
              </Button>
              <Button variant="outline" onClick={() => openAdd(false)}>
                <Plus className="w-4 h-4 mr-2" />Add to Wishlist
              </Button>
            </div>
          </div>
          {loading ? <div className="text-center p-8 text-muted-foreground animate-pulse">Loading...</div> : wishlist.length === 0 ? (
            <Card><CardContent className="p-12 text-center">
              <ShoppingCart className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-20" />
              <p className="text-muted-foreground">No items on wishlist yet.</p>
            </CardContent></Card>
          ) : (
            <div className="grid gap-3">
              {wishlist.map((item) => (
                <WishlistEquipmentCard key={item.id} item={item} onEdit={openEdit} onDelete={remove}
                  onMarkPurchased={markPurchased} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Equipment" : form.isOwned ? "Add Owned Equipment" : "Add to Wishlist"}</DialogTitle>
            <DialogDescription className="sr-only">Fill in the equipment details and save</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 mt-2">
            <div className="col-span-2">
              <label className="text-sm font-medium mb-1 block">Name *</label>
              <Input placeholder="e.g. Sony A7 III" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Brand</label>
              <Input placeholder="Sony, Canon, DJI..." value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Model</label>
              <Input placeholder="Model number" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Category</label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Serial Number</label>
              <Input placeholder="SN-XXXX" value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">{form.isOwned ? "Purchase Date" : "Target Date"}</label>
              <Input type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">{form.isOwned ? "Purchase Price (Rs.)" : "Estimated Price (Rs.)"}</label>
              <Input type="number" placeholder="0" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
            </div>
            {form.isOwned && (
              <>
                <div>
                  <label className="text-sm font-medium mb-1 block">Status</label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{Object.entries(STATUS_LABELS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Condition</label>
                  <Select value={form.condition} onValueChange={(v) => setForm({ ...form, condition: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="excellent">Excellent</SelectItem>
                      <SelectItem value="good">Good</SelectItem>
                      <SelectItem value="fair">Fair</SelectItem>
                      <SelectItem value="poor">Poor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Last Serviced Date</label>
                  <Input type="date" value={form.lastServicedDate}
                    onChange={(e) => handleLastServicedChange(e.target.value)} />
                  <p className="text-[11px] text-muted-foreground mt-1">Setting this auto-calculates Next Service (+6 months)</p>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Next Maintenance Date</label>
                  <Input type="date" value={form.nextMaintenance} onChange={(e) => setForm({ ...form, nextMaintenance: e.target.value })} />
                </div>
              </>
            )}
            <div className={form.isOwned ? "" : "col-span-2"}>
              <label className="text-sm font-medium mb-1 block">Notes</label>
              <Input placeholder="Any additional notes..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="col-span-2">
              <Button className="w-full" onClick={save} disabled={saving}>
                {saving ? "Saving..." : editing ? "Save Changes" : form.isOwned ? "Add to Inventory" : "Add to Wishlist"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Owned Equipment Card ──────────────────────────────────────────────────────
function OwnedEquipmentCard({ item, onEdit, onDelete, maintenanceSoon, maintenanceOverdue }: {
  item: Equipment; onEdit: (i: Equipment) => void; onDelete: (id: number) => void;
  maintenanceSoon: boolean; maintenanceOverdue: boolean;
}) {
  return (
    <Card className={`transition-colors ${maintenanceOverdue ? "border-red-500/30" : maintenanceSoon ? "border-yellow-500/30" : ""}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-base">{item.name}</span>
              {item.brand && <span className="text-xs text-muted-foreground">{item.brand}{item.model ? ` · ${item.model}` : ""}</span>}
              <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[item.status] || "bg-muted text-muted-foreground"}`}>
                {STATUS_LABELS[item.status] || item.status}
              </span>
              {maintenanceOverdue && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />Maintenance Overdue
                </span>
              )}
              {!maintenanceOverdue && maintenanceSoon && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />Service Due Soon
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
              <span className="capitalize">{CATEGORY_LABELS[item.category] || item.category}</span>
              {item.condition && <span className={CONDITION_COLORS[item.condition] || ""}>{item.condition.charAt(0).toUpperCase() + item.condition.slice(1)} condition</span>}
              {item.serialNumber && <span className="font-mono text-xs">SN: {item.serialNumber}</span>}
              {item.purchasePrice != null && <span className="font-semibold text-foreground">Rs. {Number(item.purchasePrice).toLocaleString()}</span>}
              {item.lastServicedDate && (
                <span className="flex items-center gap-1 text-emerald-500/70">
                  <CheckCircle2 className="w-3 h-3" />Serviced: {format(parseISO(item.lastServicedDate), "MMM d, yyyy")}
                </span>
              )}
              {item.nextMaintenance && (
                <span className={`flex items-center gap-1 ${maintenanceOverdue ? "text-red-400" : maintenanceSoon ? "text-yellow-400" : ""}`}>
                  <Clock className="w-3 h-3" />Next: {format(parseISO(item.nextMaintenance), "MMM d, yyyy")}
                </span>
              )}
            </div>
            {item.notes && <p className="text-xs text-muted-foreground mt-2 italic">{item.notes}</p>}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="icon" onClick={() => onEdit(item)}><Edit className="w-4 h-4" /></Button>
            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => onDelete(item.id)}><Trash2 className="w-4 h-4" /></Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Wishlist Card ─────────────────────────────────────────────────────────────
function WishlistEquipmentCard({ item, onEdit, onDelete, onMarkPurchased }: {
  item: Equipment; onEdit: (i: Equipment) => void; onDelete: (id: number) => void;
  onMarkPurchased: (id: number, name: string) => void;
}) {
  return (
    <div className="relative border border-dashed border-orange-500/30 bg-orange-950/10 rounded-xl p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <ShoppingCart className="w-4 h-4 text-orange-400 shrink-0" />
            <span className="font-semibold text-base">{item.name}</span>
            {item.brand && <span className="text-xs text-muted-foreground">{item.brand}{item.model ? ` · ${item.model}` : ""}</span>}
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/30">
              WISHLIST
            </span>
          </div>
          <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
            <span>{CATEGORY_LABELS[item.category] || item.category}</span>
            {item.purchasePrice != null && (
              <span className="flex items-center gap-1 font-semibold text-orange-300">
                <Star className="w-3 h-3" />Est. Rs. {Number(item.purchasePrice).toLocaleString()}
              </span>
            )}
            {item.purchaseDate && <span>Target: {format(parseISO(item.purchaseDate), "MMM d, yyyy")}</span>}
          </div>
          {item.notes && <p className="text-xs text-muted-foreground mt-2 italic">{item.notes}</p>}
        </div>
        <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onMarkPurchased(item.id, item.name)}
            className="text-xs border-emerald-700/50 text-emerald-400 hover:bg-emerald-950/40 hover:text-emerald-300 h-7 px-2"
          >
            <CheckCircle2 className="w-3 h-3 mr-1" />Purchased
          </Button>
          <Button variant="ghost" size="icon" onClick={() => onEdit(item)}><Edit className="w-4 h-4" /></Button>
          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => onDelete(item.id)}><Trash2 className="w-4 h-4" /></Button>
        </div>
      </div>
    </div>
  );
}
