import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, ShoppingCart } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/site/EmptyState";
import { OrdersTable } from "@/components/site/OrdersTable";
import { supabase } from "@/integrations/supabase/client";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/commerce";
import { titleCase } from "@/lib/format";
import type { Order } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/orders/")({
  component: AdminOrders,
});

function AdminOrders() {
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [q, setQ] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin-orders", status, q],
    queryFn: async () => {
      let query = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(200);
      if (status !== "all") query = query.eq("status", status);
      const term = q.replace(/[%_,()]/g, " ").trim();
      if (term) query = query.or(`reference.ilike.%${term}%,delivery_name.ilike.%${term}%,customer_email.ilike.%${term}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data as Order[];
    },
  });
  return (
    <div>
      <PageTitle title="Orders" description="Review incoming orders and update their status." />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Tabs value={status} onValueChange={(v) => setStatus(v as OrderStatus | "all")}>
          <TabsList className="flex-wrap">
            <TabsTrigger value="all">All</TabsTrigger>
            {ORDER_STATUSES.map((s) => <TabsTrigger key={s} value={s}>{titleCase(s)}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Reference, name or email" className="pl-9" maxLength={80} />
        </div>
      </div>
      {isLoading ? <Skeleton className="h-64 w-full rounded-2xl" /> : !data?.length ? <EmptyState icon={ShoppingCart} title="No orders match" description="Try a different filter." /> : <OrdersTable orders={data} admin />}
    </div>
  );
}
