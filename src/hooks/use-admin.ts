import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Order } from "@/lib/types";

export type AdminStats = {
  total_products: number;
  pending_orders: number;
  processing_orders: number;
  shipped_orders: number;
  delivered_orders: number;
  low_stock_products: number;
  revenue: number;
  orders_today: number;
};
export type PlatformStats = {
  total_revenue: number;
  collected_revenue: number;
  total_orders: number;
  total_customers: number;
  total_admins: number;
  total_products: number;
  avg_order_value: number;
};

export function useAdminStats() {
  return useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_admin_stats");
      if (error) throw error;
      return data as unknown as AdminStats;
    },
  });
}

export function usePlatformStats(enabled: boolean) {
  return useQuery({
    queryKey: ["platform-stats"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_platform_stats");
      if (error) throw error;
      return data as unknown as PlatformStats;
    },
  });
}

export function useSalesByDay(days: number, enabled = true) {
  return useQuery({
    queryKey: ["sales-by-day", days],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_sales_by_day", { _days: days });
      if (error) throw error;
      return (data ?? []).map((r) => ({ day: r.day, revenue: Number(r.revenue), orders: Number(r.orders) }));
    },
  });
}

export function useRecentOrders(limit = 8) {
  return useQuery({
    queryKey: ["admin-orders", "recent", limit],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(limit);
      if (error) throw error;
      return data as Order[];
    },
  });
}
