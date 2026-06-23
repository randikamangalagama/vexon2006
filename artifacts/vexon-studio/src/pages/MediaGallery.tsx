import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  FolderOpen, Search, Image as ImageIcon, Video, File, X, ChevronLeft,
  ChevronRight, AlertTriangle, FolderSearch, Camera, Calendar, Users, Layers,
  HardDrive, RefreshCw, ExternalLink,
} from "lucide-react";
import { format, parseISO } from "date-fns";

// ── IndexedDB helpers for persisting folder handle ──────────────────────────
function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("vexon-gallery-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("handles");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function saveHandle(h: FileSystemDirectoryHandle) {
  const db = await openIDB();
  await new Promise<void>((res, rej) => {
    const tx = db.transaction("handles", "readwrite");
    tx.objectStore("handles").put(h, "base");
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function loadHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openIDB();
    return new Promise((res) => {
      const tx = db.transaction("handles", "readonly");
      const req = tx.objectStore("handles").get("base");
      req.onsuccess = () => res(req.result ?? null);
      req.onerror = () => res(null);
    });
  } catch { return null; }
}

// ── File type helpers ────────────────────────────────────────────────────────
const IMAGE_EXTS = new Set(["jpg","jpeg","png","webp","gif","bmp","avif","tiff","tif"]);
const VIDEO_EXTS = new Set(["mp4","mov","avi","mkv","webm","m4v","mts","m2ts"]);
const RAW_EXTS   = new Set(["raw","cr2","cr3","nef","arw","dng","orf","rw2","raf","pef"]);

function fileKind(name: string): "image" | "video" | "raw" | "other" {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (IMAGE_EXTS.has(ext)) return "image";
  if (VIDEO_EXTS.has(ext)) return "video";
  if (RAW_EXTS.has(ext))   return "raw";
  return "other";
}
function fmtSize(b: number) {
  if (b > 1073741824) return (b/1073741824).toFixed(1)+" GB";
  if (b > 1048576)    return (b/1048576).toFixed(1)+" MB";
  if (b > 1024)       return (b/1024).toFixed(0)+" KB";
  return b+" B";
}

// ── Types ────────────────────────────────────────────────────────────────────
type MediaFile = { name: string; url: string; kind: "image"|"video"|"raw"|"other"; size: number; };

function groupBy<T>(arr: T[], key: (item: T) => string): Record<string, T[]> {
  return arr.reduce((acc, item) => {
    const k = key(item);
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {} as Record<string, T[]>);
}

// ── Main component ───────────────────────────────────────────────────────────
export default function MediaGallery() {
  const isSupported = "showDirectoryPicker" in window;

  const [baseHandle, setBaseHandle]     = useState<FileSystemDirectoryHandle | null>(null);
  const [baseName, setBaseName]         = useState<string>("");
  const [permError, setPermError]       = useState(false);
  const [orders, setOrders]             = useState<any[]>([]);
  const [clients, setClients]           = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [mediaFiles, setMediaFiles]     = useState<MediaFile[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [folderMissing, setFolderMissing] = useState(false);
  const [search, setSearch]             = useState("");
  const [groupMode, setGroupMode]       = useState<"date"|"client"|"category">("date");
  const [lightbox, setLightbox]         = useState<number | null>(null);
  const [initializing, setInitializing] = useState(true);
  const objectUrls = useRef<string[]>([]);

  // Free object URLs on unmount
  useEffect(() => () => { objectUrls.current.forEach(URL.revokeObjectURL); }, []);

  // Load orders + clients
  useEffect(() => {
    Promise.all([fetch("/api/orders").then(r=>r.json()), fetch("/api/clients").then(r=>r.json())])
      .then(([o, c]) => { setOrders(Array.isArray(o)?o:[]); setClients(Array.isArray(c)?c:[]); });
  }, []);

  // Try to restore saved folder handle on mount
  useEffect(() => {
    (async () => {
      const h = await loadHandle();
      if (h) {
        try {
          const perm = await (h as any).queryPermission({ mode: "read" });
          if (perm === "granted") { setBaseHandle(h); setBaseName(h.name); }
          else {
            const req = await (h as any).requestPermission({ mode: "read" });
            if (req === "granted") { setBaseHandle(h); setBaseName(h.name); }
          }
        } catch { /* handle may be stale */ }
      }
      setInitializing(false);
    })();
  }, []);

  async function selectBaseFolder() {
    if (!isSupported) return;
    try {
      const h = await (window as any).showDirectoryPicker({ mode: "read", id: "vexon-gallery" });
      await saveHandle(h);
      setBaseHandle(h);
      setBaseName(h.name);
      setPermError(false);
    } catch (e: any) {
      if (e?.name !== "AbortError") setPermError(true);
    }
  }

  // Load media for selected order
  const loadOrderMedia = useCallback(async (order: any) => {
    if (!baseHandle) return;
    setLoadingMedia(true);
    setMediaFiles([]);
    setImageLimit(100);
    setFolderMissing(false);
    objectUrls.current.forEach(URL.revokeObjectURL);
    objectUrls.current = [];

    // Try different folder name patterns
    const candidates = [order.orderCode, order.orderCode.replace("-",""), order.orderCode.replace("-","_"), order.id?.toString()];
    let dirH: FileSystemDirectoryHandle | null = null;
    for (const name of candidates) {
      try { dirH = await baseHandle.getDirectoryHandle(name); break; } catch { /* not found */ }
    }
    if (!dirH) { setFolderMissing(true); setLoadingMedia(false); return; }

    const files: MediaFile[] = [];
    try {
      for await (const [, entry] of (dirH as any).entries()) {
        if (entry.kind !== "file") continue;
        const file: File = await entry.getFile();
        const kind = fileKind(file.name);
        let url = "";
        if (kind === "image" || kind === "video") {
          url = URL.createObjectURL(file);
          objectUrls.current.push(url);
        }
        files.push({ name: file.name, url, kind, size: file.size });
      }
    } catch (e) { console.error(e); }

    files.sort((a, b) => a.name.localeCompare(b.name));
    setMediaFiles(files);
    setLoadingMedia(false);
  }, [baseHandle]);

  useEffect(() => {
    if (selectedOrder && baseHandle) loadOrderMedia(selectedOrder);
  }, [selectedOrder, baseHandle, loadOrderMedia]);

  // Grouped orders for left panel
  const filteredOrders = useMemo(() =>
    orders.filter(o => !search || o.clientName?.toLowerCase().includes(search.toLowerCase()) || o.orderCode?.includes(search) || o.subType?.toLowerCase().includes(search.toLowerCase())),
    [orders, search]);

  const grouped = useMemo(() => {
    if (groupMode === "date") return groupBy(filteredOrders, o => format(parseISO(o.eventDate), "MMMM yyyy"));
    if (groupMode === "client") return groupBy(filteredOrders, o => o.clientName);
    return groupBy(filteredOrders, o => o.subType);
  }, [filteredOrders, groupMode]);

  const sortedGroupKeys = useMemo(() => {
    const keys = Object.keys(grouped);
    if (groupMode === "date") keys.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    else keys.sort();
    return keys;
  }, [grouped, groupMode]);

  const client = useMemo(() =>
    selectedOrder ? clients.find(c => c.id === selectedOrder.clientId) : null,
    [selectedOrder, clients]);

  const imageFiles = mediaFiles.filter(f => f.kind === "image");
  const [imageLimit, setImageLimit] = useState(100);
  const visibleImageFiles = imageFiles.slice(0, imageLimit);
  const lb = lightbox !== null ? imageFiles[lightbox] : null;

  // ── Unsupported browser ──────────────────────────────────────────────────
  if (!isSupported) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center gap-4">
      <AlertTriangle className="w-12 h-12 text-yellow-400 opacity-60" />
      <h2 className="text-xl font-semibold">Browser Not Supported</h2>
      <p className="text-muted-foreground max-w-sm">The Media Gallery requires Google Chrome or Microsoft Edge. Please open this app in Chrome to access your local shoot folders.</p>
    </div>
  );

  // ── No folder selected ───────────────────────────────────────────────────
  if (!initializing && !baseHandle) return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Media Gallery</h1>
        <p className="text-muted-foreground mt-1">Browse and preview your shoot files directly from your laptop folders.</p>
      </div>
      <Card className="max-w-lg mx-auto mt-12">
        <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-5">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <HardDrive className="w-8 h-8 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-semibold mb-2">Select Your Shoots Folder</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Choose the base folder on your laptop where you store all shoot files. The system expects subfolders named by Order Code (e.g. <code className="bg-muted px-1 rounded text-xs">VX-00001/</code>) inside this folder.
            </p>
          </div>
          {permError && <p className="text-xs text-red-400">Permission denied. Please try again and click "Allow" when prompted.</p>}
          <Button className="w-full" onClick={selectBaseFolder}>
            <FolderOpen className="w-4 h-4 mr-2" />Select Base Folder
          </Button>
          <div className="text-xs text-muted-foreground text-left w-full bg-muted/50 rounded-lg p-3 space-y-1">
            <div className="font-medium mb-2">Expected folder structure:</div>
            <div className="font-mono">📁 Vexon Shoots/ ← select this</div>
            <div className="font-mono ml-4">📁 VX-00001/</div>
            <div className="font-mono ml-8">🖼 photo1.jpg, video.mp4 ...</div>
            <div className="font-mono ml-4">📁 VX-00002/</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  // ── Main layout ──────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Media Gallery</h1>
          {baseName && <p className="text-muted-foreground mt-1 flex items-center gap-1.5 text-sm"><HardDrive className="w-3.5 h-3.5" />{baseName}</p>}
        </div>
        <Button variant="outline" size="sm" onClick={selectBaseFolder}>
          <FolderOpen className="w-4 h-4 mr-2" />Change Folder
        </Button>
      </div>

      <div className="flex h-[calc(100vh-220px)] gap-4 overflow-hidden">
        {/* Left: Orders panel */}
        <div className="w-72 shrink-0 flex flex-col bg-card border rounded-xl overflow-hidden">
          <div className="p-3 border-b space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="Search orders..." className="pl-8 h-8 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select value={groupMode} onValueChange={v => setGroupMode(v as any)}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date"><span className="flex items-center gap-2"><Calendar className="w-3.5 h-3.5" />Group by Date</span></SelectItem>
                <SelectItem value="client"><span className="flex items-center gap-2"><Users className="w-3.5 h-3.5" />Group by Client</span></SelectItem>
                <SelectItem value="category"><span className="flex items-center gap-2"><Layers className="w-3.5 h-3.5" />Group by Category</span></SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex-1 overflow-y-auto">
            {sortedGroupKeys.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">No orders found</div>
            ) : sortedGroupKeys.map(key => (
              <div key={key}>
                <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider bg-muted/30 sticky top-0">{key}</div>
                {grouped[key].map(order => (
                  <button key={order.id} onClick={() => setSelectedOrder(order)}
                    className={`w-full text-left px-3 py-2.5 border-b border-border/40 hover:bg-muted/50 transition-colors ${selectedOrder?.id === order.id ? "bg-primary/10 border-l-2 border-l-primary" : ""}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm truncate">{order.clientName}</span>
                      <span className="text-xs font-mono text-muted-foreground shrink-0">{order.orderCode}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5 truncate">{order.subType} · {format(parseISO(order.eventDate), "MMM d, yyyy")}</div>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Gallery panel */}
        <div className="flex-1 flex flex-col overflow-hidden bg-card border rounded-xl">
          {!selectedOrder ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 text-muted-foreground">
              <FolderSearch className="w-16 h-16 opacity-10" />
              <div>
                <div className="font-medium">Select an Order</div>
                <div className="text-sm">Choose an order from the list to browse its media files</div>
              </div>
            </div>
          ) : (
            <>
              {/* Order header */}
              <div className="p-4 border-b flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <div className="p-2.5 rounded-lg bg-primary/10">
                    <Camera className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-lg">{selectedOrder.clientName}</span>
                      <span className="text-xs font-mono text-muted-foreground">{selectedOrder.orderCode}</span>
                    </div>
                    <div className="text-sm text-muted-foreground">{selectedOrder.subType} · {format(parseISO(selectedOrder.eventDate), "MMMM d, yyyy")}</div>
                    {client && <div className="text-xs text-muted-foreground mt-0.5">{client.phone}{client.email ? ` · ${client.email}` : ""}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="text-xs">
                    {mediaFiles.length > 0 ? `${mediaFiles.length} file${mediaFiles.length !== 1 ? "s" : ""}` : "—"}
                  </Badge>
                  <Button variant="ghost" size="icon" onClick={() => loadOrderMedia(selectedOrder)} disabled={loadingMedia}>
                    <RefreshCw className={`w-4 h-4 ${loadingMedia ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              </div>

              {/* Media content */}
              <div className="flex-1 overflow-y-auto p-4">
                {loadingMedia ? (
                  <div className="flex items-center justify-center h-40 text-muted-foreground animate-pulse">Loading files...</div>
                ) : folderMissing ? (
                  <div className="flex flex-col items-center justify-center h-40 gap-3 text-center">
                    <AlertTriangle className="w-10 h-10 text-yellow-400 opacity-50" />
                    <div>
                      <div className="font-medium">Folder Not Found</div>
                      <div className="text-sm text-muted-foreground mt-1">
                        Create a folder named <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">{selectedOrder.orderCode}</code> inside <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono">{baseName}/</code> and add your shoot files there.
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => loadOrderMedia(selectedOrder)}>
                      <RefreshCw className="w-3.5 h-3.5 mr-2" />Retry
                    </Button>
                  </div>
                ) : mediaFiles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-40 gap-3 text-center">
                    <ImageIcon className="w-10 h-10 text-muted-foreground opacity-20" />
                    <div className="text-sm text-muted-foreground">No media files found in this order's folder.</div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Stats bar */}
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      {imageFiles.length > 0 && <span className="flex items-center gap-1"><ImageIcon className="w-3 h-3" />{imageFiles.length} photos</span>}
                      {mediaFiles.filter(f=>f.kind==="video").length > 0 && <span className="flex items-center gap-1"><Video className="w-3 h-3" />{mediaFiles.filter(f=>f.kind==="video").length} videos</span>}
                      {mediaFiles.filter(f=>f.kind==="raw").length > 0 && <span className="flex items-center gap-1"><File className="w-3 h-3" />{mediaFiles.filter(f=>f.kind==="raw").length} RAW files</span>}
                    </div>

                    {/* Image grid */}
                    {imageFiles.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Photos</div>
                        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                          {visibleImageFiles.map((f, idx) => (
                            <button key={f.name} onClick={() => setLightbox(idx)}
                              className="aspect-square rounded-lg overflow-hidden bg-muted hover:ring-2 hover:ring-primary transition-all group relative">
                              <img src={f.url} alt={f.name} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-end justify-start p-1.5 opacity-0 group-hover:opacity-100">
                                <span className="text-white text-xs bg-black/60 rounded px-1.5 py-0.5 truncate max-w-full">{fmtSize(f.size)}</span>
                              </div>
                            </button>
                          ))}
                        </div>
                        {imageFiles.length > imageLimit && (
                          <button onClick={() => setImageLimit(l => l + 100)}
                            className="mt-3 w-full py-2 text-sm text-muted-foreground hover:text-foreground border border-border/50 rounded-lg hover:bg-muted/50 transition-colors">
                            Show more ({imageFiles.length - imageLimit} remaining)
                          </button>
                        )}
                      </div>
                    )}

                    {/* Videos */}
                    {mediaFiles.filter(f=>f.kind==="video").length > 0 && (
                      <div>
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Videos</div>
                        <div className="grid grid-cols-2 gap-3">
                          {mediaFiles.filter(f=>f.kind==="video").map(f => (
                            <div key={f.name} className="rounded-lg overflow-hidden bg-black border border-border">
                              <video src={f.url} controls className="w-full max-h-48 object-contain" preload="metadata" />
                              <div className="px-3 py-2 bg-muted/30 text-xs text-muted-foreground flex justify-between">
                                <span className="truncate">{f.name}</span>
                                <span className="shrink-0 ml-2">{fmtSize(f.size)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* RAW & other files */}
                    {mediaFiles.filter(f=>f.kind==="raw"||f.kind==="other").length > 0 && (
                      <div>
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Other Files</div>
                        <div className="space-y-1.5">
                          {mediaFiles.filter(f=>f.kind==="raw"||f.kind==="other").map(f => (
                            <div key={f.name} className="flex items-center gap-3 px-3 py-2.5 bg-muted/30 rounded-lg border border-border/50">
                              <File className="w-4 h-4 text-muted-foreground shrink-0" />
                              <span className="text-sm flex-1 truncate">{f.name}</span>
                              <span className="text-xs text-muted-foreground shrink-0">{fmtSize(f.size)}</span>
                              {f.kind==="raw" && <Badge variant="outline" className="text-xs shrink-0">RAW</Badge>}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lb && lightbox !== null && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center" onClick={() => setLightbox(null)}>
          <button onClick={e => { e.stopPropagation(); setLightbox(lightbox > 0 ? lightbox - 1 : imageFiles.length - 1); }}
            className="absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors text-white">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="flex flex-col items-center gap-3 max-w-5xl max-h-screen p-4" onClick={e => e.stopPropagation()}>
            <img src={lb.url} alt={lb.name} className="max-h-[82vh] max-w-full object-contain rounded-lg shadow-2xl" />
            <div className="flex items-center gap-4 text-white/70 text-sm">
              <span>{lb.name}</span>
              <span>{fmtSize(lb.size)}</span>
              <span>{lightbox + 1} / {imageFiles.length}</span>
            </div>
          </div>
          <button onClick={e => { e.stopPropagation(); setLightbox(lightbox < imageFiles.length - 1 ? lightbox + 1 : 0); }}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors text-white">
            <ChevronRight className="w-6 h-6" />
          </button>
          <button onClick={() => setLightbox(null)} className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}
