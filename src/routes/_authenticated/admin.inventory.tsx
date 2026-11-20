import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Boxes } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/site/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { isLowStock } from "@/lib/commerce";
import { errorMessage } from "@/lib/format";
import { settingsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/admin/inventory")({
  component: Inventory,
});

function StockRow({ p, threshold }: { p: Product; threshold: number }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(String(p.stock));
  const [busy, setBusy] = useState(false);
  const dirty = value !== String(p.stock);
  const save = async () => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n > 1_000_000) { toast.error("Enter a whole number of 0 or more"); return; }
    setBusy(true);
    const { error } = await supabase.from("products").update({ stock: n }).eq("id", p.id);
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success(`Stock updated for ${p.name}`);
    qc.invalidateQueries({ queryKey: ["inventory"] });
    qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };
  const low = isLowStock(p.stock, threshold);
  return (
    <tr className="border-b last:border-0">
      <td className="px-4 py-3">
        <Link to="/admin/products/$id" params={{ id: p.id }} className="font-medium hover:text-primary">{p.name}</Link>
      </td>
      <td className="px-4 py-3">
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", p.stock === 0 ? "bg-danger-soft text-destructive" : low ? "bg-warning-soft text-warning" : "bg-success-soft text-success")}>
          {p.stock === 0 ? "Out of stock" : low ? "Low stock" : "In stock"}
        </span>
      </td>
      <td className="px-4 py-3">
        <form className="flex items-center justify-end gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Input aria-label={`Stock for ${p.name}`} className="h-8 w-24 text-right" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} />
          <Button size="sm" variant={dirty ? "ink" : "outline"} disabled={!dirty || busy} type="submit">Save</Button>
        </form>
      </td>
    </tr>
  );
}

function Inventory() {
  const [lowOnly, setLowOnly] = useState(false);
  const { data: settings } = useQuery(settingsQuery());
  const threshold = settings?.low_stock_threshold ?? 5;
  const { data, isLoading } = useQuery({
    queryKey: ["inventory"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").neq("status", "archived").order("stock").limit(1000);
      if (error) throw error;
      return data as Product[];
    },
  });
  const rows = (data ?? []).filter((p) => !lowOnly || p.stock <= threshold);
  return (
    <div>
      <PageTitle title="Inventory" description={`Products at or below ${threshold} units are flagged as low stock.`} />
      <div className="mb-4 flex items-center gap-2">
        <Switch id="low" checked={lowOnly} onCheckedChange={setLowOnly} />
        <Label htmlFor="low">Show low and out of stock only</Label>
      </div>
      {isLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : rows.length === 0 ? (
        <EmptyState icon={Boxes} title={lowOnly ? "Stock levels look healthy" : "No products yet"} />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3 font-semibold">Product</th><th className="px-4 py-3 font-semibold">Level</th><th className="px-4 py-3 text-right font-semibold">Units in stock</th></tr>
            </thead>
            <tbody>{rows.map((p) => <StockRow key={`${p.id}-${p.stock}`} p={p} threshold={threshold} />)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
