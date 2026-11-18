import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { formatNaira } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/order-success/$id")({
  head: () => ({ meta: [{ title: "Order placed — ABstores" }, { name: "robots", content: "noindex" }] }),
  component: Success,
});

function Success() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["order", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("reference, total, delivery_city").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-12">
      <div className="surface w-full max-w-lg p-10 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
        <h1 className="mt-4 text-4xl">Thank you!</h1>
        {isLoading ? (
          <Skeleton className="mx-auto mt-4 h-5 w-64" />
        ) : data ? (
          <p className="mt-3 text-muted-foreground">
            Your order <strong className="text-foreground">{data.reference}</strong> for {formatNaira(data.total)} has been received. We'll notify you as it moves toward {data.delivery_city}.
          </p>
        ) : (
          <p className="mt-3 text-muted-foreground">Your order has been received.</p>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild variant="ink"><Link to="/account/orders/$id" params={{ id }}>Track order</Link></Button>
          <Button asChild variant="outline"><Link to="/shop">Keep shopping</Link></Button>
        </div>
      </div>
    </div>
  );
}
