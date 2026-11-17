import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import type { Product } from "@/lib/types";

export type WishlistLine = {
  id: string;
  product: Pick<Product, "id" | "name" | "slug" | "price" | "compare_at_price" | "stock" | "images" | "status">;
};

export function useWishlist() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const key = ["wishlist", user?.id];

  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data: wl, error: wErr } = await supabase.from("wishlists").select("id").eq("user_id", user!.id).maybeSingle();
      if (wErr) throw wErr;
      if (!wl) return { wishlistId: null as string | null, lines: [] as WishlistLine[] };
      const { data, error } = await supabase
        .from("wishlist_items")
        .select("id, product:products(id, name, slug, price, compare_at_price, stock, images, status)")
        .eq("wishlist_id", wl.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return { wishlistId: wl.id as string | null, lines: (data as unknown as WishlistLine[]).filter((l) => l.product) };
    },
  });

  const lines = query.data?.lines ?? [];
  const has = (productId: string) => lines.some((l) => l.product.id === productId);

  const toggle = useMutation({
    mutationFn: async (productId: string) => {
      const existing = lines.find((l) => l.product.id === productId);
      if (existing) {
        const { error } = await supabase.from("wishlist_items").delete().eq("id", existing.id);
        if (error) throw error;
        return "removed" as const;
      }
      if (!query.data?.wishlistId) throw new Error("Your wishlist is not ready yet");
      const { error } = await supabase.from("wishlist_items").insert({ wishlist_id: query.data.wishlistId, product_id: productId });
      if (error) throw error;
      return "added" as const;
    },
    onSuccess: (r) => {
      toast.success(r === "added" ? "Saved to wishlist" : "Removed from wishlist");
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(errorMessage(e, "Could not update wishlist")),
  });

  const toggleWishlist = (productId: string) => {
    if (!user) {
      toast("Sign in to save items");
      navigate({ to: "/auth", search: { redirect: window.location.pathname } });
      return;
    }
    toggle.mutate(productId);
  };

  return { ...query, lines, has, toggleWishlist, pending: toggle.isPending };
}
