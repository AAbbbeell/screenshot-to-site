import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { UsersTable } from "@/components/dashboard/UsersTable";
import { EmptyState } from "@/components/site/EmptyState";
import { useAllUsers } from "@/hooks/use-users";

export const Route = createFileRoute("/_authenticated/admin/_super/customers")({
  component: Customers,
});

function Customers() {
  const { data, isLoading } = useAllUsers();
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const rows = (data ?? []).filter((u) => u.role === "customer" && (!term || u.email.toLowerCase().includes(term) || u.full_name.toLowerCase().includes(term)));
  return (
    <div>
      <PageTitle title="Customers" description="Everyone who has registered on the store." />
      <div className="relative mb-5 w-full sm:w-72">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" className="pl-9" maxLength={80} />
      </div>
      {isLoading ? <Skeleton className="h-56 w-full rounded-2xl" /> : rows.length === 0 ? <EmptyState icon={Users} title={term ? "No customers match" : "No customers yet"} /> : <UsersTable users={rows} showOrders />}
    </div>
  );
}
