import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Check, Heart, ShoppingBag, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard, ProductGrid } from "@/components/site/ProductCard";
import { QuantityStepper } from "@/components/site/QuantityStepper";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { productQuery, settingsQuery } from "@/lib/queries";
import { formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/products/$slug")({
  loader: async ({ context, params }) => {
    const [data] = await Promise.all([
      context.queryClient.ensureQueryData(productQuery(params.slug)),
      context.queryClient.ensureQueryData(settingsQuery()),
    ]);
    if (!data.product) throw notFound();
    return { name: data.product.name, description: data.product.description, image: data.product.images[0] ?? null };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Product unavailable — ABstores" }, { name: "robots", content: "noindex" }] };
    const desc = loaderData.description.slice(0, 155) || `Buy ${loaderData.name} at ABstores.`;
    const meta = [
      { title: `${loaderData.name} — ABstores` },
      { name: "description", content: desc },
      { property: "og:title", content: `${loaderData.name} — ABstores` },
      { property: "og:description", content: desc },
      { property: "og:type", content: "product" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    if (loaderData.image?.startsWith("https://")) {
      meta.push({ property: "og:image", content: loaderData.image }, { name: "twitter:image", content: loaderData.image });
    }
    return { meta };
  },
  notFoundComponent: () => (
    <div className="container-page py-24 text-center">
      <h1 className="text-3xl">Product not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been removed or is no longer available.</p>
      <Button asChild variant="ink" className="mt-6"><Link to="/shop">Back to shop</Link></Button>
    </div>
  ),
  component: ProductPage,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(productQuery(slug));
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const product = data.product!;
  const [qty, setQty] = useState(1);
  const [imgIdx, setImgIdx] = useState(0);
  const { addToCart, adding } = useCart();
  const { has, toggleWishlist } = useWishlist();
  const saved = has(product.id);
  const soldOut = product.stock <= 0;
  const onSale = product.compare_at_price && Number(product.compare_at_price) > Number(product.price);

  return (
    <div className="container-page py-8">
      <nav className="mb-6 text-sm text-muted-foreground" aria-label="Breadcrumb">
        <Link to="/shop" className="hover:text-foreground">Shop</Link>
        {product.category && (
          <>
            <span className="mx-2">/</span>
            <Link to="/shop" search={{ category: product.category.slug }} className="hover:text-foreground">{product.category.name}</Link>
          </>
        )}
      </nav>
      <div className="grid gap-10 md:grid-cols-2">
        <div>
          <div className="overflow-hidden rounded-3xl bg-muted">
            {product.images[imgIdx] ? (
              <img src={product.images[imgIdx]} alt={product.name} width={900} height={900} className="aspect-square w-full object-cover" />
            ) : (
              <div className="grid aspect-square place-items-center text-muted-foreground">No image</div>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {product.images.map((src, i) => (
                <button key={src} onClick={() => setImgIdx(i)} aria-label={`Show image ${i + 1}`} className={cn("h-20 w-20 overflow-hidden rounded-xl border-2", i === imgIdx ? "border-primary" : "border-transparent")}>
                  <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="md:py-4">
          {product.category && <p className="eyebrow">{product.category.name}</p>}
          <h1 className="mt-2 text-4xl leading-tight">{product.name}</h1>
          <div className="mt-4 flex items-baseline gap-3">
            <span className="text-2xl font-semibold">{formatNaira(product.price)}</span>
            {onSale && <span className="text-lg text-muted-foreground line-through">{formatNaira(product.compare_at_price)}</span>}
          </div>
          <p className={cn("mt-3 text-sm font-medium", soldOut ? "text-destructive" : product.stock <= settings.low_stock_threshold ? "text-warning" : "text-success")}>
            {soldOut ? "Out of stock" : product.stock <= settings.low_stock_threshold ? `Only ${product.stock} left` : "In stock"}
          </p>
          <p className="mt-6 whitespace-pre-line leading-relaxed text-muted-foreground">{product.description}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {!soldOut && <QuantityStepper value={qty} max={product.stock} onChange={setQty} />}
            <Button size="lg" variant="ink" disabled={soldOut || adding} onClick={() => addToCart(product.id, qty)}>
              <ShoppingBag /> {soldOut ? "Out of stock" : "Add to cart"}
            </Button>
            <Button size="lg" variant="outline" onClick={() => toggleWishlist(product.id)} aria-pressed={saved}>
              <Heart className={cn(saved && "fill-primary text-primary")} /> {saved ? "Saved" : "Save"}
            </Button>
          </div>
          <ul className="mt-8 space-y-2 rounded-2xl bg-card p-5 text-sm">
            <li className="flex items-center gap-2"><Truck className="h-4 w-4 text-primary" /> Delivery fee {formatNaira(settings.shipping_fee)}, free over {formatNaira(settings.free_shipping_threshold)}</li>
            {settings.cod_enabled && <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Pay with cash on delivery</li>}
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Track your order from your account</li>
          </ul>
        </div>
      </div>
      {data.related.length > 0 && (
        <section className="mt-20">
          <h2 className="mb-6 text-3xl">You might also like</h2>
          <ProductGrid>{data.related.map((p) => <ProductCard key={p.id} product={p} />)}</ProductGrid>
        </section>
      )}
    </div>
  );
}
