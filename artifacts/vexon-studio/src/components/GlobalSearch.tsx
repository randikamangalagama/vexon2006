import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useGlobalSearch, getGlobalSearchQueryKey } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Search, Hash, Camera, Video, User, X } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";

export function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const debouncedQuery = useDebounce(query, 300);
  const ref = useRef<HTMLDivElement>(null);

  const { data: results } = useGlobalSearch(
    { q: debouncedQuery },
    { query: { enabled: debouncedQuery.length >= 2, queryKey: getGlobalSearchQueryKey({ q: debouncedQuery }) } }
  );

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const hasResults = results && (results.orders.length > 0 || results.clients.length > 0);

  const handleOrderClick = (id: number) => {
    setOpen(false);
    setQuery("");
    setLocation(`/orders/${id}`);
  };

  const handleClientClick = (id: number) => {
    setOpen(false);
    setQuery("");
    setLocation(`/clients/${id}`);
  };

  return (
    <div ref={ref} className="relative w-full max-w-sm">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search orders, clients..."
          className="pl-9 pr-8 h-9 bg-background/60 text-sm"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
        />
        {query && (
          <button className="absolute right-2 top-1/2 -translate-y-1/2" onClick={() => { setQuery(""); setOpen(false); }}>
            <X className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        )}
      </div>

      {open && debouncedQuery.length >= 2 && (
        <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-popover border rounded-lg shadow-xl overflow-hidden max-h-80 overflow-y-auto">
          {!hasResults ? (
            <div className="px-4 py-6 text-sm text-center text-muted-foreground">
              No results for "{debouncedQuery}"
            </div>
          ) : (
            <>
              {results!.orders.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider bg-muted/50">Orders</div>
                  {results!.orders.map((order) => (
                    <button
                      key={order.id}
                      onClick={() => handleOrderClick(order.id)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent text-left transition-colors"
                    >
                      <div className={`p-1.5 rounded ${order.serviceType === "photography" ? "bg-primary/10 text-primary" : "bg-purple-500/10 text-purple-500"}`}>
                        {order.serviceType === "photography" ? <Camera className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium">{order.clientName}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                          <Hash className="w-2.5 h-2.5" />{order.orderCode} · {order.subType}
                        </div>
                      </div>
                      <div className="text-sm font-bold">${order.amount.toLocaleString()}</div>
                    </button>
                  ))}
                </div>
              )}
              {results!.clients.length > 0 && (
                <div>
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider bg-muted/50">Clients</div>
                  {results!.clients.map((client) => (
                    <button
                      key={client.id}
                      onClick={() => handleClientClick(client.id)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-accent text-left transition-colors"
                    >
                      <div className="p-1.5 rounded bg-muted text-muted-foreground">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium">{client.name}</div>
                        <div className="text-xs text-muted-foreground">{client.phone} · {client.email}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
