import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { ProductEditor } from "@/components/dashboard/ProductEditor";

export const Route = createFileRoute("/_authenticated/admin/products/new")({
  component: () => (
    <div>
      <Link to="/admin/products" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Products</Link>
      <PageTitle title="Add product" />
      <ProductEditor />
    </div>
  ),
});
