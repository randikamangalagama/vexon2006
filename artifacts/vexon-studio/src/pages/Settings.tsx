import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSettings, useUpdateSettings } from "@/hooks/use-settings";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings2, Building2, Phone, Mail, MapPin, Save, Users, Plus, Pencil, Trash2, X, Check, PieChart, Upload, Image } from "lucide-react";

const BASE = "/api";

// ─── Branding schema ─────────────────────────────────────────────────────────
const brandingSchema = z.object({
  studio_name:    z.string().min(1, "Studio name is required"),
  studio_phone:   z.string().min(1, "Phone is required"),
  studio_email:   z.string().email("Enter a valid email"),
  studio_address: z.string().min(1, "Address is required"),
});
type BrandingValues = z.infer<typeof brandingSchema>;

// ─── Partner type ─────────────────────────────────────────────────────────────
type Partner = {
  id: number;
  name: string;
  profitSharePercentage: number;
  isActive: boolean;
  role: string | null;
};

// ─── Budget Splits Tab ────────────────────────────────────────────────────────
function BudgetSplitsTab() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: settingsRaw } = useSettings();
  const updateSettings = useUpdateSettings();

  const settings: Record<string, string> = (settingsRaw as Record<string, string>) ?? {};
  const [savPct, setSavPct] = useState(25);
  const [equPct, setEquPct] = useState(25);
  const [expPct, setExpPct] = useState(25);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settingsRaw) {
      setSavPct(parseFloat(settings.split_savings  ?? "25"));
      setEquPct(parseFloat(settings.split_equipment ?? "25"));
      setExpPct(parseFloat(settings.split_expenses  ?? "25"));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsRaw]);

  const proPct = Math.max(0, 100 - savPct - equPct - expPct);
  const total  = savPct + equPct + expPct;
  const valid  = total <= 100 && savPct >= 0 && equPct >= 0 && expPct >= 0;

  async function handleSave() {
    if (!valid) return;
    setSaving(true);
    try {
      await updateSettings.mutateAsync({
        split_savings:   String(savPct),
        split_equipment: String(equPct),
        split_expenses:  String(expPct),
      });
      qc.invalidateQueries({ queryKey: ["budget-accounts"] });
      qc.invalidateQueries({ queryKey: ["budget-pockets"] });
      toast({ title: "Budget splits saved", description: "New rates apply to all pocket calculations." });
    } finally {
      setSaving(false);
    }
  }

  const sliders: { label: string; key: string; color: string; val: number; set: (n: number) => void }[] = [
    { label: "Savings",   key: "sav", color: "text-emerald-400", val: savPct, set: setSavPct },
    { label: "Equipment", key: "equ", color: "text-orange-400",  val: equPct, set: setEquPct },
    { label: "Expenses",  key: "exp", color: "text-violet-400",  val: expPct, set: setExpPct },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><PieChart className="w-4 h-4" /> Budget Split Rates</CardTitle>
        <CardDescription>
          Define how total income is allocated across the 4 pockets. Partners automatically receive the remaining %.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          {sliders.map(({ label, key, color, val, set }) => (
            <div key={key} className="flex items-center gap-4">
              <span className={`w-24 text-sm font-semibold shrink-0 ${color}`}>{label}</span>
              <Input
                type="number" min={0} max={100} step={1}
                value={val}
                onChange={(e) => set(Math.max(0, Math.min(100, Number(e.target.value))))}
                className="w-24"
              />
              <span className="text-sm text-muted-foreground">%</span>
              <div className="flex-1 bg-muted rounded-full h-2">
                <div className={`h-2 rounded-full transition-all ${
                  label === "Savings" ? "bg-emerald-500" : label === "Equipment" ? "bg-orange-500" : "bg-violet-500"
                }`} style={{ width: `${val}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <span className="w-24 text-sm font-semibold shrink-0 text-rose-400">Partners</span>
          <span className="w-24 text-center text-sm font-black text-rose-300 border border-rose-500/30 rounded-md py-1 bg-rose-950/20">
            {proPct}%
          </span>
          <span className="text-sm text-muted-foreground">% (auto-computed)</span>
          <div className="flex-1 bg-muted rounded-full h-2">
            <div className="h-2 rounded-full bg-rose-500 transition-all" style={{ width: `${proPct}%` }} />
          </div>
        </div>

        {!valid && (
          <p className="text-sm text-red-500 font-medium">
            Savings + Equipment + Expenses must not exceed 100% (currently {total}%).
          </p>
        )}
        {valid && (
          <p className="text-sm text-muted-foreground">
            Total split: {total}% allocated + {proPct}% partners = 100%
          </p>
        )}

        <Button onClick={handleSave} disabled={!valid || saving} className="flex items-center gap-2">
          <Save className="w-4 h-4" />
          {saving ? "Saving…" : "Save Split Rates"}
        </Button>
      </CardContent>
    </Card>
  );
}

// ─── Hook helpers ─────────────────────────────────────────────────────────────
function usePartners() {
  return useQuery<Partner[]>({
    queryKey: ["partners"],
    queryFn: () => fetch(`${BASE}/partners`).then((r) => r.json()),
  });
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Settings() {
  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <Settings2 className="w-7 h-7 text-primary" />
          Studio Settings
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage studio branding, logo, and profit-sharing partners.
        </p>
      </div>

      <Separator />

      <Tabs defaultValue="branding">
        <TabsList className="mb-6">
          <TabsTrigger value="branding" className="flex items-center gap-2">
            <Building2 className="w-4 h-4" /> Branding
          </TabsTrigger>
          <TabsTrigger value="partners" className="flex items-center gap-2">
            <Users className="w-4 h-4" /> Partners
          </TabsTrigger>
          <TabsTrigger value="splits" className="flex items-center gap-2">
            <PieChart className="w-4 h-4" /> Budget Splits
          </TabsTrigger>
        </TabsList>

        <TabsContent value="branding">
          <BrandingTab />
        </TabsContent>

        <TabsContent value="partners">
          <PartnersTab />
        </TabsContent>

        <TabsContent value="splits">
          <BudgetSplitsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ─── Branding Tab ─────────────────────────────────────────────────────────────
function BrandingTab() {
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoBase64, setLogoBase64] = useState<string | null>(null);
  const [logoUploading, setLogoUploading] = useState(false);

  const form = useForm<BrandingValues>({
    resolver: zodResolver(brandingSchema),
    defaultValues: { studio_name: "", studio_phone: "", studio_email: "", studio_address: "" },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        studio_name:    settings.studio_name    ?? "",
        studio_phone:   settings.studio_phone   ?? "",
        studio_email:   settings.studio_email   ?? "",
        studio_address: settings.studio_address ?? "",
      });
      if (settings.studio_logo) {
        setLogoPreview(settings.studio_logo as string);
      }
    }
  }, [settings, form]);

  function handleLogoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Please use an image under 5 MB.", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setLogoPreview(result);
      setLogoBase64(result);
    };
    reader.readAsDataURL(file);
  }

  async function removeLogo() {
    setLogoPreview(null);
    setLogoBase64("REMOVE");
  }

  async function onSubmit(values: BrandingValues) {
    const payload: Record<string, string> = { ...values };
    if (logoBase64 === "REMOVE") payload.studio_logo = "";
    else if (logoBase64) payload.studio_logo = logoBase64;

    updateSettings.mutate(payload as any, {
      onSuccess: () => {
        toast({ title: "Settings saved", description: "Studio branding updated successfully." });
        setLogoBase64(null);
      },
      onError: () => toast({ title: "Save failed", description: "Could not save settings.", variant: "destructive" }),
    });
  }

  if (isLoading) {
    return <div className="animate-pulse p-8 text-center text-muted-foreground">Loading settings...</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="w-5 h-5 text-primary" />
          Branding &amp; Contact
        </CardTitle>
        <CardDescription>
          This information will be printed on every invoice, bill, and monthly report.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Logo Upload Section */}
        <div className="mb-6 p-4 rounded-xl border border-dashed border-slate-700 bg-slate-900/40">
          <div className="flex items-center gap-2 mb-3">
            <Image className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold">Studio Logo</span>
            <span className="text-xs text-muted-foreground">(shown on invoices &amp; reports)</span>
          </div>
          {logoPreview ? (
            <div className="flex items-center gap-4">
              <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-sm">
                <img src={logoPreview} alt="Studio logo" className="max-h-16 max-w-40 object-contain" />
              </div>
              <div className="space-y-2">
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-1.5" />Change Logo
                </Button>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive block" onClick={removeLogo}>
                  Remove Logo
                </Button>
              </div>
            </div>
          ) : (
            <div
              className="flex flex-col items-center justify-center gap-2 py-8 cursor-pointer rounded-lg hover:bg-slate-800/40 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-8 h-8 text-slate-500" />
              <p className="text-sm text-slate-400">Click to upload logo</p>
              <p className="text-xs text-slate-600">PNG, JPG, SVG up to 5 MB</p>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleLogoFile}
          />
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <FormField control={form.control} name="studio_name" render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-muted-foreground" /> Studio Name
                </FormLabel>
                <FormControl><Input placeholder="e.g. Vexon Studios" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="studio_phone" render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-muted-foreground" /> Phone Number
                </FormLabel>
                <FormControl><Input placeholder="e.g. +94 77 000 0000" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="studio_email" render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-muted-foreground" /> Email Address
                </FormLabel>
                <FormControl><Input placeholder="e.g. hello@vexonstudios.com" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="studio_address" render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" /> Address
                </FormLabel>
                <FormControl><Input placeholder="e.g. Colombo, Sri Lanka" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <div className="pt-2">
              <Button type="submit" disabled={updateSettings.isPending} className="w-full sm:w-auto">
                <Save className="w-4 h-4 mr-2" />
                {updateSettings.isPending ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

// ─── Partners Tab ─────────────────────────────────────────────────────────────
function PartnersTab() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: partners = [], isLoading } = usePartners();

  const [addName, setAddName] = useState("");
  const [addPct,  setAddPct]  = useState("");
  const [addRole, setAddRole] = useState("");

  const [editingId,   setEditingId]   = useState<number | null>(null);
  const [editName,    setEditName]    = useState("");
  const [editPct,     setEditPct]     = useState("");
  const [editRole,    setEditRole]    = useState("");

  const totalPct = partners.filter(p => p.isActive).reduce((s, p) => s + p.profitSharePercentage, 0);
  const isValid  = Math.abs(totalPct - 100) < 0.01;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["partners"] });
    qc.invalidateQueries({ queryKey: ["budget-pockets"] });
  };

  const addMut = useMutation({
    mutationFn: (body: { name: string; profitSharePercentage: number; role?: string }) =>
      fetch(`${BASE}/partners`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: (data) => {
      if (data.error) { toast({ title: "Error", description: data.error, variant: "destructive" }); return; }
      toast({ title: "Partner added", description: `${data.name} added successfully.` });
      setAddName(""); setAddPct(""); setAddRole("");
      refresh();
    },
    onError: () => toast({ title: "Failed to add partner", variant: "destructive" }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, body }: { id: number; body: { name: string; profitSharePercentage: number; role?: string } }) =>
      fetch(`${BASE}/partners/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: () => {
      toast({ title: "Partner updated" });
      setEditingId(null);
      refresh();
    },
    onError: () => toast({ title: "Failed to update partner", variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: number) =>
      fetch(`${BASE}/partners/${id}`, { method: "DELETE" }).then((r) => r.json()),
    onSuccess: () => {
      toast({ title: "Partner removed" });
      refresh();
    },
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      fetch(`${BASE}/partners/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      }).then((r) => r.json()),
    onSuccess: refresh,
  });

  function startEdit(p: Partner) {
    setEditingId(p.id);
    setEditName(p.name);
    setEditPct(String(p.profitSharePercentage));
    setEditRole(p.role ?? "");
  }

  function saveEdit(id: number) {
    const pct = parseFloat(editPct);
    if (!editName.trim() || isNaN(pct)) return;
    updateMut.mutate({ id, body: { name: editName.trim(), profitSharePercentage: pct, role: editRole.trim() || undefined } });
  }

  function handleAdd() {
    const pct = parseFloat(addPct);
    if (!addName.trim() || isNaN(pct) || pct <= 0) return;
    addMut.mutate({ name: addName.trim(), profitSharePercentage: pct, role: addRole.trim() || undefined });
  }

  if (isLoading) {
    return <div className="animate-pulse p-8 text-center text-muted-foreground">Loading partners...</div>;
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Profit-Sharing Partners
          </CardTitle>
          <CardDescription>
            Define how the Partners Pool is split among active partners. Active partners' shares must total 100%.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">

          {/* Total indicator */}
          <div className={`flex items-center justify-between rounded-lg px-4 py-3 text-sm font-bold border ${isValid ? "bg-emerald-950/30 border-emerald-800/40 text-emerald-400" : "bg-amber-950/30 border-amber-700/40 text-amber-400"}`}>
            <span>Active partners total share</span>
            <span className="text-base tabular-nums">{totalPct.toFixed(1)}%{isValid ? " ✓" : " — must equal 100%"}</span>
          </div>

          {/* Partner rows */}
          <div className="space-y-2">
            {partners.map((p) => (
              <div key={p.id} className={`rounded-xl border px-4 py-3 transition-all ${p.isActive ? "bg-slate-900 border-rose-500/20" : "bg-slate-950 border-slate-800 opacity-60"}`}>
                {editingId === p.id ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-rose-950 border border-rose-700/50 flex items-center justify-center font-black text-rose-300 text-sm shrink-0">
                        {editName[0]?.toUpperCase() ?? p.name[0]}
                      </div>
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-8 text-sm bg-slate-800 border-slate-600 text-white flex-1"
                        placeholder="Name"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <Input
                          value={editPct}
                          onChange={(e) => setEditPct(e.target.value)}
                          type="number" min="0" max="100" step="0.1"
                          className="h-8 w-20 text-sm bg-slate-800 border-slate-600 text-white text-center"
                        />
                        <span className="text-slate-400 text-sm">%</span>
                      </div>
                      <button onClick={() => saveEdit(p.id)} className="text-emerald-400 hover:text-emerald-300" title="Save">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => setEditingId(null)} className="text-slate-500 hover:text-slate-300" title="Cancel">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3 pl-11">
                      <Input
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="h-8 text-sm bg-slate-800 border-slate-600 text-white flex-1"
                        placeholder="Role (e.g. Photographer, Videographer)"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-rose-950 border border-rose-700/50 flex items-center justify-center font-black text-rose-300 text-sm shrink-0">
                      {p.name[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-white text-sm">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.role ? p.role : (p.isActive ? "Active partner" : "Inactive")}</p>
                    </div>
                    <span className="font-black text-white tabular-nums text-sm">{p.profitSharePercentage.toFixed(1)}%</span>
                    <button
                      onClick={() => toggleMut.mutate({ id: p.id, isActive: !p.isActive })}
                      className={`text-xs px-2 py-0.5 rounded-full border font-bold transition-colors ${p.isActive ? "border-emerald-700/40 text-emerald-500 hover:bg-emerald-950/40" : "border-slate-700 text-slate-500 hover:text-slate-300"}`}
                    >
                      {p.isActive ? "Active" : "Inactive"}
                    </button>
                    <button onClick={() => startEdit(p)} className="text-slate-500 hover:text-blue-400 transition-colors" title="Edit">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => deleteMut.mutate(p.id)} className="text-slate-600 hover:text-red-400 transition-colors" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {partners.length === 0 && (
              <div className="border border-dashed border-slate-800 rounded-xl py-8 text-center text-slate-600 text-sm">
                No partners yet. Add one below.
              </div>
            )}
          </div>

          {/* Add partner row */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl px-4 py-3 space-y-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Add New Partner</p>
            <div className="flex items-center gap-3">
              <Input
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder="Partner name"
                className="h-8 text-sm bg-slate-800 border-slate-700 text-white flex-1"
                onKeyDown={(e) => e.key === "Enter" && handleAdd()}
              />
              <div className="flex items-center gap-1 shrink-0">
                <Input
                  value={addPct}
                  onChange={(e) => setAddPct(e.target.value)}
                  type="number" min="0" max="100" step="0.1"
                  placeholder="50"
                  className="h-8 w-20 text-sm bg-slate-800 border-slate-700 text-white text-center"
                  onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                />
                <span className="text-slate-400 text-sm">%</span>
              </div>
              <Button
                size="sm"
                onClick={handleAdd}
                disabled={!addName.trim() || !addPct || addMut.isPending}
                className="bg-rose-700 hover:bg-rose-600 text-white font-bold h-8 px-3 shrink-0"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <Input
              value={addRole}
              onChange={(e) => setAddRole(e.target.value)}
              placeholder="Role (optional — e.g. Photographer, Videographer)"
              className="h-8 text-sm bg-slate-800 border-slate-700 text-white"
            />
          </div>

          {!isValid && partners.length > 0 && (
            <div className="bg-amber-950/40 border border-amber-700/40 rounded-lg px-4 py-3 text-sm text-amber-400">
              <strong>Active partner shares must total 100%</strong> — currently {totalPct.toFixed(1)}%. The Budget Partners tab will show inaccurate data until corrected.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
