import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About us — ABstores" },
      { name: "description", content: "ABstores is a Lagos-based online store for well-made everyday goods, delivered across Nigeria." },
      { property: "og:title", content: "About us — ABstores" },
      { property: "og:description", content: "A Lagos-based online store for well-made everyday goods." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: About,
});

function About() {
  const values = [
    { title: "Chosen with care", text: "We stock fewer things, and make sure each one is worth owning." },
    { title: "Honest prices", text: "Clear pricing in naira with no surprise fees at checkout." },
    { title: "Delivered to you", text: "We deliver across Nigeria, and you can pay when your order arrives." },
  ];
  return (
    <div className="container-page py-14">
      <div className="max-w-2xl">
        <p className="eyebrow">About ABstores</p>
        <h1 className="mt-2 text-5xl leading-tight">A simpler way to shop for the things you use every day.</h1>
        <p className="mt-6 text-lg text-muted-foreground">
          ABstores brings together electronics, fashion, home and beauty essentials in one calm, easy place to shop. We focus on quality, fair prices and dependable delivery.
        </p>
      </div>
      <div className="mt-14 grid gap-4 md:grid-cols-3">
        {values.map((v) => (
          <div key={v.title} className="surface p-7">
            <h2 className="text-2xl">{v.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{v.text}</p>
          </div>
        ))}
      </div>
      <Button asChild size="lg" variant="ink" className="mt-12"><Link to="/shop">Start shopping</Link></Button>
    </div>
  );
}
