import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, PackageX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { EmptyState } from "@/components/site/EmptyState";
import { StatusBadge } from "@/components/site/StatusBadge";
import { DeliveryBlock, OrderDetailSkeleton, OrderItemsList, OrderTimeline, OrderTotals, OrderTracker, useOrderBundle } from "@/components/site/OrderDetail";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage, formatDate, titleCase } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/account/orders/$id")({
  component: MyOrder,
});

function MyOrder() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data, isLoading } = useOrderBundle(id);

  if (isLoading) return <OrderDetailSkeleton />;
  if (!data) return <EmptyState icon={PackageX} title="Order not found" action={<Button asChild variant="ink"><Link to="/account/orders">Back to orders</Link></Button>} />;
  const { order } = data;

  const cancel = async () => {
    const { error } = await supabase.rpc("cancel_my_order", { _order_id: id });
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success("Order cancelled");
    qc.invalidateQueries({ queryKey: ["order-bundle", id] });
    qc.invalidateQueries({ queryKey: ["my-orders"] });
  };

  return (
    <div className="space-y-6">
      <Link to="/account/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> All orders</Link>
      <PageTitle
        title={`Order ${order.reference}`}
        description={`Placed ${formatDate(order.created_at, true)}`}
        actions={
          order.status === "pending" && (
            <ConfirmDialog
              trigger={<Button variant="outline">Cancel order</Button>}
              title="Cancel this order?"
              description="The items will be returned to stock. This can't be undone."
              confirmLabel="Cancel order"
              onConfirm={cancel}
            />
          )
        }
      />
      <section className="surface p-6"><OrderTracker status={order.status} /></section>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="surface p-6">
          <h2 className="mb-2 text-xl">Items</h2>
          <OrderItemsList items={data.items} />
          <div className="mt-4 border-t pt-4"><OrderTotals order={order} /></div>
        </section>
        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="mb-3 text-lg">Delivery</h2>
            <DeliveryBlock order={order} />
          </section>
          <section className="surface p-6">
            <h2 className="mb-3 text-lg">Payment</h2>
            <div className="flex items-center justify-between text-sm"><span>{order.payment_method === "cod" ? "Cash on delivery" : titleCase(order.payment_method)}</span><StatusBadge status={order.payment_status} /></div>
          </section>
          <section className="surface p-6">
            <h2 className="mb-3 text-lg">History</h2>
            <OrderTimeline {...data} />
          </section>
        </div>
      </div>
    </div>
  );
}
