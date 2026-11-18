import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/site/EmptyState";
import { ProductCard, ProductCardSkeleton, ProductGrid } from "@/components/site/ProductCard";
import { useWishlist } from "@/hooks/use-wishlist";

export const Route = createFileRoute("/_authenticated/wishlist")({
  head: () => ({ meta: [{ title: "Your wishlist — ABstores" }, { name: "robots", content: "noindex" }] }),
  component: Wishlist,
});

function Wishlist() {
  const { lines, isLoading } = useWishlist();
  const visible = lines.filter((l) => l.product.status === "active");
  return (
    <div className="container-page py-10">
      <h1 className="text-4xl">Wishlist</h1>
      <p className="mt-1 text-sm text-muted-foreground">Products you've saved for later.</p>
      <div className="mt-8">
        {isLoading ? (
          <ProductGrid>{Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}</ProductGrid>
        ) : visible.length === 0 ? (
          <EmptyState icon={Heart} title="No saved products yet" description="Tap the heart on any product to save it here." action={<Button asChild variant="ink"><Link to="/shop">Browse products</Link></Button>} />
        ) : (
          <ProductGrid>{visible.map((l) => <ProductCard key={l.id} product={l.product} />)}</ProductGrid>
        )}
      </div>
    </div>
  );
}
