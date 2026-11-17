import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

async function assertSuperAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("is_super_admin", { _user_id: userId });
  if (error || !data) throw new Error("Only the Super Admin can do this");
}

async function log(actorId: string, action: string, entityId: string, details: Record<string, unknown>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: actor } = await supabaseAdmin.from("profiles").select("email").eq("id", actorId).maybeSingle();
  await supabaseAdmin.from("activity_logs").insert({
    actor_id: actorId,
    actor_email: actor?.email ?? null,
    action,
    entity_type: "profiles",
    entity_id: entityId,
    details: details as never,
  });
}

const createAdminSchema = z.object({
  full_name: z.string().trim().min(2, "Enter a name").max(120),
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  role: z.enum(["admin", "super_admin"]).default("admin"),
});

export const createAdminAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.input<typeof createAdminSchema>) => createAdminSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (error || !created.user) {
      throw new Error(error?.message?.includes("already") ? "An account with this email already exists" : "Could not create the account");
    }
    const uid = created.user.id;
    await supabaseAdmin.from("user_roles").delete().eq("user_id", uid);
    const { error: roleErr } = await supabaseAdmin.from("user_roles").insert({ user_id: uid, role: data.role });
    if (roleErr) throw new Error("Account created but the role could not be set");
    await log(context.userId, "admin.created", uid, { email: data.email, role: data.role });
    return { id: uid };
  });

const setActiveSchema = z.object({ userId: z.string().uuid(), active: z.boolean() });

export const setUserActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof setActiveSchema>) => setActiveSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("You cannot deactivate your own account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles").update({ is_active: data.active }).eq("id", data.userId);
    if (error) throw new Error("Could not update the account");
    const { error: banErr } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.active ? "none" : "876000h",
    });
    if (banErr) throw new Error("Could not update sign-in access");
    await log(context.userId, data.active ? "user.reactivated" : "user.deactivated", data.userId, {});
    return { ok: true };
  });

const deleteSchema = z.object({ userId: z.string().uuid() });

export const deleteUserAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof deleteSchema>) => deleteSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    if (data.userId === context.userId) throw new Error("You cannot delete your own account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: target } = await supabaseAdmin.from("profiles").select("email").eq("id", data.userId).maybeSingle();
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error("Could not delete the account");
    await log(context.userId, "user.deleted", data.userId, { email: target?.email ?? null });
    return { ok: true };
  });

const updateNameSchema = z.object({ userId: z.string().uuid(), full_name: z.string().trim().min(2).max(120), phone: z.string().trim().max(20).optional() });

export const updateUserDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof updateNameSchema>) => updateNameSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("profiles")
      .update({ full_name: data.full_name, phone: data.phone || null })
      .eq("id", data.userId);
    if (error) throw new Error("Could not update the account");
    await log(context.userId, "user.updated", data.userId, { full_name: data.full_name });
    return { ok: true };
  });
