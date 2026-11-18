import { formatNaira } from "@/lib/format";

export function OrderSummary({ subtotal, shipping, total, freeOver }: { subtotal: number; shipping: number; total: number; freeOver?: number }) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatNaira(subtotal)}</dd></div>
      <div className="flex justify-between"><dt className="text-muted-foreground">Delivery</dt><dd>{shipping === 0 ? "Free" : formatNaira(shipping)}</dd></div>
      {shipping > 0 && !!freeOver && <p className="text-xs text-muted-foreground">Free delivery on orders over {formatNaira(freeOver)}</p>}
      <div className="flex justify-between border-t pt-3 text-base font-semibold"><dt>Total</dt><dd>{formatNaira(total)}</dd></div>
    </dl>
  );
}
