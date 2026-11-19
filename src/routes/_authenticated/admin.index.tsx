import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Banknote, CheckCircle2, Clock, Loader, Package, ShieldCheck, ShoppingCart, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle, StatCard } from "@/components/dashboard/DashboardShell";
import { SalesChart } from "@/components/dashboard/SalesChart";
import { EmptyState } from "@/components/site/EmptyState";
import { OrdersTable } from "@/components/site/OrdersTable";
import { useAdminStats, usePlatformStats, useRecentOrders, useSalesByDay } from "@/hooks/use-admin";
import { formatNaira } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminHome,
});

function RecentOrders() {
  const { data, isLoading } = useRecentOrders(8);
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-end justify-between">
        <h2 className="text-2xl">Recent orders</h2>
        <Link to="/admin/orders" className="text-sm font-medium text-primary hover:underline">All orders</Link>
      </div>
      {isLoading ? <Skeleton className="h-56 w-full rounded-2xl" /> : !data?.length ? <EmptyState icon={ShoppingCart} title="No orders yet" description="New orders will show up here." /> : <OrdersTable orders={data} admin />}
    </section>
  );
}

function SuperDashboard() {
  const { data: s } = usePlatformStats(true);
  const { data: sales, isLoading } = useSalesByDay(14);
  const v = (n: number | undefined, money = false) => (n == null ? "–" : money ? formatNaira(n) : n.toLocaleString());
  return (
    <div>
      <PageTitle title="Platform overview" description="How the whole store is performing." actions={<Button asChild variant="outline"><Link to="/admin/analytics">Full analytics</Link></Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total revenue" value={v(s?.total_revenue, true)} icon={Banknote} hint={s ? `${formatNaira(s.collected_revenue)} collected` : undefined} />
        <StatCard label="Total orders" value={v(s?.total_orders)} icon={ShoppingCart} />
        <StatCard label="Customers" value={v(s?.total_customers)} icon={Users} />
        <StatCard label="Administrators" value={v(s?.total_admins)} icon={ShieldCheck} />
        <StatCard label="Products" value={v(s?.total_products)} icon={Package} />
      </div>
      <section className="surface mt-6 p-6">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-xl">Sales overview</h2>
          <span className="text-xs text-muted-foreground">Last 14 days</span>
        </div>
        {isLoading || !sales ? <Skeleton className="h-72 w-full" /> : <SalesChart data={sales} />}
      </section>
      <RecentOrders />
    </div>
  );
}

function StaffDashboard() {
  const { data: s } = useAdminStats();
  const v = (n: number | undefined) => (n == null ? "–" : n.toLocaleString());
  return (
    <div>
      <PageTitle title="Store dashboard" description="Today's operations at a glance." actions={<Button asChild variant="ink"><Link to="/admin/products/new">Add product</Link></Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total products" value={v(s?.total_products)} icon={Package} />
        <StatCard label="Pending orders" value={v(s?.pending_orders)} icon={Clock} hint={s ? `${s.orders_today} new today` : undefined} />
        <StatCard label="Processing orders" value={v(s?.processing_orders)} icon={Loader} hint={s ? `${s.shipped_orders} shipped` : undefined} />
        <StatCard label="Delivered orders" value={v(s?.delivered_orders)} icon={CheckCircle2} />
        <StatCard label="Low stock products" value={v(s?.low_stock_products)} icon={AlertTriangle} hint="See inventory" />
        <StatCard label="Sales (excl. cancelled)" value={s ? formatNaira(s.revenue) : "–"} icon={Banknote} />
      </div>
      <RecentOrders />
    </div>
  );
}

function AdminHome() {
  const { role } = Route.useRouteContext();
  return role === "super_admin" ? <SuperDashboard /> : <StaffDashboard />;
}
