import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Banknote, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard, ProductCardSkeleton, ProductGrid } from "@/components/site/ProductCard";
import { homeQuery, settingsQuery } from "@/lib/queries";
import { formatNaira } from "@/lib/format";
import hero from "@/assets/hero.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ABstores — Everyday goods, thoughtfully chosen" },
      { name: "description", content: "Shop headphones, bags, home decor and skincare at ABstores. Delivery across Nigeria with cash on delivery." },
      { property: "og:title", content: "ABstores — Everyday goods, thoughtfully chosen" },
      { property: "og:description", content: "Shop headphones, bags, home decor and skincare at ABstores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(homeQuery()), context.queryClient.ensureQueryData(settingsQuery())]),
  pendingComponent: HomeSkeleton,
  component: Home,
});

function HomeSkeleton() {
  return (
    <div className="container-page py-10">
      <div className="h-[420px] animate-pulse rounded-3xl bg-muted" />
      <div className="mt-12">
        <ProductGrid>{Array.from({ length: 4 }).map((_, i) => <ProductCardSkeleton key={i} />)}</ProductGrid>
      </div>
    </div>
  );
}

function Home() {
  const { data } = useSuspenseQuery(homeQuery());
  const { data: settings } = useSuspenseQuery(settingsQuery());

  const perks = [
    { icon: Truck, title: "Nationwide delivery", text: `Free over ${formatNaira(settings.free_shipping_threshold)}` },
    { icon: Banknote, title: "Pay on delivery", text: settings.cod_enabled ? "Cash on delivery available" : "Secure checkout" },
    { icon: ShieldCheck, title: "Quality checked", text: "Every item inspected" },
    { icon: RotateCcw, title: "Easy returns", text: "7-day return window" },
  ];

  return (
    <div>
      <section className="container-page pt-6">
        <div className="relative overflow-hidden rounded-3xl bg-hero">
          <img src={hero} alt="Headphones, a leather tote, a ceramic vase and skincare arranged on stone plinths" width={1600} height={1104} className="absolute inset-0 h-full w-full object-cover object-right" />
          <div className="relative grid min-h-[460px] items-center p-8 sm:p-12 md:min-h-[540px] md:p-16">
            <div className="max-w-md rounded-3xl bg-background/80 p-7 backdrop-blur-md md:bg-transparent md:p-0 md:backdrop-blur-none">
              <p className="eyebrow">New season edit</p>
              <h1 className="mt-3 text-4xl leading-[1.05] sm:text-5xl md:text-6xl">Everyday goods, thoughtfully chosen.</h1>
              <p className="mt-4 text-base text-muted-foreground">Tech, fashion, home and beauty pieces you'll reach for daily — delivered to your door.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button asChild size="lg" variant="ink">
                  <Link to="/shop">Shop now <ArrowRight /></Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/categories">Browse categories</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-page mt-8">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {perks.map((p) => (
            <div key={p.title} className="flex items-center gap-3 rounded-2xl bg-card p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-primary"><p.icon className="h-4 w-4" /></span>
              <div>
                <p className="text-sm font-semibold">{p.title}</p>
                <p className="text-xs text-muted-foreground">{p.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {data.categories.length > 0 && (
        <section className="container-page mt-20">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-3xl">Shop by category</h2>
            <Link to="/categories" className="text-sm font-medium text-primary hover:underline">All categories</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {data.categories.map((c) => (
              <Link key={c.id} to="/shop" search={{ category: c.slug }} className="group rounded-2xl border bg-card p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
                <p className="font-display text-xl">{c.name}</p>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">Explore <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {data.featured.length > 0 && (
        <section className="container-page mt-20">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <p className="eyebrow">Our picks</p>
              <h2 className="mt-1 text-3xl">Featured products</h2>
            </div>
            <Link to="/shop" className="text-sm font-medium text-primary hover:underline">View all</Link>
          </div>
          <ProductGrid>{data.featured.map((p) => <ProductCard key={p.id} product={p} />)}</ProductGrid>
        </section>
      )}

      <section className="container-page mt-20">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="eyebrow">Just in</p>
            <h2 className="mt-1 text-3xl">Recently added</h2>
          </div>
          <Link to="/shop" search={{ sort: "newest" }} className="text-sm font-medium text-primary hover:underline">See more</Link>
        </div>
        {data.recent.length === 0 ? (
          <p className="text-sm text-muted-foreground">New products are on the way.</p>
        ) : (
          <ProductGrid>{data.recent.map((p) => <ProductCard key={p.id} product={p} />)}</ProductGrid>
        )}
      </section>
    </div>
  );
}
