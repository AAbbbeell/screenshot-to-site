import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Loader2, PackageX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/site/EmptyState";
import { StatusBadge } from "@/components/site/StatusBadge";
import { DeliveryBlock, OrderDetailSkeleton, OrderItemsList, OrderTimeline, OrderTotals, OrderTracker, useOrderBundle } from "@/components/site/OrderDetail";
import { supabase } from "@/integrations/supabase/client";
import { allowedNextStatuses, type OrderStatus } from "@/lib/commerce";
import { errorMessage, formatDate, titleCase } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/orders/$id")({
  component: AdminOrder,
});

function AdminOrder() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data, isLoading } = useOrderBundle(id);
  const [next, setNext] = useState<OrderStatus | "">("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (isLoading) return <OrderDetailSkeleton />;
  if (!data) return <EmptyState icon={PackageX} title="Order not found" action={<Button asChild variant="ink"><Link to="/admin/orders">Back to orders</Link></Button>} />;
  const { order } = data;
  const options = allowedNextStatuses(order.status);

  const update = async () => {
    if (!next) return;
    if (next === "cancelled" && !window.confirm("Cancel this order? Stock will be returned.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("update_order_status", { _order_id: id, _status: next, _note: note });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success(`Order marked ${next}`);
    setNext("");
    setNote("");
    qc.invalidateQueries({ queryKey: ["order-bundle", id] });
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
    qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  return (
    <div className="space-y-6">
      <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All orders</Link>
      <PageTitle title={`Order ${order.reference}`} description={`Placed ${formatDate(order.created_at, true)}`} actions={<StatusBadge status={order.status} className="text-sm" />} />
      <section className="surface p-6"><OrderTracker status={order.status} /></section>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="mb-2 text-xl">Items</h2>
            <OrderItemsList items={data.items} />
            <div className="mt-4 border-t pt-4"><OrderTotals order={order} /></div>
          </section>
          <section className="surface p-6">
            <h2 className="mb-3 text-xl">History</h2>
            <OrderTimeline {...data} />
          </section>
        </div>
        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="mb-3 text-lg">Update status</h2>
            {options.length === 0 ? (
              <p className="text-sm text-muted-foreground">This order is {order.status} and can't be changed.</p>
            ) : (
              <div className="space-y-3">
                <Select value={next} onValueChange={(v) => setNext(v as OrderStatus)}>
                  <SelectTrigger aria-label="New status"><SelectValue placeholder="Choose new status" /></SelectTrigger>
                  <SelectContent>{options.map((s) => <SelectItem key={s} value={s}>{titleCase(s)}</SelectItem>)}</SelectContent>
                </Select>
                <div className="space-y-1.5">
                  <Label htmlFor="note">Message to customer (optional)</Label>
                  <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} placeholder="e.g. Your rider will call before arriving" />
                </div>
                <Button variant="ink" className="w-full" disabled={!next || busy} onClick={update}>
                  {busy && <Loader2 className="animate-spin" />} Update order
                </Button>
              </div>
            )}
          </section>
          <section className="surface p-6">
            <h2 className="mb-3 text-lg">Customer</h2>
            <p className="mb-3 text-sm text-muted-foreground">{order.customer_email}</p>
            <DeliveryBlock order={order} />
          </section>
          <section className="surface p-6">
            <h2 className="mb-3 text-lg">Payment</h2>
            <div className="flex items-center justify-between text-sm"><span>{order.payment_method === "cod" ? "Cash on delivery" : titleCase(order.payment_method)}</span><StatusBadge status={order.payment_status} /></div>
            {order.payment_method === "cod" && order.payment_status === "unpaid" && <p className="mt-2 text-xs text-muted-foreground">Marked paid automatically when delivered.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
