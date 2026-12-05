import { Loader2 } from "lucide-react";

interface SpinnerProps {
  label?: string;
}

export function Spinner({ label = "Loading..." }: SpinnerProps) {
  return (
    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400" role="status">
      <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
      <span>{label}</span>
    </div>
  );
}
