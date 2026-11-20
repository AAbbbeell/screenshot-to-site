import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export type NavItem = { to: LinkProps["to"] & string; label: string; icon: LucideIcon; exact?: boolean };
export type NavGroup = { title?: string; items: NavItem[] };

export function DashboardShell({ title, groups, children }: { title: string; groups: NavGroup[]; children: ReactNode }) {
  const all = groups.flatMap((g) => g.items);
  return (
    <div className="container-page py-8">
      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="eyebrow mb-3 hidden lg:block">{title}</p>
          {/* Mobile: horizontal scroll nav */}
          <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:hidden" aria-label={title}>
            {all.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact ?? false }}
                className="flex shrink-0 items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm"
                activeProps={{ className: "bg-ink text-ink-foreground border-transparent" }}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            ))}
          </nav>
          <nav className="hidden space-y-6 lg:block" aria-label={title}>
            {groups.map((g, i) => (
              <div key={i} className="space-y-1">
                {g.title && <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{g.title}</p>}
                {g.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    activeOptions={{ exact: item.exact ?? false }}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                    activeProps={{ className: "bg-card text-foreground shadow-soft" }}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}

export function PageTitle({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint }: { label: string; value: ReactNode; icon: LucideIcon; hint?: string | undefined }) {
  return (
    <div className="surface p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-primary">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 font-display text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
