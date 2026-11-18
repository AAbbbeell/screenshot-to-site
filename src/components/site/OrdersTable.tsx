import { Link } from "@tanstack/react-router";
import { StatusBadge } from "./StatusBadge";
import { formatDate, formatNaira } from "@/lib/format";
import type { Order } from "@/lib/types";

export function OrdersTable({ orders, admin = false }: { orders: Pick<Order, "id" | "reference" | "status" | "payment_status" | "total" | "created_at" | "delivery_name">[]; admin?: boolean }) {
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-semibold">Order</th>
            <th className="px-4 py-3 font-semibold">Date</th>
            {admin && <th className="px-4 py-3 font-semibold">Customer</th>}
            <th className="px-4 py-3 font-semibold">Status</th>
            <th className="px-4 py-3 font-semibold">Payment</th>
            <th className="px-4 py-3 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="border-b last:border-0 hover:bg-muted/50">
              <td className="px-4 py-3 font-medium">
                {admin ? (
                  <Link to="/admin/orders/$id" params={{ id: o.id }} className="text-primary hover:underline">{o.reference}</Link>
                ) : (
                  <Link to="/account/orders/$id" params={{ id: o.id }} className="text-primary hover:underline">{o.reference}</Link>
                )}
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDate(o.created_at)}</td>
              {admin && <td className="px-4 py-3">{o.delivery_name}</td>}
              <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
              <td className="px-4 py-3"><StatusBadge status={o.payment_status} /></td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatNaira(o.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
