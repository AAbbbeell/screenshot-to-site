import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Banknote, ReceiptText, ShoppingCart, Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageTitle, StatCard } from "@/components/dashboard/DashboardShell";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { supabase } from "@/integrations/supabase/client";
import { usePlatformStats, useSalesByDay } from "@/hooks/use-admin";
import { formatNaira } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/_super/analytics")({
  component: Analytics,
});

function Analytics() {
  const [days, setDays] = useState(30);
  const { data: stats } = usePlatformStats(true);
  const { data: sales, isLoading } = useSalesByDay(days);
  const { data: top } = useQuery({
    queryKey: ["top-products"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_top_products", { _limit: 10 });
      if (error) throw error;
      return data ?? [];
    },
  });
  const periodRevenue = (sales ?? []).reduce((s, d) => s + d.revenue, 0);
  const periodOrders = (sales ?? []).reduce((s, d) => s + d.orders, 0);
  const maxTop = Math.max(1, ...(top ?? []).map((t) => Number(t.revenue)));

  return (
    <div>
      <PageTitle title="Sales analytics" description="Revenue and best sellers over time." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`Revenue · ${days} days`} value={formatNaira(periodRevenue)} icon={Banknote} />
        <StatCard label={`Orders · ${days} days`} value={periodOrders} icon={ShoppingCart} />
        <StatCard label="Average order" value={stats ? formatNaira(stats.avg_order_value) : "–"} icon={ReceiptText} />
        <StatCard label="Cash collected" value={stats ? formatNaira(stats.collected_revenue) : "–"} icon={Wallet} hint="Delivered cash-on-delivery orders" />
      </div>
      <section className="surface mt-6 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl">Revenue</h2>
          <Tabs value={String(days)} onValueChange={(v) => setDays(Number(v))}>
            <TabsList>
              <TabsTrigger value="7">7 days</TabsTrigger>
              <TabsTrigger value="30">30 days</TabsTrigger>
              <TabsTrigger value="90">90 days</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {isLoading || !sales ? <Skeleton className="h-72 w-full" /> : <SalesChart data={sales} />}
      </section>
      <section className="surface mt-6 p-6">
        <h2 className="mb-4 text-xl">Top products</h2>
        {!top?.length ? (
          <p className="text-sm text-muted-foreground">No sales yet.</p>
        ) : (
          <ul className="space-y-3">
            {top.map((t) => (
              <li key={t.product_name}>
                <div className="flex justify-between text-sm"><span className="font-medium">{t.product_name}</span><span>{formatNaira(t.revenue)} · {Number(t.units)} sold</span></div>
                <div className="mt-1 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${(Number(t.revenue) / maxTop) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
