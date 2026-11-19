import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Activity } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/site/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/_super/activity")({
  component: ActivityLog,
});

const TYPES = [
  { value: "all", label: "All activity" },
  { value: "products", label: "Products" },
  { value: "categories", label: "Categories" },
  { value: "orders", label: "Orders" },
  { value: "profiles", label: "Accounts & roles" },
  { value: "site_settings", label: "Settings" },
];

function describe(action: string, details: Record<string, unknown>): string {
  const d = (k: string) => (details[k] == null ? "" : String(details[k]));
  switch (action) {
    case "order.status_changed": return `Order ${d("reference")} changed from ${d("from")} to ${d("to")}`;
    case "user.role_changed": return `${d("email")} role changed from ${d("from") || "none"} to ${d("to")}`;
    case "admin.created": return `Created ${d("role").replace("_", " ")} account ${d("email")}`;
    case "user.deactivated": return "Deactivated an account";
    case "user.reactivated": return "Reactivated an account";
    case "user.deleted": return `Deleted account ${d("email")}`;
    case "user.updated": return `Updated account details for ${d("full_name")}`;
    case "settings.updated": return "Updated platform settings";
    default: {
      const [entity, verb] = action.split(".");
      return `${verb ? verb[0]!.toUpperCase() + verb.slice(1) : action} ${entity === "products" ? "product" : entity === "categories" ? "category" : entity} ${d("name")}`.trim();
    }
  }
}

function ActivityLog() {
  const [type, setType] = useState("all");
  const { data, isLoading } = useQuery({
    queryKey: ["activity", type],
    queryFn: async () => {
      let q = supabase.from("activity_logs").select("*").order("created_at", { ascending: false }).limit(200);
      if (type !== "all") q = q.eq("entity_type", type);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  return (
    <div>
      <PageTitle
        title="Activity log"
        description="A record of important changes made by staff."
        actions={
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="w-48" aria-label="Filter activity"><SelectValue /></SelectTrigger>
            <SelectContent>{TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
          </Select>
        }
      />
      {isLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : !data?.length ? (
        <EmptyState icon={Activity} title="No activity yet" />
      ) : (
        <ul className="surface divide-y">
          {data.map((l) => (
            <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-2 p-4">
              <div>
                <p className="text-sm font-medium">{describe(l.action, (l.details ?? {}) as Record<string, unknown>)}</p>
                <p className="text-xs text-muted-foreground">{l.actor_email ?? "System"}</p>
              </div>
              <span className="text-xs text-muted-foreground">{formatDate(l.created_at, true)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
