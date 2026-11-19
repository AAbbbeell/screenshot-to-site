import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { Activity, BarChart3, Boxes, FolderTree, LayoutDashboard, Package, Settings, ShieldCheck, ShoppingCart, Users } from "lucide-react";
import { DashboardShell, type NavGroup } from "@/components/dashboard/DashboardShell";
import { fetchMyRole, myRoleQueryKey } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const role = await context.queryClient.ensureQueryData({
      queryKey: myRoleQueryKey(context.user.id),
      queryFn: fetchMyRole,
      staleTime: 60_000,
    });
    if (role !== "admin" && role !== "super_admin") throw redirect({ to: "/account" });
    return { role };
  },
  head: () => ({ meta: [{ title: "Store console — ABstores" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const { role } = Route.useRouteContext();
  const groups: NavGroup[] = [
    {
      title: "Store",
      items: [
        { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
        { to: "/admin/orders", label: "Orders", icon: ShoppingCart },
        { to: "/admin/products", label: "Products", icon: Package },
        { to: "/admin/inventory", label: "Inventory", icon: Boxes },
        { to: "/admin/categories", label: "Categories", icon: FolderTree },
      ],
    },
  ];
  if (role === "super_admin") {
    groups.push({
      title: "Platform",
      items: [
        { to: "/admin/analytics", label: "Sales analytics", icon: BarChart3 },
        { to: "/admin/admins", label: "Administrators", icon: ShieldCheck },
        { to: "/admin/customers", label: "Customers", icon: Users },
        { to: "/admin/activity", label: "Activity log", icon: Activity },
        { to: "/admin/settings", label: "Settings", icon: Settings },
      ],
    });
  }
  return (
    <DashboardShell title={role === "super_admin" ? "Super Admin" : "Admin"} groups={groups}>
      <Outlet />
    </DashboardShell>
  );
}
