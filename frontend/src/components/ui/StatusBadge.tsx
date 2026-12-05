type BadgeVariant = "healthy" | "degraded" | "down" | "info" | "neutral";

interface StatusBadgeProps {
  variant: BadgeVariant;
  label: string;
  pulse?: boolean;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  healthy:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  degraded:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  down: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
  info: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  neutral:
    "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const DOT_STYLES: Record<BadgeVariant, string> = {
  healthy: "bg-emerald-500",
  degraded: "bg-amber-500",
  down: "bg-rose-500",
  info: "bg-sky-500",
  neutral: "bg-slate-400",
};

export function StatusBadge({ variant, label, pulse = false }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${VARIANT_STYLES[variant]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[variant]} ${pulse ? "animate-pulse" : ""}`}
      />
      {label}
    </span>
  );
}
