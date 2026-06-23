import { useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useSettings } from "@/hooks/use-settings";
import {
  useGetOrder, getGetOrderQueryKey, getListOrdersQueryKey,
  useUpdateOrderStatus, useDeleteOrder, useGetClient, getGetClientQueryKey, useUpdateOrder,
  useMarkOrderFullyPaid, useFullyCompleteOrder,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Calendar, Camera, Clock, MapPin, Printer, Trash2, Video, Edit, Hash, Banknote, CheckCircle2, CircleDollarSign, Star } from "lucide-react";
import { format } from "date-fns";
import { UpdateOrderStatusBodyStatus } from "@workspace/api-client-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { printHtml } from "@/lib/print";

const orderUpdateSchema = z.object({
  eventDate: z.string().min(1),
  eventTime: z.string().optional(),
  eventEndTime: z.string().optional(),
  editingDeadline: z.string().optional(),
  eventLocation: z.string().optional(),
  duration: z.coerce.number().optional(),
  notes: z.string().optional(),
  deliverables: z.string().optional(),
  packageName: z.string().optional(),
  amount: z.coerce.number().optional(),
  depositPaid: z.coerce.number().optional(),
  paymentMode: z.string().optional(),
  paymentStatus: z.string().optional(),
});

const markPaidSchema = z.object({
  paymentMode: z.enum(["cash", "bank_transfer", "cheque", "online", "other"]),
  reference: z.string().optional(),
  pocketName: z.string().optional(),
});

const paymentModeLabels: Record<string, string> = {
  cash: "Cash", bank_transfer: "Bank Transfer", cheque: "Cheque", online: "Online", other: "Other",
};
const paymentStatusColors: Record<string, string> = {
  unpaid: "text-red-400", deposit_paid: "text-yellow-400", fully_paid: "text-emerald-400",
};
const statusBadge: Record<string, string> = {
  pending: "outline", confirmed: "secondary", in_progress: "secondary",
  completed: "default", fully_completed: "default", cancelled: "destructive",
};

