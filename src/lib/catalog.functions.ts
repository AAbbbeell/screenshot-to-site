import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { Category, ProductWithCategory, SiteSettings } from "./types";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

const PRODUCT_SELECT = "*, category:categories(id, name, slug)";

export const getHomeData = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const [featured, recent, categories] = await Promise.all([
    sb.from("products").select(PRODUCT_SELECT).eq("status", "active").eq("is_featured", true).order("created_at", { ascending: false }).limit(8),
    sb.from("products").select(PRODUCT_SELECT).eq("status", "active").order("created_at", { ascending: false }).limit(8),
    sb.from("categories").select("*").order("name"),
  ]);
  if (featured.error || recent.error || categories.error) {
    console.error(featured.error ?? recent.error ?? categories.error);
    throw new Error("Could not load the store");
  }
  return {
    featured: featured.data as unknown as ProductWithCategory[],
    recent: recent.data as unknown as ProductWithCategory[],
    categories: categories.data as Category[],
  };
});

export const listCategories = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const { data, error } = await sb.from("categories").select("*, products(count)").order("name");
  if (error) throw new Error("Could not load categories");
  return data.map((c) => ({
    ...c,
    product_count: (c.products as unknown as { count: number }[])[0]?.count ?? 0,
  }));
});

const shopSchema = z.object({
  q: z.string().max(100).optional(),
  category: z.string().max(80).optional(),
  min: z.number().min(0).optional(),
  max: z.number().min(0).optional(),
  inStock: z.boolean().optional(),
  sort: z.enum(["newest", "price-asc", "price-desc", "name"]).optional(),
  page: z.number().int().min(1).max(500).optional(),
});
export type ShopFilters = z.infer<typeof shopSchema>;
export const SHOP_PAGE_SIZE = 12;

export const listProducts = createServerFn({ method: "GET" })
  .inputValidator((input: ShopFilters) => shopSchema.parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient();
    let categoryId: string | undefined;
    if (data.category) {
      const { data: cat } = await sb.from("categories").select("id").eq("slug", data.category).maybeSingle();
      if (!cat) return { products: [] as ProductWithCategory[], total: 0 };
      categoryId = cat.id;
    }
    let query = sb.from("products").select(PRODUCT_SELECT, { count: "exact" }).eq("status", "active");
    if (categoryId) query = query.eq("category_id", categoryId);
    if (data.q) {
      const term = data.q.replace(/[%_,()]/g, " ").trim();
      if (term) query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
    }
    if (data.min != null) query = query.gte("price", data.min);
    if (data.max != null) query = query.lte("price", data.max);
    if (data.inStock) query = query.gt("stock", 0);
    switch (data.sort) {
      case "price-asc":
        query = query.order("price", { ascending: true });
        break;
      case "price-desc":
        query = query.order("price", { ascending: false });
        break;
      case "name":
        query = query.order("name", { ascending: true });
        break;
      default:
        query = query.order("created_at", { ascending: false });
    }
    const page = data.page ?? 1;
    const from = (page - 1) * SHOP_PAGE_SIZE;
    const { data: rows, count, error } = await query.range(from, from + SHOP_PAGE_SIZE - 1);
    if (error) {
      console.error(error);
      throw new Error("Could not load products");
    }
    return { products: rows as unknown as ProductWithCategory[], total: count ?? 0 };
  });

export const getProductBySlug = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => z.object({ slug: z.string().min(1).max(120) }).parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: product, error } = await sb
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("slug", data.slug)
      .eq("status", "active")
      .maybeSingle();
    if (error) throw new Error("Could not load product");
    if (!product) return { product: null, related: [] as ProductWithCategory[] };
    const p = product as unknown as ProductWithCategory;
    let related: ProductWithCategory[] = [];
    if (p.category_id) {
      const { data: rel } = await sb
        .from("products")
        .select(PRODUCT_SELECT)
        .eq("status", "active")
        .eq("category_id", p.category_id)
        .neq("id", p.id)
        .limit(4);
      related = (rel ?? []) as unknown as ProductWithCategory[];
    }
    return { product: p, related };
  });

export const getSettings = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const { data, error } = await sb.from("site_settings").select("*").eq("id", 1).single();
  if (error) throw new Error("Could not load store settings");
  return data as SiteSettings;
});
