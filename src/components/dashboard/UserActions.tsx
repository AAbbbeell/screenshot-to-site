import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { deleteUserAccount, setUserActive } from "@/lib/admin-users.functions";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/format";
import type { AppRole } from "@/lib/types";
import type { UserRow } from "@/hooks/use-users";

type Pending = { title: string; description: string; label: string; destructive: boolean; run: () => Promise<void> } | null;

export function UserActions({ user }: { user: UserRow }) {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const setActive = useServerFn(setUserActive);
  const del = useServerFn(deleteUserAccount);
  const [pending, setPending] = useState<Pending>(null);
  if (user.id === me?.id) return <span className="text-xs text-muted-foreground">You</span>;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["all-users"] });
    qc.invalidateQueries({ queryKey: ["platform-stats"] });
  };
  const wrap = (fn: () => Promise<unknown>, msg: string) => async () => {
    try {
      await fn();
      toast.success(msg);
      refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const setRole = (role: AppRole, label: string) =>
    setPending({
      title: `${label}?`,
      description: role === "customer" ? "They will lose access to the store console." : role === "super_admin" ? "They will get full control of the platform, including managing admins." : "They will be able to manage products, inventory and orders.",
      label,
      destructive: role === "customer",
      run: wrap(async () => {
        const { error } = await supabase.rpc("set_user_role", { _user_id: user.id, _role: role });
        if (error) throw error;
      }, "Role updated"),
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label={`Actions for ${user.email}`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {user.role !== "admin" && <DropdownMenuItem onClick={() => setRole("admin", "Make admin")}>Make admin</DropdownMenuItem>}
          {user.role !== "super_admin" && <DropdownMenuItem onClick={() => setRole("super_admin", "Make super admin")}>Make super admin</DropdownMenuItem>}
          {user.role !== "customer" && <DropdownMenuItem onClick={() => setRole("customer", "Change to customer")}>Change to customer</DropdownMenuItem>}
          <DropdownMenuSeparator />
          {user.is_active ? (
            <DropdownMenuItem onClick={() => setPending({ title: "Deactivate this account?", description: "They won't be able to sign in until reactivated.", label: "Deactivate", destructive: true, run: wrap(() => setActive({ data: { userId: user.id, active: false } }), "Account deactivated") })}>Deactivate</DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => setPending({ title: "Reactivate this account?", description: "They will be able to sign in again.", label: "Reactivate", destructive: false, run: wrap(() => setActive({ data: { userId: user.id, active: true } }), "Account reactivated") })}>Reactivate</DropdownMenuItem>
          )}
          <DropdownMenuItem className="text-destructive" onClick={() => setPending({ title: "Delete this account permanently?", description: "Their sign-in, cart, wishlist and addresses are removed. Past orders stay in the records. This can't be undone.", label: "Delete account", destructive: true, run: wrap(() => del({ data: { userId: user.id } }), "Account deleted") })}>Delete account</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.title}</AlertDialogTitle>
            <AlertDialogDescription>{pending?.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className={buttonVariants({ variant: pending?.destructive ? "destructive" : "default" })} onClick={() => pending?.run()}>
              {pending?.label}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
