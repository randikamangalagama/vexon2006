import { useState } from "react";
import { Link } from "wouter";
import { useListClients, getListClientsQueryKey } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Search, Users, Mail, Phone, MapPin } from "lucide-react";
import { format } from "date-fns";

export default function ClientsList() {
  const [search, setSearch] = useState("");
  
  const { data: clients, isLoading } = useListClients(
    { search: search ? search : undefined },
    { query: { queryKey: getListClientsQueryKey({ search: search ? search : undefined }) } }
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Clients</h1>
          <p className="text-muted-foreground mt-2">Manage your client roster and their history.</p>
        </div>
        <Link href="/clients/new">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            New Client
          </Button>
        </Link>
      </div>

      <div className="flex gap-4 items-center bg-card p-4 rounded-lg border">
        <div className="flex-1 relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search clients by name or email..." 
            className="pl-9" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-full p-8 text-center text-muted-foreground animate-pulse">Loading clients...</div>
        ) : clients?.length === 0 ? (
          <div className="col-span-full p-12 text-center flex flex-col items-center justify-center bg-card rounded-lg border">
            <Users className="w-12 h-12 text-muted-foreground mb-4 opacity-20" />
            <h3 className="text-lg font-medium">No clients found</h3>
            <p className="text-muted-foreground mt-1 mb-4">Add your first client to start building your database.</p>
            <Link href="/clients/new">
              <Button variant="outline">Add Client</Button>
            </Link>
          </div>
        ) : (
          clients?.map((client) => (
            <Link key={client.id} href={`/clients/${client.id}`} className="block group">
              <div className="bg-card rounded-lg border p-6 hover:border-primary/50 transition-all h-full">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-lg">
                    {client.name.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">{client.name}</h3>
                    <p className="text-xs text-muted-foreground">Joined {format(new Date(client.createdAt), 'MMM yyyy')}</p>
                  </div>
                </div>
                
                <div className="space-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    <span className="truncate">{client.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4" />
                    <span>{client.phone}</span>
                  </div>
                  {client.address && (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 mt-0.5" />
                      <span className="truncate">{client.address}</span>
                    </div>
                  )}
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
