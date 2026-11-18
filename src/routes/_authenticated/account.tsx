import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Bell, LayoutDashboard, MapPin, Package, User } from "lucide-react";
import { DashboardShell, type NavGroup } from "@/components/dashboard/DashboardShell";

const groups: NavGroup[] = [
  {
    items: [
      { to: "/account", label: "Dashboard", icon: LayoutDashboard, exact: true },
      { to: "/account/orders", label: "My orders", icon: Package },
      { to: "/account/profile", label: "Profile", icon: User },
      { to: "/account/addresses", label: "Addresses", icon: MapPin },
      { to: "/account/notifications", label: "Notifications", icon: Bell },
    ],
  },
];

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "My account — ABstores" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <DashboardShell title="My account" groups={groups}>
      <Outlet />
    </DashboardShell>
  ),
});
