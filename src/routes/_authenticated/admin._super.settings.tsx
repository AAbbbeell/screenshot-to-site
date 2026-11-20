import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { supabase } from "@/integrations/supabase/client";
import { settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/_super/settings")({
  component: Settings,
});

const schema = z.object({
  store_name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(160),
  support_email: z.string().trim().email("Enter a valid email"),
  support_phone: z.string().trim().min(7).max(20),
  address: z.string().trim().max(200),
  cod_enabled: z.boolean(),
  shipping_fee: z.coerce.number().min(0).max(1_000_000),
  free_shipping_threshold: z.coerce.number().min(0).max(100_000_000),
  low_stock_threshold: z.coerce.number().int().min(0).max(10_000),
});
type Form = { [K in keyof z.infer<typeof schema>]: K extends "cod_enabled" ? boolean : string };

function Settings() {
  const qc = useQueryClient();
  const { data } = useQuery(settingsQuery());
  const [f, setF] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data)
      setF({
        store_name: data.store_name,
        tagline: data.tagline,
        support_email: data.support_email,
        support_phone: data.support_phone,
        address: data.address,
        cod_enabled: data.cod_enabled,
        shipping_fee: String(data.shipping_fee),
        free_shipping_threshold: String(data.free_shipping_threshold),
        low_stock_threshold: String(data.low_stock_threshold),
      });
  }, [data]);

  if (!f) return <Skeleton className="h-96 w-full rounded-2xl" />;

  const text = (k: Exclude<keyof Form, "cod_enabled">, label: string, numeric = false) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={f[k]} inputMode={numeric ? "decimal" : undefined} maxLength={200} onChange={(e) => setF({ ...f, [k]: numeric ? e.target.value.replace(/[^\d.]/g, "") : e.target.value })} />
      {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
    </div>
  );

  return (
    <div>
      <PageTitle title="Platform settings" description="Store details, delivery fees and payment options." />
      <form
        className="grid max-w-3xl gap-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = schema.safeParse(f);
          if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
          setErrors({});
          setBusy(true);
          const { error } = await supabase.from("site_settings").update(r.data).eq("id", 1);
          setBusy(false);
          if (error) { toast.error(error.message); return; }
          toast.success("Settings saved");
          qc.invalidateQueries({ queryKey: ["settings"] });
        }}
      >
        <section className="surface grid gap-4 p-6 sm:grid-cols-2">
          <h2 className="text-lg sm:col-span-2">Store details</h2>
          {text("store_name", "Store name")}
          {text("tagline", "Tagline")}
          {text("support_email", "Support email")}
          {text("support_phone", "Support phone")}
          <div className="sm:col-span-2">{text("address", "Address")}</div>
        </section>
        <section className="surface grid gap-4 p-6 sm:grid-cols-2">
          <h2 className="text-lg sm:col-span-2">Delivery & stock</h2>
          {text("shipping_fee", "Delivery fee (₦)", true)}
          {text("free_shipping_threshold", "Free delivery from (₦, 0 = never)", true)}
          {text("low_stock_threshold", "Low stock alert at (units)", true)}
        </section>
        <section className="surface p-6">
          <h2 className="mb-4 text-lg">Payments</h2>
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="block font-medium">Cash on delivery</span>
              <span className="text-sm text-muted-foreground">Let customers pay when their order arrives.</span>
            </span>
            <Switch checked={f.cod_enabled} onCheckedChange={(v) => setF({ ...f, cod_enabled: v })} />
          </label>
          <p className="mt-4 rounded-xl bg-muted p-3 text-xs text-muted-foreground">Online payments (Paystack or Flutterwave) can be connected later.</p>
        </section>
        <div><Button type="submit" variant="ink" size="lg" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Save settings</Button></div>
      </form>
    </div>
  );
}
