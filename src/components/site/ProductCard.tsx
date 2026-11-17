import { Link } from "@tanstack/react-router";
import { Heart, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "@/hooks/use-cart";
import { useWishlist } from "@/hooks/use-wishlist";
import { formatNaira } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/types";

type CardProduct = Pick<Product, "id" | "name" | "slug" | "price" | "compare_at_price" | "stock" | "images"> & {
  category?: { name: string } | null;
};

export function ProductCard({ product }: { product: CardProduct }) {
  const { addToCart, adding } = useCart();
  const { has, toggleWishlist } = useWishlist();
  const saved = has(product.id);
  const soldOut = product.stock <= 0;
  const onSale = product.compare_at_price && Number(product.compare_at_price) > Number(product.price);

  return (
    <article className="group flex flex-col">
      <div className="relative overflow-hidden rounded-2xl bg-muted">
        <Link to="/products/$slug" params={{ slug: product.slug }} className="block aspect-square">
          {product.images[0] ? (
            <img
              src={product.images[0]}
              alt={product.name}
              loading="lazy"
              width={600}
              height={600}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="grid h-full place-items-center text-sm text-muted-foreground">No image</div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={saved}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-card/90 shadow-soft backdrop-blur transition hover:bg-card"
        >
          <Heart className={cn("h-4 w-4", saved ? "fill-primary text-primary" : "text-foreground")} />
        </button>
        <div className="absolute left-3 top-3 flex gap-1.5">
          {soldOut && <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-ink-foreground">Sold out</span>}
          {!soldOut && onSale && <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">Sale</span>}
        </div>
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1">
        {product.category && <p className="text-xs text-muted-foreground">{product.category.name}</p>}
        <Link to="/products/$slug" params={{ slug: product.slug }} className="font-medium leading-snug hover:text-primary">
          {product.name}
        </Link>
        <div className="flex items-baseline gap-2">
          <span className="font-semibold">{formatNaira(product.price)}</span>
          {onSale && <span className="text-sm text-muted-foreground line-through">{formatNaira(product.compare_at_price)}</span>}
        </div>
        <Button
          variant="soft"
          size="sm"
          className="mt-2 w-full"
          disabled={soldOut || adding}
          onClick={() => addToCart(product.id)}
        >
          <ShoppingBag /> {soldOut ? "Out of stock" : "Add to cart"}
        </Button>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="aspect-square w-full rounded-2xl" />
      <Skeleton className="h-3 w-1/3" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-8 w-full rounded-full" />
    </div>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">{children}</div>;
}
