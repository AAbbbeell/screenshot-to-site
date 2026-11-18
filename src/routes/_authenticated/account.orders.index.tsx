import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/site/EmptyState";
import { OrdersTable } from "@/components/site/OrdersTable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import type { Order } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/account/orders/")({
  component: MyOrders,
});

function MyOrders() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["my-orders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data as Order[];
    },
  });
  return (
    <div>
      <PageTitle title="My orders" description="Track and review everything you've ordered." />
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : !data?.length ? (
        <EmptyState icon={Package} title="No orders yet" description="Your orders will appear here." action={<Button asChild variant="ink"><Link to="/shop">Start shopping</Link></Button>} />
      ) : (
        <OrdersTable orders={data} />
      )}
    </div>
  );
}
