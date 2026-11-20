import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Banknote, CreditCard, Loader2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/site/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/hooks/use-cart";
import { useAuth } from "@/lib/auth";
import { settingsQuery } from "@/lib/queries";
import { computeTotals } from "@/lib/commerce";
import { errorMessage, formatNaira } from "@/lib/format";
import type { Address } from "@/lib/types";
import { cn } from "@/lib/utils";
import { OrderSummary } from "@/components/site/OrderSummary";
import { addressSchema, type AddressForm } from "@/lib/schemas";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({ meta: [{ title: "Checkout — ABstores" }, { name: "robots", content: "noindex" }] }),
  component: Checkout,
});

const EMPTY: AddressForm = { full_name: "", phone: "", line1: "", line2: "", city: "", state: "" };

function Checkout() {
  const { user, profile } = useAuth();
  const { lines, isLoading } = useCart();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data: settings } = useQuery(settingsQuery());
  const [form, setForm] = useState<AddressForm>(EMPTY);
  const [notes, setNotes] = useState("");
  const [save, setSave] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const { data: addresses } = useQuery({
    queryKey: ["addresses", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("addresses").select("*").order("is_default", { ascending: false }).order("created_at");
      if (error) throw error;
      return data as Address[];
    },
  });

  useEffect(() => {
    if (!addresses) return;
    const def = addresses[0];
    if (def) {
      setForm({ full_name: def.full_name, phone: def.phone, line1: def.line1, line2: def.line2 ?? "", city: def.city, state: def.state });
      setSave(false);
    } else if (profile) {
      setForm((f) => ({ ...f, full_name: f.full_name || profile.full_name, phone: f.phone || (profile.phone ?? "") }));
    }
  }, [addresses, profile]);

  const totals = computeTotals(lines.map((l) => ({ price: Number(l.product.price), quantity: l.quantity })), {
    shipping_fee: Number(settings?.shipping_fee ?? 0),
    free_shipping_threshold: Number(settings?.free_shipping_threshold ?? 0),
  });
  const codEnabled = settings?.cod_enabled ?? false;

  const field = (name: keyof AddressForm, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} value={form[name] ?? ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
      {errors[name] && <p className="text-xs text-destructive">{errors[name]}</p>}
    </div>
  );

  const placeOrder = async () => {
    const r = addressSchema.safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message])));
      toast.error("Please check your delivery details");
      return;
    }
    if (notes.length > 500) { toast.error("Notes must be 500 characters or fewer"); return; }
    setErrors({});
    setBusy(true);
    try {
      if (save) {
        await supabase.from("addresses").insert({ ...r.data, line2: r.data.line2 || null, user_id: user!.id, is_default: !addresses?.length });
      }
      const { data: orderId, error } = await supabase.rpc("place_order", {
        _full_name: r.data.full_name,
        _phone: r.data.phone,
        _line1: r.data.line1,
        _line2: r.data.line2 || "",
        _city: r.data.city,
        _state: r.data.state,
        _notes: notes,
        _payment_method: "cod",
      });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["cart"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["addresses"] });
      navigate({ to: "/order-success/$id", params: { id: orderId as string }, replace: true });
    } catch (e) {
      toast.error(errorMessage(e, "Could not place your order"));
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <div className="container-page py-10"><Skeleton className="h-96 w-full rounded-2xl" /></div>;
  if (lines.length === 0)
    return (
      <div className="container-page py-10">
        <EmptyState icon={ShoppingBag} title="Nothing to check out" description="Your cart is empty." action={<Button asChild variant="ink"><Link to="/shop">Go to shop</Link></Button>} />
      </div>
    );

  return (
    <div className="container-page py-10">
      <h1 className="text-4xl">Checkout</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="surface p-6">
            <h2 className="mb-4 text-xl">Delivery details</h2>
            {addresses && addresses.length > 1 && (
              <div className="mb-5 flex flex-wrap gap-2">
                {addresses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setForm({ full_name: a.full_name, phone: a.phone, line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state })}
                    className={cn("rounded-full border px-3 py-1.5 text-sm hover:bg-muted", form.line1 === a.line1 && form.city === a.city && "border-primary bg-accent")}
                  >
                    {a.label} · {a.city}
                  </button>
                ))}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {field("full_name", "Full name", { autoComplete: "name", maxLength: 120 })}
              {field("phone", "Phone number", { autoComplete: "tel", inputMode: "tel", maxLength: 20 })}
              <div className="sm:col-span-2">{field("line1", "Street address", { autoComplete: "address-line1", maxLength: 200 })}</div>
              <div className="sm:col-span-2">{field("line2", "Apartment, landmark (optional)", { autoComplete: "address-line2", maxLength: 200 })}</div>
              {field("city", "City", { autoComplete: "address-level2", maxLength: 80 })}
              {field("state", "State", { autoComplete: "address-level1", maxLength: 80 })}
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm">
              <Checkbox checked={save} onCheckedChange={(v) => setSave(v === true)} /> Save this address to my account
            </label>
            <div className="mt-4 space-y-1.5">
              <Label htmlFor="notes">Delivery notes (optional)</Label>
              <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={3} placeholder="Gate code, best time to deliver…" />
            </div>
          </section>
          <section className="surface p-6">
            <h2 className="mb-4 text-xl">Payment</h2>
            <div className="space-y-3">
              <div className={cn("flex items-center gap-3 rounded-xl border p-4", codEnabled ? "border-primary bg-accent" : "opacity-60")}>
                <Banknote className="h-5 w-5 text-primary" />
                <div>
                  <p className="font-medium">Cash on delivery</p>
                  <p className="text-xs text-muted-foreground">{codEnabled ? "Pay with cash or transfer when your order arrives." : "Currently unavailable."}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-xl border p-4 opacity-60">
                <CreditCard className="h-5 w-5" />
                <div>
                  <p className="font-medium">Pay online</p>
                  <p className="text-xs text-muted-foreground">Card and bank payments coming soon.</p>
                </div>
              </div>
            </div>
          </section>
        </div>
        <aside className="surface h-fit p-6 lg:sticky lg:top-24">
          <h2 className="mb-4 text-xl">Order summary</h2>
          <ul className="mb-4 space-y-3">
            {lines.map((l) => (
              <li key={l.id} className="flex items-center gap-3 text-sm">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {l.product.images[0] && <img src={l.product.images[0]} alt="" className="h-full w-full object-cover" />}
                </div>
                <span className="flex-1">{l.product.name} <span className="text-muted-foreground">× {l.quantity}</span></span>
                <span>{formatNaira(Number(l.product.price) * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <OrderSummary {...totals} freeOver={Number(settings?.free_shipping_threshold ?? 0)} />
          <Button variant="ink" size="lg" className="mt-6 w-full" disabled={busy || !codEnabled} onClick={placeOrder}>
            {busy && <Loader2 className="animate-spin" />} Place order · {formatNaira(totals.total)}
          </Button>
          {!codEnabled && <p className="mt-2 text-center text-xs text-destructive">Checkout is temporarily unavailable.</p>}
        </aside>
      </div>
    </div>
  );
}
