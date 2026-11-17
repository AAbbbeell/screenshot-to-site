import { Minus, Plus } from "lucide-react";

export function QuantityStepper({ value, max, onChange, disabled }: { value: number; max: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="inline-flex h-10 items-center rounded-full border bg-card">
      <button
        type="button"
        aria-label="Decrease quantity"
        className="grid h-10 w-10 place-items-center rounded-full hover:bg-muted disabled:opacity-40"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{value}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        className="grid h-10 w-10 place-items-center rounded-full hover:bg-muted disabled:opacity-40"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