function generatePDFReceipt(order: any, client: any, studio?: { studio_name?: string; studio_phone?: string; studio_email?: string; studio_address?: string }) {
  const balance = order.amount - (order.depositPaid || 0);
  const isPaid = order.paymentStatus === 'fully_paid';
  const isDeposit = order.paymentStatus === 'deposit_paid';
  const clientName = client?.name || order.clientName || '';
  const serviceLabel = order.serviceType === 'both' ? 'Photography & Videography' : order.serviceType === 'photography' ? 'Photography' : 'Videography';
  const studioName    = studio?.studio_name    || 'Vexon Studios';
  const studioPhone   = studio?.studio_phone   || '+94 77 000 0000';
  const studioEmail   = studio?.studio_email   || 'hello@vexonstudios.com';
  const studioAddress = studio?.studio_address || 'Colombo, Sri Lanka';
  const studioNameLower = studioName.toLowerCase();
  const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<title>Invoice — ${order.orderCode}${clientName ? ` — ${clientName}` : ''} | ${studioName}</title>
<style>
  @page{size:A4 portrait;margin:8mm 12mm;}
  *{margin:0;padding:0;box-sizing:border-box;}
  body{font-family:'Helvetica Neue',Arial,sans-serif;color:#0d0d0d;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-size:11px;}
  .page{max-width:100%;padding:18px 24px 20px;position:relative;}

  .wm{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-35deg);font-size:80px;font-weight:900;letter-spacing:10px;color:rgba(0,0,0,0.03);pointer-events:none;white-space:nowrap;z-index:0;}
  .paid-stamp{position:absolute;top:80px;right:24px;border:4px solid #15803d;border-radius:5px;padding:5px 14px;transform:rotate(-12deg);opacity:0.13;pointer-events:none;}
  .paid-stamp span{font-size:34px;font-weight:900;color:#15803d;letter-spacing:4px;display:block;}

  .header{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:14px;}
  .logo-text{font-size:22px;font-weight:300;letter-spacing:-0.5px;color:#0d0d0d;line-height:1;}
  .logo-dot{color:#2563eb;}
  .brand-tag{font-size:8.5px;text-transform:uppercase;letter-spacing:2.5px;color:#aaa;margin-top:5px;}
  .brand-contact{font-size:10px;color:#666;margin-top:7px;line-height:1.7;}
  .inv-right{text-align:right;}
  .inv-label{font-size:8px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:#bbb;margin-bottom:6px;}
  .inv-code{font-size:22px;font-weight:800;color:#0d0d0d;letter-spacing:-1px;line-height:1;}
  .inv-meta{margin-top:8px;}
  .inv-meta table{margin-left:auto;border-collapse:collapse;}
  .inv-meta td{font-size:10px;padding:2px 0;vertical-align:top;}
  .inv-meta td:first-child{color:#aaa;padding-right:16px;font-size:9.5px;}
  .inv-meta td:last-child{font-weight:600;color:#0d0d0d;}

  .gold-bar{height:2.5px;background:linear-gradient(90deg,#f59e0b 0%,#d97706 60%,transparent 100%);margin:12px 0 16px;border-radius:2px;}

  .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:36px;margin-bottom:16px;}
  .blk-label{font-size:8px;font-weight:700;text-transform:uppercase;letter-spacing:2px;color:#bbb;margin-bottom:6px;padding-bottom:4px;border-bottom:1px solid #f0f0f0;}
  .blk-name{font-size:14px;font-weight:700;color:#0d0d0d;margin-bottom:4px;line-height:1.3;}
  .blk-sub{font-size:10.5px;color:#666;line-height:1.7;}
  .blk-sub b{color:#333;font-weight:600;}

  .svc-table{width:100%;border-collapse:collapse;margin-bottom:0;}
  .svc-table thead tr{background:#f7f7f7;}
  .svc-table th{font-size:8px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#aaa;padding:8px 12px;border-top:1px solid #ebebeb;border-bottom:1px solid #ebebeb;text-align:left;}
  .svc-table th.r{text-align:right;}
  .svc-table td{padding:12px 12px;border-bottom:1px solid #f3f3f3;font-size:11.5px;vertical-align:top;}
  .svc-table td.r{text-align:right;font-weight:700;font-size:12px;vertical-align:middle;}
  .svc-table td.center{text-align:center;color:#aaa;vertical-align:middle;}
  .item-name{font-weight:700;color:#0d0d0d;margin-bottom:3px;font-size:12px;}
  .item-desc{font-size:10px;color:#888;line-height:1.5;max-width:400px;}

  .totals-wrap{display:flex;justify-content:flex-end;margin-top:4px;}
  .totals{width:300px;}
  .t-row{display:flex;justify-content:space-between;align-items:center;padding:6px 0;font-size:11px;border-bottom:1px solid #f3f3f3;}
  .t-row.muted{color:#888;}
  .t-row.dep{color:#16a34a;}
  .t-row.grand{border-top:2px solid #0d0d0d;border-bottom:none;padding-top:10px;margin-top:4px;font-size:15px;font-weight:800;color:#0d0d0d;}

  .pay-block{margin-top:14px;background:#f8f8f8;border-radius:8px;padding:12px 16px;display:flex;flex-wrap:wrap;gap:24px;}
  .pay-lbl{font-size:8px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#bbb;margin-bottom:3px;}
  .pay-val{font-size:11.5px;font-weight:600;color:#0d0d0d;}
  .badge{display:inline-block;padding:3px 10px;border-radius:20px;font-size:10px;font-weight:700;letter-spacing:0.5px;}
  .badge-paid{background:#dcfce7;color:#15803d;}
  .badge-dep{background:#fef9c3;color:#854d0e;}
  .badge-unpaid{background:#fee2e2;color:#b91c1c;}

  .footer{margin-top:16px;padding-top:14px;border-top:1px solid #ebebeb;display:grid;grid-template-columns:1.4fr 1fr;gap:28px;align-items:start;}
  .terms-lbl{font-size:8px;font-weight:700;text-transform:uppercase;letter-spacing:1.5px;color:#bbb;margin-bottom:5px;}
  .terms-text{font-size:9.5px;color:#aaa;line-height:1.7;}
  .sig-area{padding-top:28px;text-align:center;}
  .sig-line{border-top:1px solid #ccc;margin-bottom:5px;}
  .sig-txt{font-size:9.5px;color:#aaa;}
  .page-foot{text-align:center;margin-top:10px;font-size:9px;color:#ccc;letter-spacing:0.5px;padding-top:10px;border-top:1px solid #f3f3f3;}
</style></head>
<body>
<div class="wm">${studioName.toUpperCase()}</div>
<div class="page">
  ${isPaid ? '<div class="paid-stamp"><span>PAID</span></div>' : ''}

  <div class="header">
    <div>
      <div class="logo-text">${studioNameLower}</div>
      <div class="brand-tag">Photography &amp; Videography</div>
      <div class="brand-contact">${studioEmail} · ${studioPhone} · ${studioAddress}</div>
    </div>
    <div class="inv-right">
      <div class="inv-label">Invoice</div>
      <div class="inv-code">${order.orderCode}</div>
      <div class="inv-meta">
        <table>
          <tr><td>Invoice No</td><td>INV-${String(order.id).padStart(5,'0')}</td></tr>
          <tr><td>Issue Date</td><td>${format(new Date(), 'MMM d, yyyy')}</td></tr>
          <tr><td>Event Date</td><td>${format(new Date(order.eventDate), 'MMM d, yyyy')}</td></tr>
          ${order.editingDeadline ? `<tr><td>Deadline</td><td>${format(new Date(order.editingDeadline), 'MMM d, yyyy')}</td></tr>` : ''}
        </table>
      </div>
    </div>
  </div>

  <div class="gold-bar"></div>

  <div class="info-grid">
    <div>
      <div class="blk-label">Bill To</div>
      <div class="blk-name">${clientName}</div>
      <div class="blk-sub">
        ${client?.email ? `${client.email}<br>` : ''}
        ${client?.phone ? `${client.phone}<br>` : ''}
        ${client?.address ? `${client.address}` : ''}
      </div>
    </div>
    <div>
      <div class="blk-label">Project Details</div>
      <div class="blk-name">${order.subType}</div>
      <div class="blk-sub">
        ${order.packageName ? `<b>Package:</b> ${order.packageName}<br>` : ''}
        <b>Service:</b> ${serviceLabel}<br>
        <b>Date:</b> ${format(new Date(order.eventDate), 'MMM d, yyyy')}${order.eventTime ? ` · ${order.eventTime}` : ''}${order.eventEndTime ? ` – ${order.eventEndTime}` : ''}<br>
        ${order.eventLocation ? `<b>Location:</b> ${order.eventLocation}<br>` : ''}
        ${order.duration ? `<b>Duration:</b> ${order.duration} hrs` : ''}
      </div>
    </div>
  </div>

  <table class="svc-table">
    <thead><tr>
      <th>Service Description</th>
      <th class="center" style="width:48px">Qty</th>
      <th class="r" style="width:120px">Amount</th>
    </tr></thead>
    <tbody><tr>
      <td>
        <div class="item-name">${order.packageName || order.subType}</div>
        ${order.deliverables ? `<div class="item-desc">${order.deliverables}</div>` : ''}
        ${order.notes ? `<div class="item-desc" style="margin-top:3px;font-style:italic">${order.notes}</div>` : ''}
      </td>
      <td class="center">1</td>
      <td class="r">Rs. ${order.amount.toLocaleString()}</td>
    </tr></tbody>
  </table>

  <div class="totals-wrap">
    <div class="totals">
      <div class="t-row muted"><span>Subtotal</span><span>Rs. ${order.amount.toLocaleString()}</span></div>
      ${order.depositPaid && Number(order.depositPaid) > 0 ? `<div class="t-row dep"><span>Deposit Paid</span><span>− Rs. ${Number(order.depositPaid).toLocaleString()}</span></div>` : ''}
      <div class="t-row grand"><span>Balance Due</span><span>Rs. ${balance.toLocaleString()}</span></div>
    </div>
  </div>

  <div class="pay-block">
    <div><div class="pay-lbl">Payment Mode</div><div class="pay-val">${paymentModeLabels[order.paymentMode] || order.paymentMode || '—'}</div></div>
    <div><div class="pay-lbl">Payment Status</div><div><span class="badge ${isPaid ? 'badge-paid' : isDeposit ? 'badge-dep' : 'badge-unpaid'}">${isPaid ? 'Fully Paid' : isDeposit ? 'Deposit Paid' : 'Unpaid'}</span></div></div>
    <div><div class="pay-lbl">Total Contract</div><div class="pay-val">Rs. ${order.amount.toLocaleString()}</div></div>
    ${order.paymentMethod ? `<div><div class="pay-lbl">Reference</div><div class="pay-val">${order.paymentMethod}</div></div>` : ''}
  </div>

  <div class="footer">
    <div>
      <div class="terms-lbl">Terms &amp; Conditions</div>
      <div class="terms-text">
        All outstanding balances are due in full before delivery of final edited files and media.<br>
        Deposits are non-refundable once event coverage has commenced.<br>
        Editing timelines are subject to the agreed schedule and scope.<br>
        Raw/unedited files are not included unless explicitly agreed in writing.<br>
        Vexon Studios retains the right to use shoot imagery for portfolio purposes unless otherwise agreed.
      </div>
    </div>
    <div class="sig-area">
      <div class="sig-line"></div>
      <div class="sig-txt">Authorized Signature &amp; Date</div>
    </div>
  </div>

  <div class="page-foot">${studioNameLower} · Photography &amp; Videography · ${studioAddress} · ${studioEmail}</div>
</div>
<script>setTimeout(()=>window.print(),400);</script>
</body></html>`;
  printHtml(html, `Vexon-Invoice-${order?.orderCode ?? "order"}.html`);
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const orderId = parseInt(id, 10);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isMarkPaidOpen, setIsMarkPaidOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: studioSettings } = useSettings();
  const { data: order, isLoading, refetch } = useGetOrder(orderId, { query: { enabled: !!orderId, queryKey: getGetOrderQueryKey(orderId) } });

  function invalidateAll() {
    refetch();
    queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey({}) });
    queryClient.invalidateQueries({ queryKey: ["listOrders"] });
  }
  const { data: client } = useGetClient(order?.clientId || 0, { query: { enabled: !!order?.clientId, queryKey: getGetClientQueryKey(order?.clientId || 0) } });
  const updateStatus = useUpdateOrderStatus();
  const updateOrder = useUpdateOrder();
  const deleteOrder = useDeleteOrder();
  const markPaid = useMarkOrderFullyPaid();
  const fullyComplete = useFullyCompleteOrder();

  const form = useForm({ resolver: zodResolver(orderUpdateSchema),
    values: {
      eventDate: order?.eventDate || "",
      eventTime: order?.eventTime || "",
      eventEndTime: order?.eventEndTime || "",
      editingDeadline: order?.editingDeadline || "",
      eventLocation: order?.eventLocation || "",
      duration: order?.duration,
      notes: order?.notes || "",
      deliverables: order?.deliverables || "",
      packageName: order?.packageName || "",
      amount: order?.amount,
      depositPaid: order?.depositPaid,
      paymentMode: order?.paymentMode || "cash",
      paymentStatus: order?.paymentStatus || "unpaid",
    }
  });

  const paidForm = useForm({ resolver: zodResolver(markPaidSchema),
    defaultValues: { paymentMode: "cash", reference: "", pocketName: "" }
  });

  if (isLoading || !order) return <div className="animate-pulse p-8 text-center text-muted-foreground">Loading...</div>;

  const balance = order.amount - (order.depositPaid || 0);
  const isFullyPaid = order.paymentStatus === "fully_paid";
  const isCompleted = order.status === "completed" || order.status === "fully_completed";
  const isFullyCompleted = order.status === "fully_completed";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start print:hidden flex-wrap gap-4">
        <div>
          <Link href="/orders" className="flex items-center text-sm text-muted-foreground hover:text-foreground mb-3">
            <ArrowLeft className="w-4 h-4 mr-1" />Back to Orders
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold">{order.clientName}</h1>
            <span className="text-muted-foreground font-mono text-sm flex items-center gap-1"><Hash className="w-3 h-3" />{order.orderCode}</span>
            <Badge variant={(statusBadge[order.status] as any) || "outline"} className={isFullyCompleted ? "bg-emerald-600 text-white border-emerald-600" : ""}>
              {order.status.replace(/_/g, " ").toUpperCase()}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">{order.subType}{order.packageName && <span className="text-primary ml-2">• {order.packageName}</span>}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Mark work complete */}
          {!isCompleted && (
            <Button
              variant="outline"
              className="border-emerald-600 text-emerald-500 hover:bg-emerald-600/10"
              onClick={() => {
                updateStatus.mutate({ id: orderId, data: { status: "completed" } }, {
                  onSuccess: () => { toast({ title: "Marked as completed" }); invalidateAll(); },
                });
              }}
            >
              <CheckCircle2 className="w-4 h-4 mr-2" />Mark Complete
            </Button>
          )}

          {/* Mark balance paid */}
          {!isFullyPaid && (
            <Button
              variant="outline"
              className="border-primary text-primary hover:bg-primary/10"
              onClick={() => setIsMarkPaidOpen(true)}
            >
              <CircleDollarSign className="w-4 h-4 mr-2" />Mark Paid
            </Button>
          )}

          {/* Fully complete (work done + paid) */}
          {isCompleted && isFullyPaid && !isFullyCompleted && (
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={() => fullyComplete.mutate({ id: orderId }, {
                onSuccess: () => { toast({ title: "Order fully completed!", description: "All work and payments are done." }); invalidateAll(); },
              })}
            >
              <Star className="w-4 h-4 mr-2" />Fully Complete
            </Button>
          )}

          <Button variant="outline" onClick={() => generatePDFReceipt(order, client, studioSettings)}>
            <Printer className="w-4 h-4 mr-2" />PDF Receipt
          </Button>

          <Select value={order.status} onValueChange={(val) => updateStatus.mutate({ id: orderId, data: { status: val as UpdateOrderStatusBodyStatus } }, { onSuccess: () => invalidateAll() })}>
            <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="fully_completed">Fully Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          <Button variant="outline" size="icon" onClick={() => setIsEditDialogOpen(true)}>
            <Edit className="w-4 h-4" />
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="icon"><Trash2 className="w-4 h-4" /></Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Order?</AlertDialogTitle>
                <AlertDialogDescription>This permanently deletes the order and all its data.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => deleteOrder.mutate({ id: orderId }, { onSuccess: () => setLocation("/orders") })} className="bg-destructive">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Status Banner */}
      {isFullyCompleted && (
        <div className="bg-emerald-600/10 border border-emerald-600/30 rounded-xl p-4 flex items-center gap-3">
          <Star className="w-5 h-5 text-emerald-500 fill-emerald-500" />
          <div>
            <div className="font-semibold text-emerald-400">Fully Completed</div>
            <div className="text-xs text-muted-foreground">All event work delivered and full payment received.</div>
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle>Project Details</CardTitle>
              {order.serviceType === 'photography' ? <Camera className="w-5 h-5 text-primary" /> : <Video className="w-5 h-5 text-purple-500" />}
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <div><div className="text-sm text-muted-foreground">Category</div><div className="font-medium mt-1">{order.subType}</div></div>
              {order.packageName && <div><div className="text-sm text-muted-foreground">Package</div><div className="font-medium mt-1">{order.packageName}</div></div>}
              <div>
                <div className="text-sm text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3" />Event Date</div>
                <div className="font-medium mt-1">{format(new Date(order.eventDate), "MMMM d, yyyy")}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" />Time</div>
                <div className="font-medium mt-1">
                  {order.eventTime || "—"}
                  {order.eventEndTime && <span className="text-muted-foreground"> → {order.eventEndTime}</span>}
                </div>
              </div>
              {order.editingDeadline && (
                <div>
                  <div className="text-sm text-muted-foreground">Editing Deadline</div>
                  <div className={`font-medium mt-1 ${new Date(order.editingDeadline) < new Date() && !isCompleted ? "text-red-400" : ""}`}>
                    {format(new Date(order.editingDeadline), "MMMM d, yyyy")}
                  </div>
                </div>
              )}
              {order.eventLocation && (
                <div className="col-span-2">
                  <div className="text-sm text-muted-foreground flex items-center gap-1"><MapPin className="w-3 h-3" />Location</div>
                  <div className="font-medium mt-1">{order.eventLocation}</div>
                </div>
              )}
              {order.duration && <div><div className="text-sm text-muted-foreground">Duration</div><div className="font-medium mt-1">{order.duration} hrs</div></div>}
            </CardContent>
          </Card>

          {/* Photography/Videography specs */}
          {order.serviceType === "photography" && (order.indoorOutdoor || order.cameraEquipment || order.editingStyle || order.numberOfSubjects) && (
            <Card>
              <CardHeader><CardTitle>Photography Specs</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                {order.indoorOutdoor && <div><div className="text-sm text-muted-foreground">Setting</div><div className="font-medium mt-1 capitalize">{order.indoorOutdoor}</div></div>}
                {order.cameraEquipment && <div><div className="text-sm text-muted-foreground">Equipment</div><div className="font-medium mt-1">{order.cameraEquipment}</div></div>}
                {order.editingStyle && <div><div className="text-sm text-muted-foreground">Editing Style</div><div className="font-medium mt-1">{order.editingStyle}</div></div>}
                {order.numberOfSubjects && <div><div className="text-sm text-muted-foreground">Subjects</div><div className="font-medium mt-1">{order.numberOfSubjects}</div></div>}
              </CardContent>
            </Card>
          )}
          {order.serviceType === "videography" && (order.shootingMode || order.colorGrading || order.aspectRatio) && (
            <Card>
              <CardHeader><CardTitle>Videography Specs</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                {order.shootingMode && <div><div className="text-sm text-muted-foreground">Mode</div><div className="font-medium mt-1">{order.shootingMode}</div></div>}
                {order.storyType && <div><div className="text-sm text-muted-foreground">Story Type</div><div className="font-medium mt-1">{order.storyType}</div></div>}
                {order.colorGrading && <div><div className="text-sm text-muted-foreground">Color Grading</div><div className="font-medium mt-1">{order.colorGrading}</div></div>}
                {order.aspectRatio && <div><div className="text-sm text-muted-foreground">Aspect Ratio</div><div className="font-medium mt-1">{order.aspectRatio}</div></div>}
                <div className="flex gap-6">
                  <div><div className="text-sm text-muted-foreground">Audio</div><div className="font-medium mt-1">{order.audioRecording ? "Yes" : "No"}</div></div>
                  <div><div className="text-sm text-muted-foreground">Music</div><div className="font-medium mt-1">{order.musicIncluded ? "Yes" : "No"}</div></div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Deliverables & Notes</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div><h4 className="text-sm text-muted-foreground mb-2">Expected Deliverables</h4>
                <div className="bg-muted p-4 rounded-md text-sm whitespace-pre-wrap">{order.deliverables || "None documented."}</div></div>
              <div><h4 className="text-sm text-muted-foreground mb-2">Internal Notes</h4>
                <div className="bg-muted p-4 rounded-md text-sm whitespace-pre-wrap">{order.notes || "No notes."}</div></div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Client</CardTitle></CardHeader>
            <CardContent>
              {client ? (
                <div className="space-y-3">
                  <div>
                    <div className="font-semibold text-lg">{client.name}</div>
                    <a href={`mailto:${client.email}`} className="text-sm text-primary hover:underline">{client.email}</a>
                    <div className="text-sm mt-1">{client.phone}</div>
                    {client.address && <div className="text-xs text-muted-foreground mt-1">{client.address}</div>}
                  </div>
                  <Button variant="outline" className="w-full" asChild>
                    <Link href={`/clients/${client.id}`}>View Profile</Link>
                  </Button>
                </div>
              ) : <div className="text-sm text-muted-foreground">Unavailable</div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Financials</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Total</span>
                <span className="font-semibold">Rs. {order.amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-muted-foreground">Deposit</span>
                <span className="text-emerald-500 font-semibold">− Rs. {(order.depositPaid || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 font-bold text-lg">
                <span>Balance Due</span>
                <span className={balance > 0 ? "text-primary" : "text-emerald-500"}>Rs. {balance.toLocaleString()}</span>
              </div>
              <div className="pt-3 border-t space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground flex items-center gap-1"><Banknote className="w-3 h-3" />Payment Mode</span>
                  <span>{paymentModeLabels[order.paymentMode] || order.paymentMode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Payment Status</span>
                  <span className={paymentStatusColors[order.paymentStatus] || ""}>{order.paymentStatus?.replace("_", " ")}</span>
                </div>
                {order.paymentMethod && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Reference</span>
                    <span className="font-mono text-xs">{order.paymentMethod}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Mark Paid Dialog */}
      <Dialog open={isMarkPaidOpen} onOpenChange={setIsMarkPaidOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Record Full Payment</DialogTitle>
            <DialogDescription className="sr-only">Mark the remaining balance as fully received</DialogDescription>
          </DialogHeader>
          <div className="text-sm text-muted-foreground mb-4">
            Mark Rs. {balance.toLocaleString()} as received. A budget income entry will be created automatically.
          </div>
          <Form {...paidForm}>
            <form onSubmit={paidForm.handleSubmit((data) => {
              const payload = { ...data, pocketName: data.pocketName === "none" ? undefined : data.pocketName } as typeof data & { paymentMode: "cash" | "bank_transfer" | "cheque" | "online" | "other" };
              markPaid.mutate({ id: orderId, data: payload }, {
                onSuccess: () => { toast({ title: "Payment recorded!", description: "Budget has been updated automatically." }); setIsMarkPaidOpen(false); invalidateAll(); },
                onError: () => toast({ title: "Failed to record payment", variant: "destructive" }),
              });
            })} className="space-y-4">
              <FormField control={paidForm.control} name="paymentMode" render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment Mode</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                      <SelectItem value="cheque">Cheque</SelectItem>
                      <SelectItem value="online">Online Payment</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={paidForm.control} name="reference" render={({ field }) => (
                <FormItem>
                  <FormLabel>Reference (optional)</FormLabel>
                  <FormControl><Input placeholder="Transaction ID, cheque #..." {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={paidForm.control} name="pocketName" render={({ field }) => (
                <FormItem>
                  <FormLabel>Assign to Pocket (optional)</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || "none"}>
                    <FormControl><SelectTrigger><SelectValue placeholder="No pocket assigned" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="none">No pocket</SelectItem>
                      <SelectItem value="Dilshan">Dilshan</SelectItem>
                      <SelectItem value="Tharusha">Tharusha</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <Button type="submit" className="w-full" disabled={markPaid.isPending}>
                {markPaid.isPending ? "Recording..." : `Record Payment — Rs. ${balance.toLocaleString()}`}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Order</DialogTitle>
            <DialogDescription className="sr-only">Update the order details and save changes</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => {
              updateOrder.mutate({ id: orderId, data: { ...order, ...data } as any }, {
                onSuccess: () => { toast({ title: "Order updated" }); setIsEditDialogOpen(false); refetch(); },
                onError: () => toast({ title: "Failed to update", variant: "destructive" }),
              });
            })} className="grid grid-cols-2 gap-4 mt-2">
              <FormField control={form.control} name="eventDate" render={({ field }) => (
                <FormItem><FormLabel>Event Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="editingDeadline" render={({ field }) => (
                <FormItem><FormLabel>Editing Deadline</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="eventTime" render={({ field }) => (
                <FormItem><FormLabel>Start Time</FormLabel><FormControl><Input type="time" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="eventEndTime" render={({ field }) => (
                <FormItem><FormLabel>End Time</FormLabel><FormControl><Input type="time" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="duration" render={({ field }) => (
                <FormItem><FormLabel>Duration (hrs)</FormLabel><FormControl><Input type="number" step="0.5" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="eventLocation" render={({ field }) => (
                <FormItem><FormLabel>Location</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="packageName" render={({ field }) => (
                <FormItem><FormLabel>Package</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="amount" render={({ field }) => (
                <FormItem><FormLabel>Total (Rs.)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="depositPaid" render={({ field }) => (
                <FormItem><FormLabel>Deposit Paid (Rs.)</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="paymentMode" render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment Mode</FormLabel>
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
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="paymentStatus" render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment Status</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="unpaid">Unpaid</SelectItem>
                      <SelectItem value="deposit_paid">Deposit Paid</SelectItem>
                      <SelectItem value="fully_paid">Fully Paid</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="deliverables" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel>Deliverables</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem className="col-span-2"><FormLabel>Notes</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="col-span-2">
                <Button type="submit" className="w-full" disabled={updateOrder.isPending}>Save Changes</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
