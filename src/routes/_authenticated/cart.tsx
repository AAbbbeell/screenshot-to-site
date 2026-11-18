import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/site/EmptyState";
import { QuantityStepper } from "@/components/site/QuantityStepper";
import { OrderSummary } from "@/components/site/OrderSummary";
import { useCart } from "@/hooks/use-cart";
import { settingsQuery } from "@/lib/queries";
import { computeTotals } from "@/lib/commerce";
import { formatNaira } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/cart")({
  head: () => ({ meta: [{ title: "Your cart — ABstores" }, { name: "robots", content: "noindex" }] }),
  component: Cart,
});

function Cart() {
  const { lines, isLoading, update, remove } = useCart();
  const { data: settings } = useQuery(settingsQuery());
  const totals = computeTotals(lines.map((l) => ({ price: Number(l.product.price), quantity: l.quantity })), {
    shipping_fee: Number(settings?.shipping_fee ?? 0),
    free_shipping_threshold: Number(settings?.free_shipping_threshold ?? 0),
  });
  const hasProblem = lines.some((l) => l.product.status !== "active" || l.quantity > l.product.stock);

  return (
    <div className="container-page py-10">
      <h1 className="text-4xl">Your cart</h1>
      <div className="mt-8">
        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}</div>
        ) : lines.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Browse the shop and add something you love." action={<Button asChild variant="ink"><Link to="/shop">Start shopping</Link></Button>} />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <ul className="space-y-3">
              {lines.map((l) => {
                const unavailable = l.product.status !== "active" || l.product.stock <= 0;
                const over = l.quantity > l.product.stock;
                return (
                  <li key={l.id} className="surface flex gap-4 p-4">
                    <Link to="/products/$slug" params={{ slug: l.product.slug }} className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-muted">
                      {l.product.images[0] && <img src={l.product.images[0]} alt={l.product.name} loading="lazy" className="h-full w-full object-cover" />}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <Link to="/products/$slug" params={{ slug: l.product.slug }} className="font-medium hover:text-primary">{l.product.name}</Link>
                        <p className="font-semibold">{formatNaira(Number(l.product.price) * l.quantity)}</p>
                      </div>
                      <p className="text-sm text-muted-foreground">{formatNaira(l.product.price)} each</p>
                      {unavailable && <p className="mt-1 text-xs font-medium text-destructive">No longer available — please remove it.</p>}
                      {!unavailable && over && <p className="mt-1 text-xs font-medium text-destructive">Only {l.product.stock} left — please lower the quantity.</p>}
                      <div className="mt-auto flex items-center justify-between pt-3">
                        <QuantityStepper
                          value={l.quantity}
                          max={Math.max(l.product.stock, 1)}
                          disabled={unavailable || update.isPending}
                          onChange={(v) => update.mutate({ lineId: l.id, quantity: v })}
                        />
                        <Button variant="ghost" size="sm" onClick={() => remove.mutate(l.id)} aria-label={`Remove ${l.product.name}`}>
                          <Trash2 /> Remove
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <aside className="surface h-fit p-6 lg:sticky lg:top-24">
              <h2 className="mb-4 text-xl">Order summary</h2>
              <OrderSummary {...totals} freeOver={Number(settings?.free_shipping_threshold ?? 0)} />
              <Button asChild={!hasProblem} variant="ink" size="lg" className="mt-6 w-full" disabled={hasProblem}>
                {hasProblem ? <span>Fix cart to continue</span> : <Link to="/checkout">Proceed to checkout</Link>}
              </Button>
              <Button asChild variant="link" className="mt-2 w-full"><Link to="/shop">Continue shopping</Link></Button>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
