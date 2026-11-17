import type { Tables, Enums } from "@/integrations/supabase/types";

export type Product = Tables<"products">;
export type Category = Tables<"categories">;
export type Order = Tables<"orders">;
export type OrderItem = Tables<"order_items">;
export type Address = Tables<"addresses">;
export type Profile = Tables<"profiles">;
export type SiteSettings = Tables<"site_settings">;
export type Notification = Tables<"notifications">;
export type AppRole = Enums<"app_role">;

export type ProductWithCategory = Product & { category: Pick<Category, "id" | "name" | "slug"> | null };
