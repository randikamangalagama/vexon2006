import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2, Package, Camera, Video, Layers, ToggleLeft, ToggleRight } from "lucide-react";
import {
  useListPackages, getListPackagesQueryKey,
  useCreatePackage, useUpdatePackage, useDeletePackage,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const SERVICE_TYPES = [
  { value: "photography", label: "Photography", icon: Camera },
  { value: "videography", label: "Videography", icon: Video },
  { value: "both", label: "Photography & Video", icon: Layers },
];

const SERVICE_LABELS: Record<string, string> = {
  photography: "Photography", videography: "Videography", both: "Photo & Video",
};

const SERVICE_COLORS: Record<string, string> = {
  photography: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  videography: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  both: "bg-amber-500/10 text-amber-400 border-amber-500/20",
};

const EMPTY_FORM = {
  serviceType: "photography",
  subType: "",
  name: "",
  price: "",
  description: "",
  isActive: true,
};

type FormState = typeof EMPTY_FORM;

export default function Packages() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [filterType, setFilterType] = useState<string>("all");

  const { data: packages = [], isLoading } = useListPackages({
    query: { queryKey: getListPackagesQueryKey() },
  });

  const createPkg = useCreatePackage();
  const updatePkg = useUpdatePackage();
  const deletePkg = useDeletePackage();

  function openAdd() {
    setForm(EMPTY_FORM);
    setEditId(null);
    setDialogOpen(true);
  }

  function openEdit(pkg: any) {
    setForm({
      serviceType: pkg.serviceType,
      subType: pkg.subType || "",
      name: pkg.name,
      price: String(pkg.price),
      description: pkg.description || "",
      isActive: pkg.isActive,
    });
    setEditId(pkg.id);
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.name.trim() || !form.serviceType || !form.price) {
      toast({ title: "Please fill in required fields", variant: "destructive" });
      return;
    }
    const body = {
      serviceType: form.serviceType,
      subType: form.subType || null,
      name: form.name.trim(),
      price: Number(form.price),
      description: form.description || null,
      isActive: form.isActive,
    };
    try {
      if (editId) {
        await updatePkg.mutateAsync({ id: editId, data: body });
        toast({ title: "Package updated" });
      } else {
        await createPkg.mutateAsync({ data: body });
        toast({ title: "Package created" });
      }
      queryClient.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      setDialogOpen(false);
    } catch {
      toast({ title: "Failed to save package", variant: "destructive" });
    }
  }

  async function handleDelete(id: number) {
    try {
      await deletePkg.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: getListPackagesQueryKey() });
      toast({ title: "Package deleted" });
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
  }

  async function toggleActive(pkg: any) {
    try {
      await updatePkg.mutateAsync({
        id: pkg.id,
        data: {
          serviceType: pkg.serviceType, subType: pkg.subType, name: pkg.name,
          price: pkg.price, description: pkg.description, isActive: !pkg.isActive,
        },
      });
      queryClient.invalidateQueries({ queryKey: getListPackagesQueryKey() });
    } catch {
      toast({ title: "Update failed", variant: "destructive" });
    }
  }

  const filtered = filterType === "all" ? packages : packages.filter((p) => p.serviceType === filterType);

  const grouped = SERVICE_TYPES.map(({ value, label, icon: Icon }) => ({
    value, label, Icon,
    items: filtered.filter((p) => p.serviceType === value),
  })).filter((g) => filterType === "all" || g.value === filterType);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Service Packages</h1>
          <p className="text-muted-foreground mt-1">Define reusable packages to quickly fill order pricing.</p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4 mr-2" />Add Package
        </Button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2">
        {[{ value: "all", label: "All" }, ...SERVICE_TYPES.map(s => ({ value: s.value, label: s.label }))].map((t) => (
          <button
            key={t.value}
            onClick={() => setFilterType(t.value)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              filterType === t.value
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="text-muted-foreground text-sm">Loading packages…</div>
      )}

      {!isLoading && packages.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="pt-16 pb-16 flex flex-col items-center gap-3 text-center">
            <Package className="w-10 h-10 text-muted-foreground/40" />
            <div>
              <div className="font-medium">No packages yet</div>
              <div className="text-sm text-muted-foreground mt-1">Create packages to auto-fill pricing when booking orders.</div>
            </div>
            <Button onClick={openAdd} className="mt-2"><Plus className="w-4 h-4 mr-2" />Add First Package</Button>
          </CardContent>
        </Card>
      )}

      <div className="space-y-8">
        {grouped.map(({ value, label, Icon, items }) =>
          items.length === 0 ? null : (
            <div key={value}>
              <div className="flex items-center gap-2 mb-3">
                <Icon className="w-4 h-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{label}</h2>
                <span className="text-xs text-muted-foreground">({items.length})</span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((pkg) => (
                  <Card key={pkg.id} className={`relative transition-opacity ${!pkg.isActive ? "opacity-50" : ""}`}>
                    <CardContent className="pt-4 pb-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-base truncate">{pkg.name}</div>
                          {pkg.subType && (
                            <div className="text-xs text-muted-foreground mt-0.5">{pkg.subType}</div>
                          )}
                        </div>
                        <Badge variant="outline" className={`text-xs shrink-0 ${SERVICE_COLORS[pkg.serviceType] || ""}`}>
                          {SERVICE_LABELS[pkg.serviceType] || pkg.serviceType}
                        </Badge>
                      </div>

                      <div className="text-2xl font-bold text-primary mb-2">
                        Rs. {pkg.price.toLocaleString()}
                      </div>

                      {pkg.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{pkg.description}</p>
                      )}

                      <div className="flex items-center gap-2 pt-2 border-t border-border">
                        <button
                          onClick={() => toggleActive(pkg)}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                          title={pkg.isActive ? "Deactivate" : "Activate"}
                        >
                          {pkg.isActive
                            ? <ToggleRight className="w-4 h-4 text-emerald-400" />
                            : <ToggleLeft className="w-4 h-4 text-muted-foreground" />}
                          {pkg.isActive ? "Active" : "Inactive"}
                        </button>
                        <div className="ml-auto flex gap-1">
                          <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => openEdit(pkg)}>
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm" variant="ghost"
                            className="h-7 px-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => handleDelete(pkg.id)}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editId ? "Edit Package" : "New Package"}</DialogTitle>
            <DialogDescription className="sr-only">Configure the photography or videography package details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Service Type *</label>
                <Select value={form.serviceType} onValueChange={(v) => setForm(f => ({ ...f, serviceType: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SERVICE_TYPES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Sub-type / Category</label>
                <Input
                  placeholder="e.g. Wedding"
                  value={form.subType}
                  onChange={(e) => setForm(f => ({ ...f, subType: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Package Name *</label>
              <Input
                placeholder="e.g. Gold Package"
                value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Price (Rs.) *</label>
              <Input
                type="number"
                placeholder="0"
                value={form.price}
                onChange={(e) => setForm(f => ({ ...f, price: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Description / What's included</label>
              <Textarea
                placeholder="List what's included in this package…"
                value={form.description}
                onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
                rows={3}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is-active"
                className="w-4 h-4"
                checked={form.isActive}
                onChange={(e) => setForm(f => ({ ...f, isActive: e.target.checked }))}
              />
              <label htmlFor="is-active" className="text-sm cursor-pointer">Active (visible in order form)</label>
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button
                className="flex-1"
                onClick={handleSave}
                disabled={createPkg.isPending || updatePkg.isPending}
              >
                {createPkg.isPending || updatePkg.isPending ? "Saving…" : editId ? "Update Package" : "Create Package"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
