import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { StatusBadge } from "@/components/site/StatusBadge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/account/profile")({
  component: ProfilePage,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(120),
  phone: z.string().trim().regex(/^$|^[+\d][\d\s-]{6,19}$/, "Enter a valid phone number"),
});

function ProfilePage() {
  const { user, profile, role } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({ full_name: "", phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    if (profile) setForm({ full_name: profile.full_name, phone: profile.phone ?? "" });
  }, [profile]);

  return (
    <div className="space-y-6">
      <PageTitle title="Profile" description="Your personal details." />
      <form
        className="surface max-w-xl space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = schema.safeParse(form);
          if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]))); return; }
          setErrors({});
          setBusy(true);
          const { error } = await supabase.from("profiles").update({ full_name: r.data.full_name, phone: r.data.phone || null }).eq("id", user!.id);
          setBusy(false);
          if (error) { toast.error(error.message); return; }
          toast.success("Profile updated");
          qc.invalidateQueries({ queryKey: ["profile", user?.id] });
        }}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{user?.email}</p>
          {role && <StatusBadge status={role} />}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="full_name">Full name</Label>
          <Input id="full_name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} maxLength={120} />
          {errors["full_name"] && <p className="text-xs text-destructive">{errors["full_name"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" maxLength={20} />
          {errors["phone"] && <p className="text-xs text-destructive">{errors["phone"]}</p>}
        </div>
        <Button type="submit" variant="ink" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Save changes</Button>
      </form>

      <form
        className="surface max-w-xl space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          if (pw.next.length < 8) { toast.error("New password must be at least 8 characters"); return; }
          setPwBusy(true);
          const { error } = await supabase.auth.updateUser({ password: pw.next, current_password: pw.current } as { password: string });
          setPwBusy(false);
          if (error) { toast.error(error.message); return; }
          toast.success("Password changed");
          setPw({ current: "", next: "" });
        }}
      >
        <h2 className="text-xl">Change password</h2>
        <div className="space-y-1.5">
          <Label htmlFor="current">Current password</Label>
          <Input id="current" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="next">New password</Label>
          <Input id="next" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
        </div>
        <Button type="submit" variant="outline" disabled={pwBusy}>{pwBusy && <Loader2 className="animate-spin" />} Update password</Button>
      </form>
    </div>
  );
}
