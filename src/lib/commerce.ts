// Pure store rules shared by the UI. The database enforces the same rules on the server.

export const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export function allowedNextStatuses(from: OrderStatus): OrderStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export interface ShippingRules {
  shipping_fee: number;
  free_shipping_threshold: number;
}

export function computeTotals(
  items: { price: number; quantity: number }[],
  rules: ShippingRules,
): { subtotal: number; shipping: number; total: number } {
  const subtotal = items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);
  if (subtotal === 0) return { subtotal: 0, shipping: 0, total: 0 };
  const free = rules.free_shipping_threshold > 0 && subtotal >= rules.free_shipping_threshold;
  const shipping = free ? 0 : Number(rules.shipping_fee);
  return { subtotal, shipping, total: subtotal + shipping };
}

/** Keeps a requested quantity between 1 and the available stock. */
export function clampQuantity(requested: number, stock: number): number {
  if (stock <= 0) return 0;
  return Math.max(1, Math.min(Math.floor(requested), stock));
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function isLowStock(stock: number, threshold: number): boolean {
  return stock > 0 && stock <= threshold;
}
