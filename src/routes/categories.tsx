import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { categoriesQuery } from "@/lib/queries";
import { EmptyState } from "@/components/site/EmptyState";

export const Route = createFileRoute("/categories")({
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery()),
  head: () => ({
    meta: [
      { title: "Categories — ABstores" },
      { name: "description", content: "Explore ABstores by category: electronics, fashion, home & living and beauty." },
      { property: "og:title", content: "Categories — ABstores" },
      { property: "og:description", content: "Explore ABstores by category." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Categories,
});

function Categories() {
  const { data } = useSuspenseQuery(categoriesQuery());
  return (
    <div className="container-page py-10">
      <p className="eyebrow">Browse</p>
      <h1 className="mt-1 text-4xl">Categories</h1>
      <div className="mt-8">
        {data.length === 0 ? (
          <EmptyState icon={LayoutGrid} title="No categories yet" description="Check back soon." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((c) => (
              <Link key={c.id} to="/shop" search={{ category: c.slug }} className="group surface flex flex-col p-7 transition hover:-translate-y-0.5 hover:shadow-lift">
                <span className="text-sm text-muted-foreground">{c.product_count} products</span>
                <h2 className="mt-2 text-2xl">{c.name}</h2>
                <p className="mt-2 flex-1 text-sm text-muted-foreground">{c.description}</p>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary">Shop {c.name} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
