import { createFileRoute } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { EmptyState } from "@/components/site/EmptyState";
import { useNotifications } from "@/hooks/use-notifications";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/account/notifications")({
  component: Notifications,
});

function Notifications() {
  const { items, unread, isLoading, markAllRead, markRead } = useNotifications(100);
  return (
    <div>
      <PageTitle title="Notifications" description="Order updates and account messages." actions={unread > 0 && <Button variant="outline" onClick={() => markAllRead.mutate()}>Mark all read</Button>} />
      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="We'll let you know when something happens." />
      ) : (
        <ul className="surface divide-y">
          {items.map((n) => (
            <li key={n.id}>
              <a href={n.link ?? "#"} onClick={() => !n.is_read && markRead.mutate(n.id)} className={cn("flex gap-3 p-4 hover:bg-muted/50", !n.is_read && "bg-accent/40")}>
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.is_read ? "bg-border" : "bg-primary")} />
                <div>
                  <p className="font-medium">{n.title}</p>
                  <p className="text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(n.created_at, true)}</p>
                </div>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
