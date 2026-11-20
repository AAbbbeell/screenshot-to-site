import { createFileRoute, Link, useNavigate, type SearchSchemaInput } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { AuthCard, OrDivider, SocialButtons } from "@/components/auth/SocialButtons";
import { safeRedirect, useAuth } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: { redirect?: string | undefined } & SearchSchemaInput) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in — ABstores" },
      { name: "description", content: "Sign in to your ABstores account to shop, track orders and manage your wishlist." },
      { property: "og:title", content: "Sign in — ABstores" },
      { property: "og:description", content: "Sign in to your ABstores account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

const schema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

function toPath(redirect: string | undefined): string {
  if (!redirect) return "/account";
  try {
    const u = new URL(redirect, window.location.origin);
    if (u.origin !== window.location.origin) return "/account";
    return safeRedirect(u.pathname + u.search);
  } catch {
    return safeRedirect(redirect);
  }
}

function Login() {
  const { redirect } = Route.useSearch();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (loading || !user) return;
    const stored = sessionStorage.getItem("post_auth_redirect");
    sessionStorage.removeItem("post_auth_redirect");
    navigate({ to: toPath(stored ?? redirect), replace: true });
  }, [user, loading, redirect, navigate]);

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to continue shopping.">
      <SocialButtons redirect={redirect ? toPath(redirect) : undefined} />
      <OrDivider />
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = schema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
          if (!r.success) {
            setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message])));
            return;
          }
          setErrors({});
          setBusy(true);
          const { error } = await supabase.auth.signInWithPassword(r.data);
          setBusy(false);
          if (error) {
            toast.error(error.message.includes("banned") ? "This account has been deactivated" : error.message);
            return;
          }
          toast.success("Signed in");
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" />
          {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link to="/forgot-password" className="text-xs font-medium text-primary hover:underline">Forgot password?</Link>
          </div>
          <Input id="password" name="password" type="password" autoComplete="current-password" />
          {errors["password"] && <p className="text-xs text-destructive">{errors["password"]}</p>}
        </div>
        <Button type="submit" variant="ink" className="h-10 w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to ABstores?{" "}
        <Link to="/register" search={{ redirect }} className="font-semibold text-primary hover:underline">Create an account</Link>
      </p>
    </AuthCard>
  );
}
