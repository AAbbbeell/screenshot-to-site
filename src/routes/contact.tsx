import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/contact")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery()),
  head: () => ({
    meta: [
      { title: "Contact us — ABstores" },
      { name: "description", content: "Questions about an order or a product? Get in touch with the ABstores team." },
      { property: "og:title", content: "Contact us — ABstores" },
      { property: "og:description", content: "Get in touch with the ABstores team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Contact,
});

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  email: z.string().trim().email("Please enter a valid email").max(255),
  message: z.string().trim().min(10, "Message should be at least 10 characters").max(1000),
});

function Contact() {
  const { data: s } = useSuspenseQuery(settingsQuery());
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <div className="container-page py-14">
      <div className="grid gap-12 md:grid-cols-2">
        <div>
          <p className="eyebrow">Contact</p>
          <h1 className="mt-2 text-5xl">We'd love to hear from you.</h1>
          <p className="mt-4 text-muted-foreground">Reach out about orders, deliveries or products and we'll reply within one business day.</p>
          <ul className="mt-8 space-y-4">
            <li className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-primary"><Mail className="h-4 w-4" /></span><a href={`mailto:${s.support_email}`} className="hover:text-primary">{s.support_email}</a></li>
            <li className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-primary"><Phone className="h-4 w-4" /></span><a href={`tel:${s.support_phone.replace(/\s/g, "")}`} className="hover:text-primary">{s.support_phone}</a></li>
            <li className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-primary"><MapPin className="h-4 w-4" /></span>{s.address}</li>
          </ul>
        </div>
        <form
          className="surface space-y-4 p-7"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = Object.fromEntries(new FormData(form));
            const r = schema.safeParse(fd);
            if (!r.success) {
              setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message])));
              return;
            }
            setErrors({});
            const body = encodeURIComponent(`${r.data.message}\n\n— ${r.data.name} (${r.data.email})`);
            window.location.href = `mailto:${s.support_email}?subject=${encodeURIComponent("Message from " + r.data.name)}&body=${body}`;
            toast.success("Opening your email app to send the message");
            form.reset();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" maxLength={100} />
            {errors["name"] && <p className="text-xs text-destructive">{errors["name"]}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" maxLength={255} />
            {errors["email"] && <p className="text-xs text-destructive">{errors["email"]}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="message">Message</Label>
            <Textarea id="message" name="message" rows={5} maxLength={1000} />
            {errors["message"] && <p className="text-xs text-destructive">{errors["message"]}</p>}
          </div>
          <Button type="submit" variant="ink" className="w-full">Send message</Button>
        </form>
      </div>
    </div>
  );
}
