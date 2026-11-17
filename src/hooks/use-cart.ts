import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import type { Product } from "@/lib/types";

export type CartLine = {
  id: string;
  quantity: number;
  product: Pick<Product, "id" | "name" | "slug" | "price" | "stock" | "images" | "status">;
};

export function useCart() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const key = ["cart", user?.id];

  const query = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data: cart, error: cErr } = await supabase.from("carts").select("id").eq("user_id", user!.id).maybeSingle();
      if (cErr) throw cErr;
      if (!cart) return { cartId: null as string | null, lines: [] as CartLine[] };
      const { data, error } = await supabase
        .from("cart_items")
        .select("id, quantity, product:products(id, name, slug, price, stock, images, status)")
        .eq("cart_id", cart.id)
        .order("created_at");
      if (error) throw error;
      const lines = (data as unknown as CartLine[]).filter((l) => l.product);
      return { cartId: cart.id as string | null, lines };
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: key });

  const add = useMutation({
    mutationFn: async ({ productId, quantity = 1 }: { productId: string; quantity?: number }) => {
      const cartId = query.data?.cartId;
      if (!cartId) throw new Error("Your cart is not ready yet. Please try again.");
      const existing = query.data?.lines.find((l) => l.product.id === productId);
      if (existing) {
        const { error } = await supabase.from("cart_items").update({ quantity: existing.quantity + quantity }).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("cart_items").insert({ cart_id: cartId, product_id: productId, quantity });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Added to cart");
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e, "Could not add to cart")),
  });

  const update = useMutation({
    mutationFn: async ({ lineId, quantity }: { lineId: string; quantity: number }) => {
      const { error } = await supabase.from("cart_items").update({ quantity }).eq("id", lineId);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e) => toast.error(errorMessage(e, "Could not update quantity")),
  });

  const remove = useMutation({
    mutationFn: async (lineId: string) => {
      const { error } = await supabase.from("cart_items").delete().eq("id", lineId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Removed from cart");
      invalidate();
    },
    onError: (e) => toast.error(errorMessage(e, "Could not remove item")),
  });

  const lines = query.data?.lines ?? [];
  const count = lines.reduce((s, l) => s + l.quantity, 0);

  const addToCart = (productId: string, quantity = 1) => {
    if (!user) {
      toast("Sign in to add items to your cart");
      navigate({ to: "/auth", search: { redirect: window.location.pathname } });
      return;
    }
    add.mutate({ productId, quantity });
  };

  return { ...query, lines, count, addToCart, adding: add.isPending, update, remove };
}
