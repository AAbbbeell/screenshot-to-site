import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageTitle } from "@/components/dashboard/DashboardShell";
import { UsersTable } from "@/components/dashboard/UsersTable";
import { EmptyState } from "@/components/site/EmptyState";
import { useAllUsers } from "@/hooks/use-users";
import { createAdminAccount } from "@/lib/admin-users.functions";
import { errorMessage } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/_super/admins")({
  component: Admins,
});

function Admins() {
  const qc = useQueryClient();
  const { data, isLoading } = useAllUsers();
  const create = useServerFn(createAdminAccount);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "admin" as "admin" | "super_admin" });
  const admins = (data ?? []).filter((u) => u.role !== "customer");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.full_name.trim().length < 2) { toast.error("Enter a name"); return; }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) { toast.error("Enter a valid email"); return; }
    if (form.password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setBusy(true);
    try {
      await create({ data: form });
      toast.success("Administrator created");
      setOpen(false);
      setForm({ full_name: "", email: "", password: "", role: "admin" });
      qc.invalidateQueries({ queryKey: ["all-users"] });
    } catch (err) {
      toast.error(errorMessage(err, "Could not create the account"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageTitle title="Administrators" description="Create, deactivate or remove admin accounts and set their roles." actions={<Button variant="ink" onClick={() => setOpen(true)}><Plus /> New administrator</Button>} />
      {isLoading ? <Skeleton className="h-56 w-full rounded-2xl" /> : admins.length === 0 ? <EmptyState icon={ShieldCheck} title="No administrators" /> : <UsersTable users={admins} />}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New administrator</DialogTitle>
            <DialogDescription>They can sign in right away with this email and password.</DialogDescription>
          </DialogHeader>
          <form id="new-admin" onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="n-name">Full name</Label><Input id="n-name" value={form.full_name} maxLength={120} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="n-email">Email</Label><Input id="n-email" type="email" value={form.email} maxLength={255} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor="n-pass">Temporary password</Label><Input id="n-pass" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as "admin" | "super_admin" })}>
                <SelectTrigger aria-label="Role"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin — runs the store</SelectItem>
                  <SelectItem value="super_admin">Super Admin — full control</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="ink" type="submit" form="new-admin" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
