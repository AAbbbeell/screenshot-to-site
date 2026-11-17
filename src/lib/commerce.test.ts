import { describe, expect, it } from "vitest";
import { canTransition, clampQuantity, computeTotals, slugify } from "./commerce";
import { formatNaira } from "./format";

const rules = { shipping_fee: 2500, free_shipping_threshold: 50000 };

describe("store rules", () => {
  it("charges the ₦2,500 delivery fee below ₦50,000", () => {
    expect(computeTotals([{ price: 20000, quantity: 2 }], rules)).toEqual({
      subtotal: 40000,
      shipping: 2500,
      total: 42500,
    });
  });

  it("delivers free at ₦50,000 and above", () => {
    expect(computeTotals([{ price: 25000, quantity: 2 }], rules).shipping).toBe(0);
  });

  it("never lets a cart quantity exceed stock", () => {
    expect(clampQuantity(9, 3)).toBe(3);
    expect(clampQuantity(0, 3)).toBe(1);
    expect(clampQuantity(2, 0)).toBe(0);
  });

  it("only allows forward order status changes", () => {
    expect(canTransition("pending", "processing")).toBe(true);
    expect(canTransition("shipped", "delivered")).toBe(true);
    expect(canTransition("delivered", "pending")).toBe(false);
    expect(canTransition("cancelled", "processing")).toBe(false);
    expect(canTransition("pending", "delivered")).toBe(false);
  });

  it("shows prices in naira", () => {
    expect(formatNaira(45000)).toContain("45,000");
    expect(formatNaira(45000)).toMatch(/₦|NGN/);
  });

  it("builds clean product slugs", () => {
    expect(slugify("Home & Living Set!")).toBe("home-and-living-set");
  });
});
