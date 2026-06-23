import { useState } from "react";
import { useLocation } from "wouter";
import { useListClients, getListClientsQueryKey, useCreateOrder, useCreateOrderWithClient, useGetOrdersCalendar, getGetOrdersCalendarQueryKey, useListPackages, getListPackagesQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Camera, Video, Layers, Search } from "lucide-react";
import { Link } from "wouter";
import { DatePickerCalendar } from "@/components/DatePickerCalendar";

const photographySubTypes = [
  "Wedding Photography", "Pre-Wedding Shoot", "Engagement Session", "Birthday Photography",
  "Baby Photoshoot", "Portrait Session", "Event Photography", "Commercial Photography",
  "Graduation Photography", "Corporate Photography", "Product Photography", "Family Photography",
];
const videographySubTypes = [
  "Wedding Film", "Pre-Wedding Video", "Engagement Video", "Event Videography",
  "Music Video", "Corporate Video", "Commercial Video", "Documentary", "Short Film",
  "Birthday Party Film", "Travel Film", "Brand Video",
];

const baseSchema = z.object({
  serviceType: z.enum(["photography", "videography", "both"]),
  subType: z.string().min(1, "Select a category"),
  packageName: z.string().optional(),
  eventDate: z.string().min(1, "Event date is required"),
  eventTime: z.string().optional(),
  eventEndTime: z.string().optional(),
  editingDeadline: z.string().optional(),
  eventLocation: z.string().optional(),
  duration: z.coerce.number().optional(),
  amount: z.coerce.number().min(0),
  depositPaid: z.coerce.number().optional(),
  paymentMode: z.enum(["cash", "bank_transfer", "cheque", "online", "other"]),
  paymentStatus: z.enum(["unpaid", "deposit_paid", "fully_paid"]),
  notes: z.string().optional(),
  deliverables: z.string().optional(),
  indoorOutdoor: z.string().optional(),
  cameraEquipment: z.string().optional(),
  editingStyle: z.string().optional(),
  numberOfSubjects: z.coerce.number().optional(),
  shootingMode: z.string().optional(),
  storyType: z.string().optional(),
  colorGrading: z.string().optional(),
  audioRecording: z.boolean().optional(),
  musicIncluded: z.boolean().optional(),
  aspectRatio: z.string().optional(),
});

const existingClientSchema = baseSchema.extend({ clientId: z.coerce.number().min(1, "Select a client") });
const newClientSchema = baseSchema.extend({
  clientName: z.string().min(2, "Name required"),
  clientPhone: z.string().min(5, "Phone required"),
  clientEmail: z.string().email().optional().or(z.literal("")),
  clientAddress: z.string().optional(),
  clientNotes: z.string().optional(),
});

const commonDefaults: {
  serviceType: "photography" | "videography" | "both";
  [key: string]: any;
} = {
  serviceType: "photography", subType: "", packageName: "", eventDate: "",
  eventTime: "", eventEndTime: "", editingDeadline: "", eventLocation: "", duration: undefined,
  amount: 0, depositPaid: 0, paymentMode: "cash" as const, paymentStatus: "unpaid" as const,
  notes: "", deliverables: "", indoorOutdoor: "outdoor", cameraEquipment: "", editingStyle: "",
  numberOfSubjects: undefined, shootingMode: "", storyType: "", colorGrading: "",
  audioRecording: false, musicIncluded: false, aspectRatio: "16:9",
};

function buildOrderBody(data: any) {
  return {
    serviceType: data.serviceType, subType: data.subType, packageName: data.packageName,
    eventDate: data.eventDate, eventTime: data.eventTime, eventEndTime: data.eventEndTime,
    editingDeadline: data.editingDeadline || undefined, eventLocation: data.eventLocation,
    duration: data.duration, amount: data.amount, depositPaid: data.depositPaid,
    paymentMode: data.paymentMode, paymentStatus: data.paymentStatus,
    notes: data.notes, deliverables: data.deliverables,
    indoorOutdoor: data.indoorOutdoor, cameraEquipment: data.cameraEquipment,
    editingStyle: data.editingStyle, numberOfSubjects: data.numberOfSubjects,
    shootingMode: data.shootingMode, storyType: data.storyType, colorGrading: data.colorGrading,
    audioRecording: data.audioRecording, musicIncluded: data.musicIncluded, aspectRatio: data.aspectRatio,
  };
}

