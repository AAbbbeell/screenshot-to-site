import { Link } from "@tanstack/react-router";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="ABstores home">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-primary font-display text-sm text-primary-foreground">
        AB
      </span>
      <span className="font-display text-xl tracking-tight text-foreground">stores</span>
    </Link>
  );
}
