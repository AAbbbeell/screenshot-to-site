import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Loader2, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { slugify } from "@/lib/commerce";
import { errorMessage } from "@/lib/format";
import { productSchema } from "@/lib/schemas";
import { uploadProductImage } from "@/lib/storage";
import type { Category, Product } from "@/lib/types";

type FormState = {
  name: string;
  slug: string;
  description: string;
  price: string;
  compare_at_price: string;
  stock: string;
  category_id: string;
  status: "active" | "draft" | "archived";
  is_featured: boolean;
  images: string[];
};

function fromProduct(p?: Product): FormState {
  return {
    name: p?.name ?? "",
    slug: p?.slug ?? "",
    description: p?.description ?? "",
    price: p ? String(p.price) : "",
    compare_at_price: p?.compare_at_price != null ? String(p.compare_at_price) : "",
    stock: p ? String(p.stock) : "0",
    category_id: p?.category_id ?? "",
    status: p?.status ?? "active",
    is_featured: p?.is_featured ?? false,
    images: p?.images ?? [],
  };
}

export function useAllCategories() {
  return useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("name");
      if (error) throw error;
      return data as Category[];
    },
  });
}

export function ProductEditor({ product }: { product?: Product }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: categories } = useAllCategories();
  const [f, setF] = useState<FormState>(() => fromProduct(product));
  const [slugTouched, setSlugTouched] = useState(!!product);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    if (f.images.length + files.length > 8) { toast.error("Up to 8 images per product"); return; }
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) urls.push(await uploadProductImage(file));
      setF((prev) => ({ ...prev, images: [...prev.images, ...urls] }));
      toast.success(urls.length > 1 ? "Images uploaded" : "Image uploaded");
    } catch (e) {
      toast.error(errorMessage(e, "Upload failed"));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = productSchema.safeParse({ ...f, category_id: f.category_id || null });
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      toast.error("Please fix the highlighted fields");
      return;
    }
    setErrors({});
    const cmp = r.data.compare_at_price === "" || r.data.compare_at_price == null ? null : r.data.compare_at_price;
    const payload = {
      name: r.data.name,
      slug: r.data.slug,
      description: r.data.description,
      price: r.data.price,
      compare_at_price: cmp,
      stock: r.data.stock,
      category_id: r.data.category_id,
      status: r.data.status,
      is_featured: r.data.is_featured,
      images: r.data.images,
    };
    setBusy(true);
    const res = product
      ? await supabase.from("products").update(payload).eq("id", product.id)
      : await supabase.from("products").insert(payload);
    setBusy(false);
    if (res.error) {
      toast.error(res.error.code === "23505" ? "That web address (slug) is already used by another product" : res.error.message);
      return;
    }
    toast.success(product ? "Product updated" : "Product created");
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["home"] });
    navigate({ to: "/admin/products" });
  };

  const err = (k: string) => errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>;

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <section className="surface space-y-4 p-6">
          <div className="space-y-1.5">
            <Label htmlFor="name">Product name</Label>
            <Input
              id="name"
              value={f.name}
              maxLength={160}
              onChange={(e) => {
                const name = e.target.value;
                setF((prev) => ({ ...prev, name, slug: slugTouched ? prev.slug : slugify(name) }));
              }}
            />
            {err("name")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slug">Web address</Label>
            <div className="flex items-center rounded-md border bg-muted/50 pl-3 text-sm text-muted-foreground">
              /products/
              <Input id="slug" className="border-0 bg-transparent shadow-none focus-visible:ring-0" value={f.slug} maxLength={120} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase()); }} />
            </div>
            {err("slug")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" rows={6} value={f.description} maxLength={5000} onChange={(e) => set("description", e.target.value)} />
            {err("description")}
          </div>
        </section>
        <section className="surface p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg">Images</h2>
            <span className="text-xs text-muted-foreground">First image is the cover · up to 8</span>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {f.images.map((src, i) => (
              <div key={src} className="group relative aspect-square overflow-hidden rounded-xl bg-muted">
                <img src={src} alt="" className="h-full w-full object-cover" />
                <div className="absolute inset-x-1 top-1 flex justify-between">
                  {i === 0 ? (
                    <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-ink-foreground">Cover</span>
                  ) : (
                    <button type="button" aria-label="Make cover image" className="grid h-6 w-6 place-items-center rounded-full bg-card/90" onClick={() => set("images", [src, ...f.images.filter((x) => x !== src)])}>
                      <Star className="h-3 w-3" />
                    </button>
                  )}
                  <button type="button" aria-label="Remove image" className="grid h-6 w-6 place-items-center rounded-full bg-card/90" onClick={() => set("images", f.images.filter((x) => x !== src))}>
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            {f.images.length < 8 && (
              <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed text-muted-foreground hover:bg-muted">
                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <span className="flex flex-col items-center gap-1 text-xs"><ImagePlus className="h-5 w-5" /> Upload</span>}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" disabled={uploading} onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>
          {err("images")}
        </section>
      </div>
      <div className="space-y-6">
        <section className="surface space-y-4 p-6">
          <h2 className="text-lg">Pricing & stock</h2>
          <div className="space-y-1.5">
            <Label htmlFor="price">Price (₦)</Label>
            <Input id="price" inputMode="decimal" value={f.price} onChange={(e) => set("price", e.target.value.replace(/[^\d.]/g, ""))} />
            {err("price")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="compare">Compare-at price (₦, optional)</Label>
            <Input id="compare" inputMode="decimal" value={f.compare_at_price} onChange={(e) => set("compare_at_price", e.target.value.replace(/[^\d.]/g, ""))} />
            {err("compare_at_price")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="stock">Stock quantity</Label>
            <Input id="stock" inputMode="numeric" value={f.stock} onChange={(e) => set("stock", e.target.value.replace(/\D/g, ""))} />
            {err("stock")}
          </div>
        </section>
        <section className="surface space-y-4 p-6">
          <h2 className="text-lg">Organisation</h2>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <Select value={f.category_id || "none"} onValueChange={(v) => set("category_id", v === "none" ? "" : v)}>
              <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No category</SelectItem>
                {categories?.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Visibility</Label>
            <Select value={f.status} onValueChange={(v) => set("status", v as FormState["status"])}>
              <SelectTrigger aria-label="Visibility"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active — visible in shop</SelectItem>
                <SelectItem value="draft">Draft — hidden</SelectItem>
                <SelectItem value="archived">Archived — hidden</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-center justify-between text-sm font-medium">
            Featured on home page
            <Switch checked={f.is_featured} onCheckedChange={(v) => set("is_featured", v)} />
          </label>
        </section>
        <Button type="submit" variant="ink" size="lg" className="w-full" disabled={busy || uploading}>
          {busy && <Loader2 className="animate-spin" />} {product ? "Save changes" : "Create product"}
        </Button>
      </div>
    </form>
  );
}