function OrderFields({ form }: { form: any }) {
  const watchServiceType = useWatch({ control: form.control, name: "serviceType" });
  const audioRecording = useWatch({ control: form.control, name: "audioRecording" });
  const musicIncluded = useWatch({ control: form.control, name: "musicIncluded" });

  const { data: allPackages = [] } = useListPackages({ query: { queryKey: getListPackagesQueryKey() } });
  const availablePackages = allPackages.filter(
    (p) => p.isActive && (p.serviceType === watchServiceType || p.serviceType === "both" || watchServiceType === "both")
  );

  const subTypes = watchServiceType === "photography"
    ? photographySubTypes
    : watchServiceType === "videography"
      ? videographySubTypes
      : [...photographySubTypes, ...videographySubTypes];

  const serviceButtons = [
    { type: "photography", label: "Photography", icon: <Camera className="w-6 h-6" /> },
    { type: "videography", label: "Videography", icon: <Video className="w-6 h-6" /> },
    { type: "both", label: "Photo + Video", icon: <Layers className="w-6 h-6" /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Service Type</h3>
        <div className="grid grid-cols-3 gap-3">
          {serviceButtons.map(({ type, label, icon }) => (
            <button key={type} type="button" onClick={() => { form.setValue("serviceType", type); form.setValue("subType", ""); }}
              className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${watchServiceType === type ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary/50"}`}>
              {icon}
              <span className="font-medium text-sm">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <FormField control={form.control} name="subType" render={({ field }) => (
          <FormItem>
            <FormLabel>Category *</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl><SelectTrigger><SelectValue placeholder="Select category..." /></SelectTrigger></FormControl>
              <SelectContent>{subTypes.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="packageName" render={({ field }) => (
          <FormItem>
            <FormLabel>Package Name</FormLabel>
            {availablePackages.length > 0 && (
              <Select onValueChange={(val) => {
                const pkg = availablePackages.find((p) => String(p.id) === val);
                if (pkg) {
                  field.onChange(pkg.name);
                  form.setValue("amount", pkg.price, { shouldDirty: true });
                }
              }} value="">
                <SelectTrigger className="text-muted-foreground text-xs h-7 mb-1">
                  <SelectValue placeholder="⚡ Quick-fill from saved package…" />
                </SelectTrigger>
                <SelectContent>
                  {availablePackages.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>
                      {p.name}{p.subType ? ` · ${p.subType}` : ""} — Rs. {p.price.toLocaleString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <FormControl><Input placeholder="Gold Package, Full Day..." {...field} /></FormControl>
          </FormItem>
        )} />
      </div>

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Schedule</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField control={form.control} name="eventDate" render={({ field }) => (
            <FormItem>
              <FormLabel>Event Date *</FormLabel>
              <FormControl>
                <DatePickerCalendar value={field.value} onChange={field.onChange} placeholder="Select event date" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="editingDeadline" render={({ field }) => (
            <FormItem>
              <FormLabel>Editing Deadline</FormLabel>
              <FormControl>
                <DatePickerCalendar value={field.value} onChange={field.onChange} placeholder="Select deadline" />
              </FormControl>
            </FormItem>
          )} />
          <FormField control={form.control} name="eventTime" render={({ field }) => (
            <FormItem>
              <FormLabel>Start Time</FormLabel>
              <FormControl><Input type="time" {...field} /></FormControl>
            </FormItem>
          )} />
          <FormField control={form.control} name="eventEndTime" render={({ field }) => (
            <FormItem>
              <FormLabel>End Time</FormLabel>
              <FormControl><Input type="time" {...field} /></FormControl>
            </FormItem>
          )} />
          <FormField control={form.control} name="duration" render={({ field }) => (
            <FormItem>
              <FormLabel>Duration (hrs)</FormLabel>
              <FormControl><Input type="number" step="0.5" placeholder="4" {...field} /></FormControl>
            </FormItem>
          )} />
          <FormField control={form.control} name="eventLocation" render={({ field }) => (
            <FormItem>
              <FormLabel>Location / Venue</FormLabel>
              <FormControl><Input placeholder="Address or venue name" {...field} /></FormControl>
            </FormItem>
          )} />
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Financials (Rs.)</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <FormField control={form.control} name="amount" render={({ field }) => (
            <FormItem className="col-span-2 md:col-span-1">
              <FormLabel>Total (Rs.) *</FormLabel>
              <FormControl><Input type="number" placeholder="0" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="depositPaid" render={({ field }) => (
            <FormItem>
              <FormLabel>Deposit (Rs.)</FormLabel>
              <FormControl><Input type="number" placeholder="0" {...field} /></FormControl>
            </FormItem>
          )} />
          <FormField control={form.control} name="paymentMode" render={({ field }) => (
            <FormItem>
              <FormLabel>Pay Mode</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </FormItem>
          )} />
          <FormField control={form.control} name="paymentStatus" render={({ field }) => (
            <FormItem>
              <FormLabel>Pay Status</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  <SelectItem value="unpaid">Unpaid</SelectItem>
                  <SelectItem value="deposit_paid">Deposit Paid</SelectItem>
                  <SelectItem value="fully_paid">Fully Paid</SelectItem>
                </SelectContent>
              </Select>
            </FormItem>
          )} />
        </div>
      </div>

      {(watchServiceType === "photography" || watchServiceType === "both") && (
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Photography Details</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <FormField control={form.control} name="indoorOutdoor" render={({ field }) => (
              <FormItem>
                <FormLabel>Setting</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="indoor">Indoor</SelectItem>
                    <SelectItem value="outdoor">Outdoor</SelectItem>
                    <SelectItem value="both">Both</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="editingStyle" render={({ field }) => (
              <FormItem><FormLabel>Editing Style</FormLabel><FormControl><Input placeholder="Light & Airy, Moody..." {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="numberOfSubjects" render={({ field }) => (
              <FormItem><FormLabel>Subjects</FormLabel><FormControl><Input type="number" placeholder="2" {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="cameraEquipment" render={({ field }) => (
              <FormItem className="col-span-3"><FormLabel>Camera / Equipment</FormLabel><FormControl><Input placeholder="Sony A7IV, 85mm..." {...field} /></FormControl></FormItem>
            )} />
          </div>
        </div>
      )}

      {(watchServiceType === "videography" || watchServiceType === "both") && (
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Videography Details</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <FormField control={form.control} name="shootingMode" render={({ field }) => (
              <FormItem><FormLabel>Shooting Mode</FormLabel><FormControl><Input placeholder="Cinematic, Drone..." {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="storyType" render={({ field }) => (
              <FormItem><FormLabel>Story Type</FormLabel><FormControl><Input placeholder="Narrative..." {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="colorGrading" render={({ field }) => (
              <FormItem><FormLabel>Color Grading</FormLabel><FormControl><Input placeholder="Cinematic..." {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="aspectRatio" render={({ field }) => (
              <FormItem>
                <FormLabel>Aspect Ratio</FormLabel>
                <Select onValueChange={field.onChange} value={field.value || "16:9"}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="16:9">16:9 Widescreen</SelectItem>
                    <SelectItem value="9:16">9:16 Vertical</SelectItem>
                    <SelectItem value="1:1">1:1 Square</SelectItem>
                    <SelectItem value="4:3">4:3 Standard</SelectItem>
                    <SelectItem value="21:9">21:9 Cinematic</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <div className="col-span-2 flex gap-6 items-center pt-6">
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input type="checkbox" className="w-4 h-4" checked={!!audioRecording} onChange={(e) => form.setValue("audioRecording", e.target.checked, { shouldDirty: true })} />
                Audio Recording
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <input type="checkbox" className="w-4 h-4" checked={!!musicIncluded} onChange={(e) => form.setValue("musicIncluded", e.target.checked, { shouldDirty: true })} />
                Music Included
              </label>
            </div>
          </div>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Deliverables & Notes</h3>
        <div className="grid gap-4">
          <FormField control={form.control} name="deliverables" render={({ field }) => (
            <FormItem><FormLabel>Expected Deliverables</FormLabel><FormControl><Textarea rows={3} placeholder="100 edited photos, 5-min highlight video..." {...field} /></FormControl></FormItem>
          )} />
          <FormField control={form.control} name="notes" render={({ field }) => (
            <FormItem><FormLabel>Internal Notes</FormLabel><FormControl><Textarea rows={3} placeholder="Special requirements, equipment notes..." {...field} /></FormControl></FormItem>
          )} />
        </div>
      </div>
    </div>
  );
}

export default function OrderNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [clientTab, setClientTab] = useState<"existing" | "new">("existing");
  const [clientSearch, setClientSearch] = useState("");

  const now = new Date();
  const { data: clients } = useListClients({}, { query: { queryKey: getListClientsQueryKey({}) } });
  const { data: calendar } = useGetOrdersCalendar(
    { month: now.getMonth() + 1, year: now.getFullYear() },
    { query: { queryKey: getGetOrdersCalendarQueryKey({ month: now.getMonth() + 1, year: now.getFullYear() }) } }
  );
  const bookedDates = (calendar || []).map((c: any) => c.date);

  const createOrder = useCreateOrder();
  const createWithClient = useCreateOrderWithClient();

  const existingForm = useForm({ resolver: zodResolver(existingClientSchema), defaultValues: { ...commonDefaults, clientId: 0 } });
  const newForm = useForm({ resolver: zodResolver(newClientSchema), defaultValues: { ...commonDefaults, clientName: "", clientPhone: "", clientEmail: "", clientAddress: "", clientNotes: "" } });

  const filteredClients = (clients || []).filter((c: any) => c.name.toLowerCase().includes(clientSearch.toLowerCase()));

  function onExistingSubmit(data: any) {
    createOrder.mutate({ data: { ...buildOrderBody(data), clientId: data.clientId, status: "confirmed" } }, {
      onSuccess: (order: any) => { toast({ title: "Order created!" }); setLocation(`/orders/${order.id}`); },
      onError: () => toast({ title: "Failed to create order", variant: "destructive" }),
    });
  }

  function onNewClientSubmit(data: any) {
    createWithClient.mutate({
      data: {
        client: { name: data.clientName, phone: data.clientPhone, email: data.clientEmail || undefined, address: data.clientAddress, notes: data.clientNotes },
        order: { ...buildOrderBody(data), status: "confirmed" },
      },
    }, {
      onSuccess: (result: any) => { toast({ title: "Client & order created!" }); setLocation(`/orders/${result.order?.id}`); },
      onError: () => toast({ title: "Failed to create", variant: "destructive" }),
    });
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <Link href="/orders" className="flex items-center text-sm text-muted-foreground hover:text-foreground mb-3">
          <ArrowLeft className="w-4 h-4 mr-1" />Back to Orders
        </Link>
        <h1 className="text-3xl font-bold">New Order</h1>
        <p className="text-muted-foreground mt-1">Book a photography or videography session.</p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <Tabs value={clientTab} onValueChange={(v) => setClientTab(v as any)}>
            <TabsList className="w-full mb-6">
              <TabsTrigger value="existing" className="flex-1">Existing Client</TabsTrigger>
              <TabsTrigger value="new" className="flex-1">New Client</TabsTrigger>
            </TabsList>

            <TabsContent value="existing">
              <Form {...existingForm}>
                <form onSubmit={existingForm.handleSubmit(onExistingSubmit)} className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Select Client</h3>
                    <div className="relative mb-3">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input placeholder="Search clients..." className="pl-9" value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} />
                    </div>
                    <FormField control={existingForm.control} name="clientId" render={({ field }) => (
                      <FormItem>
                        <Select onValueChange={(v) => field.onChange(parseInt(v))} value={field.value ? field.value.toString() : ""}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Choose client..." /></SelectTrigger></FormControl>
                          <SelectContent>
                            {filteredClients.map((c: any) => (
                              <SelectItem key={c.id} value={c.id.toString()}>{c.name} {c.phone && <span className="ml-1 text-muted-foreground">· {c.phone}</span>}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <OrderFields form={existingForm} />
                  <Button type="submit" className="w-full" size="lg" disabled={createOrder.isPending}>
                    {createOrder.isPending ? "Creating..." : "Create Order"}
                  </Button>
                </form>
              </Form>
            </TabsContent>

            <TabsContent value="new">
              <Form {...newForm}>
                <form onSubmit={newForm.handleSubmit(onNewClientSubmit)} className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">New Client</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField control={newForm.control} name="clientName" render={({ field }) => (
                        <FormItem><FormLabel>Full Name *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={newForm.control} name="clientPhone" render={({ field }) => (
                        <FormItem><FormLabel>Phone *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={newForm.control} name="clientEmail" render={({ field }) => (
                        <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>
                      )} />
                      <FormField control={newForm.control} name="clientAddress" render={({ field }) => (
                        <FormItem><FormLabel>Address</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                      )} />
                      <FormField control={newForm.control} name="clientNotes" render={({ field }) => (
                        <FormItem className="col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea rows={2} {...field} /></FormControl></FormItem>
                      )} />
                    </div>
                  </div>
                  <OrderFields form={newForm} />
                  <Button type="submit" className="w-full" size="lg" disabled={createWithClient.isPending}>
                    {createWithClient.isPending ? "Creating..." : "Create Client & Order"}
                  </Button>
                </form>
              </Form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
