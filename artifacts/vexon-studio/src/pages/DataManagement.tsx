import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Download, Upload, Trash2, ShieldAlert, CheckCircle2, AlertTriangle, Database, FileJson } from "lucide-react";
import { format } from "date-fns";

async function clearGalleryHandle() {
  try { indexedDB.deleteDatabase("vexon-gallery-v1"); } catch { /* ignore */ }
}

export default function DataManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [exportedAt, setExportedAt] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<any>(null);

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch("/api/admin/export");
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `vexon-backup-${format(new Date(), "yyyy-MM-dd-HHmm")}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportedAt(new Date().toISOString());
      const counts = {
        clients: data.data?.clients?.length || 0,
        orders: data.data?.orders?.length || 0,
        budget: data.data?.budget?.length || 0,
        equipment: data.data?.equipment?.length || 0,
      };
      toast({
        title: "Backup downloaded successfully",
        description: `${counts.clients} clients, ${counts.orders} orders, ${counts.budget} transactions, ${counts.equipment} equipment items.`,
      });
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    } finally { setExporting(false); }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = parsed.data || parsed;
      if (!data || typeof data !== "object") {
        toast({ title: "Invalid backup file", description: "The selected file is not a valid Vexon backup.", variant: "destructive" });
        return;
      }
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      });
      if (!res.ok) {
        const err = await res.text();
        toast({ title: "Import failed", description: err.slice(0, 120), variant: "destructive" });
        return;
      }
      const result = await res.json();
      if (result.success) {
        setImportResult(result.imported);
        queryClient.clear();
        toast({ title: "Import complete", description: `${result.imported.skipped} duplicates skipped.` });
      } else {
        toast({ title: "Import failed: " + (result.error || "Unknown error"), variant: "destructive" });
      }
    } catch {
      toast({ title: "Invalid backup file", description: "The selected file could not be read.", variant: "destructive" });
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

  async function handleClear() {
    setClearing(true);
    try {
      const res = await fetch("/api/admin/clear", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "CLEAR_VEXON_DATA" }),
      });
      const result = await res.json();
      if (result.success) {
        setExportedAt(null);
        setImportResult(null);
        queryClient.clear();
        await clearGalleryHandle();
        toast({ title: "Database cleared", description: "All records have been permanently deleted." });
      }
    } catch {
      toast({ title: "Clear failed", variant: "destructive" });
    } finally { setClearing(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Data & Backup</h1>
        <p className="text-muted-foreground mt-1">Export, import, and manage your studio database safely.</p>
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="pt-5 flex gap-3">
          <ShieldAlert className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <div className="text-sm">
            <div className="font-semibold text-primary mb-1">Data Safety Recommendation</div>
            <p className="text-muted-foreground">Export your database regularly — especially before resetting or reinstalling the app. Backup files are JSON format and can be reimported without creating duplicates.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Export */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Download className="w-5 h-5 text-emerald-400" />Export Backup
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Download all your clients, orders, budget entries, and equipment as a single JSON file.
            </p>
            {exportedAt && (
              <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 rounded-md px-3 py-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Exported at {format(new Date(exportedAt), "HH:mm, MMM d")}
              </div>
            )}
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handleExport} disabled={exporting}>
              <Download className="w-4 h-4 mr-2" />
              {exporting ? "Exporting..." : "Download Backup"}
            </Button>
          </CardContent>
        </Card>

        {/* Import */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Upload className="w-5 h-5 text-blue-400" />Smart Import
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Restore from a backup file. Duplicate records are automatically detected and skipped — no double entries.
            </p>
            {importResult && (
              <div className="text-xs bg-blue-500/10 rounded-md p-3 space-y-1">
                <div className="text-blue-400 font-semibold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" />Import Results</div>
                <div className="text-muted-foreground">✓ {importResult.clients} clients, {importResult.orders} orders, {importResult.budget} transactions, {importResult.equipment} equipment</div>
                <div className="text-muted-foreground">⟳ {importResult.skipped} duplicates skipped</div>
              </div>
            )}
            <label className="block w-full">
              <input type="file" accept=".json" className="hidden" onChange={handleImport} disabled={importing} />
              <Button className="w-full" variant="outline" asChild>
                <span className={importing ? "opacity-50 cursor-wait" : "cursor-pointer"}>
                  <Upload className="w-4 h-4 mr-2" />
                  {importing ? "Importing..." : "Select Backup File"}
                </span>
              </Button>
            </label>
          </CardContent>
        </Card>

        {/* Clear */}
        <Card className="border-red-500/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Trash2 className="w-5 h-5 text-red-400" />Clear Database
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Permanently deletes ALL records. You must export a backup first before this option becomes active.
            </p>
            {!exportedAt && (
              <div className="flex items-center gap-2 text-xs text-yellow-400 bg-yellow-500/10 rounded-md px-3 py-2">
                <AlertTriangle className="w-3.5 h-3.5" />
                Export a backup first to unlock
              </div>
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="w-full" disabled={!exportedAt || clearing}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  {clearing ? "Clearing..." : "Clear All Data"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2 text-red-400">
                    <AlertTriangle className="w-5 h-5" />This Cannot Be Undone
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete every client, order, budget entry, and equipment record from your database. Your backup file from {exportedAt ? format(new Date(exportedAt), "HH:mm, MMM d") : ""} can be used to restore.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleClear} className="bg-destructive hover:bg-destructive/90">
                    Yes, Delete Everything
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><FileJson className="w-4 h-4 text-primary" />Backup File Format</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-1">
            <p>• Standard JSON format — readable in any text editor</p>
            <p>• Contains: clients, orders, budget entries, equipment</p>
            <p>• Timestamped filename for easy organization</p>
            <p>• Compatible with future versions of Vexon Studio</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Database className="w-4 h-4 text-primary" />Smart Import Rules</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-1">
            <p>• Clients matched by phone number or email</p>
            <p>• Orders matched by unique Order Code</p>
            <p>• Budget entries matched by description + date + amount</p>
            <p>• Equipment matched by serial number or name+brand+model</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
