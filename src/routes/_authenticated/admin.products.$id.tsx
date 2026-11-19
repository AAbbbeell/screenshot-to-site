import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PackageX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { ProductEditor } from "@/components/dashboard/ProductEditor";
import { EmptyState } from "@/components/site/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/products/$id")({
  component: EditProduct,
});

function EditProduct() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-product", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Product | null;
    },
  });
  return (
    <div>
      <Link to="/admin/products" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Products</Link>
      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-2xl" />
      ) : !data ? (
        <EmptyState icon={PackageX} title="Product not found" action={<Button asChild variant="ink"><Link to="/admin/products">Back to products</Link></Button>} />
      ) : (
        <>
          <PageTitle title={`Edit ${data.name}`} />
          <ProductEditor key={data.id} product={data} />
        </>
      )}
    </div>
  );
}
