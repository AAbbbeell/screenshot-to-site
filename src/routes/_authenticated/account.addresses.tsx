import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { ConfirmDialog } from "@/components/site/ConfirmDialog";
import { EmptyState } from "@/components/site/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { addressSchema, type AddressForm } from "@/lib/schemas";
import { errorMessage } from "@/lib/format";
import type { Address } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/account/addresses")({
  component: Addresses,
});

const EMPTY: AddressForm & { label: string } = { label: "Home", full_name: "", phone: "", line1: "", line2: "", city: "", state: "" };

function Addresses() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Address | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const key = ["addresses", user?.id];

  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("addresses").select("*").order("is_default", { ascending: false }).order("created_at");
      if (error) throw error;
      return data as Address[];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const r = addressSchema.safeParse(form);
      if (!r.success) {
        setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message])));
        throw new Error("Please check the highlighted fields");
      }
      setErrors({});
      const payload = { ...r.data, line2: r.data.line2 || null, label: form.label.trim().slice(0, 40) || "Home" };
      if (editing) {
        const { error } = await supabase.from("addresses").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("addresses").insert({ ...payload, user_id: user!.id, is_default: !data?.length });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success("Address saved");
      setOpen(false);
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const act = async (fn: () => PromiseLike<{ error: unknown }>, msg: string) => {
    const { error } = await fn();
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success(msg);
    qc.invalidateQueries({ queryKey: key });
  };

  const openForm = (a?: Address) => {
    setEditing(a ?? null);
    setForm(a ? { label: a.label, full_name: a.full_name, phone: a.phone, line1: a.line1, line2: a.line2 ?? "", city: a.city, state: a.state } : EMPTY);
    setErrors({});
    setOpen(true);
  };

  const f = (name: keyof typeof EMPTY, label: string, cls = "") => (
    <div className={`space-y-1.5 ${cls}`}>
      <Label htmlFor={`a-${name}`}>{label}</Label>
      <Input id={`a-${name}`} value={form[name] ?? ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })} maxLength={200} />
      {errors[name] && <p className="text-xs text-destructive">{errors[name]}</p>}
    </div>
  );

  return (
    <div>
      <PageTitle title="Addresses" description="Saved delivery addresses for faster checkout." actions={<Button variant="ink" onClick={() => openForm()}><Plus /> Add address</Button>} />
      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : !data?.length ? (
        <EmptyState icon={MapPin} title="No saved addresses" description="Add one now or save it during checkout." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((a) => (
            <div key={a.id} className="surface p-5">
              <div className="flex items-center justify-between">
                <p className="font-semibold">{a.label}</p>
                {a.is_default && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">Default</span>}
              </div>
              <div className="mt-2 text-sm text-muted-foreground">
                <p className="text-foreground">{a.full_name} · {a.phone}</p>
                <p>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p>
                <p>{a.city}, {a.state}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => openForm(a)}><Pencil /> Edit</Button>
                {!a.is_default && <Button size="sm" variant="ghost" onClick={() => act(() => supabase.from("addresses").update({ is_default: true }).eq("id", a.id), "Default address updated")}><Star /> Make default</Button>}
                <ConfirmDialog trigger={<Button size="sm" variant="ghost"><Trash2 /> Delete</Button>} title="Delete this address?" description="You can always add it again later." confirmLabel="Delete" onConfirm={() => act(() => supabase.from("addresses").delete().eq("id", a.id), "Address deleted")} />
              </div>
            </div>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit address" : "New address"}</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {f("label", "Label (e.g. Home, Office)", "sm:col-span-2")}
            {f("full_name", "Full name")}
            {f("phone", "Phone")}
            {f("line1", "Street address", "sm:col-span-2")}
            {f("line2", "Apartment, landmark (optional)", "sm:col-span-2")}
            {f("city", "City")}
            {f("state", "State")}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="ink" disabled={save.isPending} onClick={() => save.mutate()}>Save address</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
