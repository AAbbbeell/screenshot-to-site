import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Package, ShoppingBag, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle, StatCard } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/site/EmptyState";
import { OrdersTable } from "@/components/site/OrdersTable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import type { Order } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/account/")({
  component: AccountHome,
});

function AccountHome() {
  const { user, profile } = useAuth();
  const { data: orders, isLoading } = useQuery({
    queryKey: ["my-orders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data as Order[];
    },
  });
  const list = orders ?? [];
  const pending = list.filter((o) => ["pending", "processing", "shipped"].includes(o.status)).length;
  const done = list.filter((o) => o.status === "delivered").length;
  const firstName = (profile?.full_name || "").split(" ")[0];

  return (
    <div>
      <PageTitle
        title={firstName ? `Hi, ${firstName}` : "Your dashboard"}
        description="Here's what's happening with your orders."
        actions={
          <>
            <Button asChild variant="ink"><Link to="/shop"><ShoppingBag /> Shop</Link></Button>
            <Button asChild variant="outline"><Link to="/account/orders"><Truck /> Track orders</Link></Button>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total orders" value={isLoading ? "–" : list.length} icon={Package} />
        <StatCard label="In progress" value={isLoading ? "–" : pending} icon={Clock} hint="Pending, processing or shipped" />
        <StatCard label="Completed" value={isLoading ? "–" : done} icon={CheckCircle2} />
      </div>
      <h2 className="mb-4 mt-10 text-2xl">Recent purchases</h2>
      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : list.length === 0 ? (
        <EmptyState icon={Package} title="No orders yet" description="When you place an order it will show up here." action={<Button asChild variant="ink"><Link to="/shop">Start shopping</Link></Button>} />
      ) : (
        <OrdersTable orders={list.slice(0, 5)} />
      )}
    </div>
  );
}
