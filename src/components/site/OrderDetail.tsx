import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatNaira, titleCase } from "@/lib/format";
import type { Order, OrderItem } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { OrderSummary } from "./OrderSummary";
import { cn } from "@/lib/utils";

export type OrderBundle = {
  order: Order;
  items: OrderItem[];
  history: { id: string; status: string; note: string | null; created_at: string }[];
};

export function useOrderBundle(id: string) {
  return useQuery({
    queryKey: ["order-bundle", id],
    queryFn: async (): Promise<OrderBundle | null> => {
      const [o, i, h] = await Promise.all([
        supabase.from("orders").select("*").eq("id", id).maybeSingle(),
        supabase.from("order_items").select("*").eq("order_id", id).order("created_at"),
        supabase.from("order_status_history").select("id, status, note, created_at").eq("order_id", id).order("created_at"),
      ]);
      if (o.error) throw o.error;
      if (!o.data) return null;
      return { order: o.data as Order, items: (i.data ?? []) as OrderItem[], history: h.data ?? [] };
    },
  });
}

const STEPS = ["pending", "processing", "shipped", "delivered"] as const;

export function OrderTracker({ status }: { status: string }) {
  if (status === "cancelled") {
    return <div className="rounded-2xl bg-danger-soft p-4 text-sm font-medium text-destructive">This order was cancelled.</div>;
  }
  const current = STEPS.indexOf(status as (typeof STEPS)[number]);
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-col items-center text-center">
          <span className={cn("grid h-9 w-9 place-items-center rounded-full border-2 text-xs font-semibold", i <= current ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground")}>
            {i < current ? <Check className="h-4 w-4" /> : i + 1}
          </span>
          <span className={cn("mt-2 text-xs font-medium", i <= current ? "text-foreground" : "text-muted-foreground")}>{titleCase(s)}</span>
        </li>
      ))}
    </ol>
  );
}

export function OrderItemsList({ items }: { items: OrderItem[] }) {
  return (
    <ul className="divide-y">
      {items.map((it) => (
        <li key={it.id} className="flex items-center gap-4 py-3">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted">
            {it.product_image && <img src={it.product_image} alt="" loading="lazy" className="h-full w-full object-cover" />}
          </div>
          <div className="flex-1">
            <p className="font-medium">{it.product_name}</p>
            <p className="text-xs text-muted-foreground">{formatNaira(it.unit_price)} × {it.quantity}</p>
          </div>
          <p className="font-semibold">{formatNaira(it.line_total)}</p>
        </li>
      ))}
    </ul>
  );
}

export function OrderTimeline({ history }: OrderBundle) {
  return (
    <ol className="space-y-4">
      {history.map((h) => (
        <li key={h.id} className="flex gap-3">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
          <div>
            <div className="flex items-center gap-2"><StatusBadge status={h.status} /><span className="text-xs text-muted-foreground">{formatDate(h.created_at, true)}</span></div>
            {h.note && <p className="mt-1 text-sm text-muted-foreground">{h.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function DeliveryBlock({ order }: { order: Order }) {
  return (
    <div className="space-y-1 text-sm">
      <p className="font-medium">{order.delivery_name}</p>
      <p className="text-muted-foreground">{order.delivery_phone}</p>
      <p className="text-muted-foreground">{order.delivery_line1}{order.delivery_line2 ? `, ${order.delivery_line2}` : ""}</p>
      <p className="text-muted-foreground">{order.delivery_city}, {order.delivery_state}</p>
      {order.notes && <p className="mt-2 rounded-lg bg-muted p-2 text-xs">Note: {order.notes}</p>}
    </div>
  );
}

export function OrderTotals({ order }: { order: Order }) {
  return <OrderSummary subtotal={Number(order.subtotal)} shipping={Number(order.shipping_fee)} total={Number(order.total)} />;
}

export function OrderDetailSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}
