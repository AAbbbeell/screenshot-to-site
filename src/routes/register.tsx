import { createFileRoute, Link, type SearchSchemaInput } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { AuthCard, OrDivider, SocialButtons } from "@/components/auth/SocialButtons";

export const Route = createFileRoute("/register")({
  validateSearch: (s: { redirect?: string | undefined } & SearchSchemaInput) => ({
    redirect: typeof s.redirect === "string" ? s.redirect : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Create an account — ABstores" },
      { name: "description", content: "Create your free ABstores account to check out faster and track your orders." },
      { property: "og:title", content: "Create an account — ABstores" },
      { property: "og:description", content: "Create your free ABstores account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Register,
});

const schema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your full name").max(120),
    email: z.string().trim().email("Enter a valid email").max(255),
    password: z.string().min(8, "Use at least 8 characters").max(72),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords don't match", path: ["confirm"] });

function Register() {
  const { redirect } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <div className="flex flex-col items-center text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-primary"><MailCheck className="h-5 w-5" /></span>
          <p className="mt-4 text-sm text-muted-foreground">We sent a confirmation link to <strong className="text-foreground">{sentTo}</strong>. Open it to activate your account, then sign in.</p>
          <Button asChild variant="ink" className="mt-6"><Link to="/auth" search={{ redirect }}>Go to sign in</Link></Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create your account" subtitle="It only takes a minute.">
      <SocialButtons redirect={redirect} />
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
          const { data, error } = await supabase.auth.signUp({
            email: r.data.email,
            password: r.data.password,
            options: { emailRedirectTo: window.location.origin + "/auth", data: { full_name: r.data.full_name } },
          });
          setBusy(false);
          if (error) {
            toast.error(error.message);
            return;
          }
          if (data.session) {
            toast.success("Account created");
          } else {
            setSentTo(r.data.email);
          }
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="full_name">Full name</Label>
          <Input id="full_name" name="full_name" autoComplete="name" maxLength={120} />
          {errors["full_name"] && <p className="text-xs text-destructive">{errors["full_name"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" maxLength={255} />
          {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" />
          {errors["password"] && <p className="text-xs text-destructive">{errors["password"]}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" />
          {errors["confirm"] && <p className="text-xs text-destructive">{errors["confirm"]}</p>}
        </div>
        <Button type="submit" variant="ink" className="h-10 w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />} Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account? <Link to="/auth" search={{ redirect }} className="font-semibold text-primary hover:underline">Sign in</Link>
      </p>
    </AuthCard>
  );
}
