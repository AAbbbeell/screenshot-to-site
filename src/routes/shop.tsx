import { createFileRoute, Link, useNavigate, type SearchSchemaInput } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery, keepPreviousData } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PackageSearch, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ProductCard, ProductCardSkeleton, ProductGrid } from "@/components/site/ProductCard";
import { EmptyState } from "@/components/site/EmptyState";
import { categoriesQuery, productsQuery } from "@/lib/queries";
import { SHOP_PAGE_SIZE, type ShopFilters } from "@/lib/catalog.functions";
import { cn } from "@/lib/utils";

type ShopSearchInput = {
  q?: string | undefined;
  category?: string | undefined;
  min?: number | undefined;
  max?: number | undefined;
  inStock?: boolean | undefined;
  sort?: ShopFilters["sort"] | undefined;
  page?: number | undefined;
};

function num(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" && v !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export const Route = createFileRoute("/shop")({
  validateSearch: (s: ShopSearchInput & SearchSchemaInput): ShopFilters => {
    const raw = s as Record<string, unknown>;
    const sort = ["newest", "price-asc", "price-desc", "name"].includes(String(raw["sort"])) ? (raw["sort"] as ShopFilters["sort"]) : undefined;
    const page = num(raw["page"]);
    return {
      q: typeof raw["q"] === "string" && raw["q"].trim() ? raw["q"].trim().slice(0, 100) : undefined,
      category: typeof raw["category"] === "string" && raw["category"] ? raw["category"].slice(0, 80) : undefined,
      min: num(raw["min"]),
      max: num(raw["max"]),
      inStock: raw["inStock"] === true || raw["inStock"] === "true" ? true : undefined,
      sort,
      page: page && page >= 1 ? Math.floor(page) : undefined,
    };
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    Promise.all([context.queryClient.ensureQueryData(categoriesQuery()), context.queryClient.ensureQueryData(productsQuery(deps))]),
  head: () => ({
    meta: [
      { title: "Shop all products — ABstores" },
      { name: "description", content: "Browse and filter every ABstores product by category, price and availability." },
      { property: "og:title", content: "Shop all products — ABstores" },
      { property: "og:description", content: "Browse every ABstores product by category, price and availability." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Shop,
});

function Filters({ search }: { search: ShopFilters }) {
  const navigate = useNavigate({ from: "/shop" });
  const { data: categories } = useSuspenseQuery(categoriesQuery());
  const [min, setMin] = useState(search.min?.toString() ?? "");
  const [max, setMax] = useState(search.max?.toString() ?? "");
  useEffect(() => {
    setMin(search.min?.toString() ?? "");
    setMax(search.max?.toString() ?? "");
  }, [search.min, search.max]);

  const set = (patch: Partial<ShopFilters>) => navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }) });

  return (
    <div className="space-y-7">
      <div>
        <p className="mb-3 text-sm font-semibold">Category</p>
        <div className="flex flex-col gap-1">
          <button onClick={() => set({ category: undefined })} className={cn("rounded-lg px-3 py-2 text-left text-sm hover:bg-card", !search.category && "bg-card font-semibold shadow-soft")}>
            All products
          </button>
          {categories.map((c) => (
            <button key={c.id} onClick={() => set({ category: c.slug })} className={cn("flex justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-card", search.category === c.slug && "bg-card font-semibold shadow-soft")}>
              <span>{c.name}</span>
              <span className="text-muted-foreground">{c.product_count}</span>
            </button>
          ))}
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set({ min: num(min), max: num(max) });
        }}
      >
        <p className="mb-3 text-sm font-semibold">Price (₦)</p>
        <div className="flex items-center gap-2">
          <Input inputMode="numeric" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} aria-label="Minimum price" />
          <span className="text-muted-foreground">–</span>
          <Input inputMode="numeric" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} aria-label="Maximum price" />
        </div>
        <Button type="submit" variant="soft" size="sm" className="mt-3 w-full">Apply price</Button>
      </form>
      <div className="flex items-center justify-between">
        <Label htmlFor="instock" className="text-sm font-semibold">In stock only</Label>
        <Switch id="instock" checked={!!search.inStock} onCheckedChange={(v) => set({ inStock: v || undefined })} />
      </div>
    </div>
  );
}

function Shop() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/shop" });
  const { data, isFetching } = useQuery({ ...productsQuery(search), placeholderData: keepPreviousData });
  const { data: categories } = useSuspenseQuery(categoriesQuery());
  const activeCat = categories.find((c) => c.slug === search.category);
  const page = search.page ?? 1;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / SHOP_PAGE_SIZE));
  const hasFilters = !!(search.q || search.category || search.min != null || search.max != null || search.inStock);

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <p className="eyebrow">Shop</p>
        <h1 className="mt-1 text-4xl">{activeCat?.name ?? (search.q ? `Results for “${search.q}”` : "All products")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{data?.total ?? 0} products</p>
      </div>
      <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <Filters search={search} />
        </aside>
        <div>
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="lg:hidden"><SlidersHorizontal /> Filters</Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-80 overflow-y-auto">
                <SheetHeader><SheetTitle className="text-left">Filters</SheetTitle></SheetHeader>
                <div className="px-4 pb-6"><Filters search={search} /></div>
              </SheetContent>
            </Sheet>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={() => navigate({ search: { sort: search.sort } })}>
                <X /> Clear filters
              </Button>
            )}
            <div className="ml-auto w-48">
              <Select value={search.sort ?? "newest"} onValueChange={(v) => navigate({ search: (prev) => ({ ...prev, sort: v as ShopFilters["sort"], page: undefined }) })}>
                <SelectTrigger aria-label="Sort products" className="rounded-full bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="price-asc">Price: low to high</SelectItem>
                  <SelectItem value="price-desc">Price: high to low</SelectItem>
                  <SelectItem value="name">Name A–Z</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {!data ? (
            <ProductGrid>{Array.from({ length: 8 }).map((_, i) => <ProductCardSkeleton key={i} />)}</ProductGrid>
          ) : data.products.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No products found"
              description="Try a different search or remove some filters."
              action={<Button asChild variant="ink"><Link to="/shop">See all products</Link></Button>}
            />
          ) : (
            <div className={cn("transition-opacity", isFetching && "opacity-60")}>
              <ProductGrid>{data.products.map((p) => <ProductCard key={p.id} product={p} />)}</ProductGrid>
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => navigate({ search: (prev) => ({ ...prev, page: page - 1 }) })}>Previous</Button>
              <span className="px-3 text-sm text-muted-foreground">Page {page} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => navigate({ search: (prev) => ({ ...prev, page: page + 1 }) })}>Next</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
