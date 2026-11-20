import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Archive, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { EmptyState } from "@/components/site/EmptyState";
import { StatusBadge } from "@/components/site/StatusBadge";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage, formatNaira } from "@/lib/format";
import type { ProductWithCategory } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/products/")({
  component: AdminProducts,
});

function AdminProducts() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const { data, isLoading } = useQuery({
    queryKey: ["admin-products", q, status],
    queryFn: async () => {
      let query = supabase.from("products").select("*, category:categories(id, name, slug)").order("created_at", { ascending: false }).limit(500);
      if (status !== "all") query = query.eq("status", status as "active" | "draft" | "archived");
      const term = q.replace(/[%_,()]/g, " ").trim();
      if (term) query = query.ilike("name", `%${term}%`);
      const { data, error } = await query;
      if (error) throw error;
      return data as unknown as ProductWithCategory[];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["home"] });
  };
  const archive = async (id: string) => {
    const { error } = await supabase.from("products").update({ status: "archived" }).eq("id", id);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success("Product archived");
    refresh();
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success("Product deleted");
    refresh();
  };

  return (
    <div>
      <PageTitle title="Products" description="Add, edit and organise your catalog." actions={<Button asChild variant="ink"><Link to="/admin/products/new"><Plus /> Add product</Link></Button>} />
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="pl-9" maxLength={80} />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-40" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {isLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : !data?.length ? (
        <EmptyState icon={Package} title="No products" description="Add your first product to start selling." action={<Button asChild variant="ink"><Link to="/admin/products/new">Add product</Link></Button>} />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-muted">{p.images[0] && <img src={p.images[0]} alt="" className="h-full w-full object-cover" />}</div>
                      <div>
                        <p className="font-medium">{p.name}</p>
                        {p.is_featured && <p className="text-xs text-primary">Featured</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{p.category?.name ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatNaira(p.price)}</td>
                  <td className="px-4 py-3">{p.stock}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button asChild size="icon" variant="ghost" aria-label={`Edit ${p.name}`}><Link to="/admin/products/$id" params={{ id: p.id }}><Pencil /></Link></Button>
                      {p.status !== "archived" && (
                        <ConfirmDialog trigger={<Button size="icon" variant="ghost" aria-label={`Archive ${p.name}`}><Archive /></Button>} title="Archive this product?" description="It will be hidden from the shop but kept for order history. You can reactivate it later." confirmLabel="Archive" destructive={false} onConfirm={() => archive(p.id)} />
                      )}
                      <ConfirmDialog trigger={<Button size="icon" variant="ghost" aria-label={`Delete ${p.name}`}><Trash2 /></Button>} title="Delete this product permanently?" description="It will be removed from carts and wishlists. Past orders keep their details. This can't be undone." confirmLabel="Delete" onConfirm={() => remove(p.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
