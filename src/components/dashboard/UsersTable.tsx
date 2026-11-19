import { StatusBadge } from "@/components/site/StatusBadge";
import { formatDate } from "@/lib/format";
import type { UserRow } from "@/hooks/use-users";
import { UserActions } from "./UserActions";

export function UsersTable({ users, showOrders = false }: { users: UserRow[]; showOrders?: boolean }) {
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-semibold">Name</th>
            <th className="px-4 py-3 font-semibold">Role</th>
            {showOrders && <th className="px-4 py-3 font-semibold">Orders</th>}
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Joined</th>
            <th className="px-4 py-3 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b last:border-0">
              <td className="px-4 py-3">
                <p className="font-medium">{u.full_name || "—"}</p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </td>
              <td className="px-4 py-3"><StatusBadge status={u.role} /></td>
              {showOrders && <td className="px-4 py-3">{Number(u.order_count)}</td>}
              <td className="px-4 py-3">
                <span className={u.is_active ? "text-success" : "text-destructive"}>{u.is_active ? "Active" : "Deactivated"}</span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDate(u.created_at)}</td>
              <td className="px-4 py-3 text-right"><UserActions user={u} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
