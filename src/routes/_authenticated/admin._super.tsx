import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/_super")({
  beforeLoad: ({ context }) => {
    if (context.role !== "super_admin") throw redirect({ to: "/admin" });
  },
  component: () => <Outlet />,
});
