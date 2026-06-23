import { useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useGetClient, getGetClientQueryKey, useListOrders, getListOrdersQueryKey, useDeleteClient, useUpdateClient } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Camera, Video, Mail, Phone, MapPin, Trash2, CalendarIcon, Edit } from "lucide-react";
import { format } from "date-fns";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

const clientSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().min(5, "Phone number is required"),
  address: z.string().optional(),
  notes: z.string().optional(),
});

type ClientFormValues = z.infer<typeof clientSchema>;

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const clientId = parseInt(id, 10);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const { data: client, isLoading: loadingClient, refetch: refetchClient } = useGetClient(clientId, { query: { enabled: !!clientId, queryKey: getGetClientQueryKey(clientId) } });
  const { data: orders, isLoading: loadingOrders } = useListOrders({ clientId }, { query: { enabled: !!clientId, queryKey: getListOrdersQueryKey({ clientId }) } });
  
  const deleteClient = useDeleteClient();
  const updateClient = useUpdateClient();

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    values: {
      name: client?.name || "",
      email: client?.email || "",
      phone: client?.phone || "",
      address: client?.address || "",
      notes: client?.notes || ""
    }
  });

  const handleDelete = () => {
    deleteClient.mutate({ id: clientId }, {
      onSuccess: () => {
        toast({ title: "Client deleted" });
        setLocation("/clients");
      },
      onError: () => toast({ title: "Failed to delete client", variant: "destructive" })
    });
  };

  const handleUpdate = (data: ClientFormValues) => {
    updateClient.mutate({ id: clientId, data }, {
      onSuccess: () => {
        toast({ title: "Client updated" });
        setIsEditDialogOpen(false);
        refetchClient();
      },
      onError: () => toast({ title: "Failed to update client", variant: "destructive" })
    });
  };

  if (loadingClient || !client) {
    return <div className="animate-pulse p-8 text-center text-muted-foreground">Loading client details...</div>;
  }

  const totalSpent = orders?.reduce((sum, order) => sum + order.amount, 0) || 0;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <Link href="/clients" className="flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Back to Clients
          </Link>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-2xl">
              {client.name.substring(0, 2).toUpperCase()}
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">{client.name}</h1>
              <p className="text-muted-foreground mt-1">Client since {format(new Date(client.createdAt), 'MMMM yyyy')}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="icon">
                <Edit className="w-4 h-4" />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Client Profile</DialogTitle>
                <DialogDescription className="sr-only">Update the client's contact information and notes</DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleUpdate)} className="space-y-4">
                  <FormField control={form.control} name="name" render={({ field }) => (
                    <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="phone" render={({ field }) => (
                    <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="address" render={({ field }) => (
                    <FormItem><FormLabel>Address</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <FormField control={form.control} name="notes" render={({ field }) => (
                    <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage/></FormItem>
                  )} />
                  <Button type="submit" className="w-full" disabled={updateClient.isPending}>Save Changes</Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
          
          <Link href={`/orders/new?clientId=${client.id}`}>
            <Button>Create Order</Button>
          </Link>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="icon">
                <Trash2 className="w-4 h-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Client?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete the client and all associated orders.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Contact Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                </div>
                <a href={`mailto:${client.email}`} className="text-sm font-medium hover:text-primary transition-colors">{client.email}</a>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="text-sm font-medium">{client.phone}</div>
              </div>
              {client.address && (
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="text-sm font-medium pt-1.5">{client.address}</div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="text-sm text-muted-foreground">Total Orders</div>
                <div className="text-2xl font-bold">{orders?.length || 0}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Lifetime Value</div>
                <div className="text-2xl font-bold text-primary">${totalSpent.toLocaleString()}</div>
              </div>
              {client.notes && (
                <div>
                  <div className="text-sm text-muted-foreground mb-1">Notes</div>
                  <div className="text-sm bg-muted p-3 rounded-md">{client.notes}</div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Order History</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingOrders ? (
                <div className="animate-pulse text-center py-8 text-muted-foreground">Loading history...</div>
              ) : orders?.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  No orders yet for this client.
                </div>
              ) : (
                <div className="space-y-4">
                  {orders?.map(order => (
                    <Link key={order.id} href={`/orders/${order.id}`} className="flex items-center justify-between p-4 rounded-lg border border-border hover:border-primary/50 transition-colors group block cursor-pointer">
                      <div className="flex items-start gap-4">
                        <div className={`mt-1 p-2 rounded-md ${order.serviceType === 'photography' ? 'bg-primary/10 text-primary' : 'bg-purple-500/10 text-purple-500'}`}>
                          {order.serviceType === 'photography' ? <Camera className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="font-semibold group-hover:text-primary transition-colors">{order.subType}</div>
                          <div className="flex items-center text-sm text-muted-foreground mt-1 gap-3">
                            <span className="flex items-center gap-1">
                              <CalendarIcon className="w-3 h-3" />
                              {format(new Date(order.eventDate), 'MMM d, yyyy')}
                            </span>
                            <span>•</span>
                            <span>${order.amount.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <Badge variant={order.status === 'completed' ? 'default' : order.status === 'pending' ? 'outline' : 'secondary'}>
                          {order.status.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
