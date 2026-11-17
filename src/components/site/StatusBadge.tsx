import { cn } from "@/lib/utils";
import { titleCase } from "@/lib/format";

const STYLES: Record<string, string> = {
  pending: "bg-warning-soft text-warning",
  processing: "bg-info-soft text-info",
  shipped: "bg-accent text-accent-foreground",
  delivered: "bg-success-soft text-success",
  cancelled: "bg-danger-soft text-destructive",
  paid: "bg-success-soft text-success",
  unpaid: "bg-muted text-muted-foreground",
  failed: "bg-danger-soft text-destructive",
  refunded: "bg-muted text-muted-foreground",
  active: "bg-success-soft text-success",
  draft: "bg-muted text-muted-foreground",
  archived: "bg-danger-soft text-destructive",
  super_admin: "bg-ink text-ink-foreground",
  admin: "bg-accent text-accent-foreground",
  customer: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", STYLES[status] ?? "bg-muted text-muted-foreground", className)}>
      {titleCase(status)}
    </span>
  );
}
