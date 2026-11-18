import { z } from "zod";

export const addressSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the recipient's name").max(120),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/, "Enter a valid phone number"),
  line1: z.string().trim().min(3, "Enter a street address").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(2, "Enter a city").max(80),
  state: z.string().trim().min(2, "Enter a state").max(80),
});
export type AddressForm = z.infer<typeof addressSchema>;

export const productSchema = z.object({
  name: z.string().trim().min(2, "Enter a product name").max(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes").max(120),
  description: z.string().trim().max(5000),
  price: z.coerce.number({ invalid_type_error: "Enter a price" }).min(0, "Price can't be negative").max(100_000_000),
  compare_at_price: z.union([z.literal(""), z.coerce.number().min(0).max(100_000_000)]).optional(),
  stock: z.coerce.number().int("Stock must be a whole number").min(0, "Stock can't be negative").max(1_000_000),
  category_id: z.string().uuid().nullable(),
  status: z.enum(["active", "draft", "archived"]),
  is_featured: z.boolean(),
  images: z.array(z.string().url().or(z.string().startsWith("/"))).max(8, "Up to 8 images"),
});
export type ProductForm = z.infer<typeof productSchema>;
