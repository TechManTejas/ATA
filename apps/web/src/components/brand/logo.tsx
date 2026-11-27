import { cn } from "@/lib/utils";

/** Brand mark: the scales of justice drawn as a voice waveform, on a flat maroon seal. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="h-[62%] w-[62%]" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="square">
        <path d="M12 4v15" />
        <path d="M5 7h14" />
        <path d="M8 19h8" />
        <path d="M5 7l-2.5 6h5L5 7zM19 7l-2.5 6h5L19 7z" strokeLinejoin="miter" />
      </svg>
    </span>
  );
}

export function Logo({
  className,
  showTagline = false,
  size = "md",
}: {
  className?: string;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={size === "lg" ? "h-11 w-11" : size === "sm" ? "h-8 w-8" : undefined} />
      <span className="leading-none">
        <span
          className={cn(
            "block font-display font-semibold tracking-[-0.02em] text-foreground",
            size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-lg",
          )}
        >
          A.T.A.
        </span>
        {showTagline && (
          <span className="label-mono mt-1 block whitespace-nowrap !text-[9.5px] !tracking-[0.08em] text-muted">
            Awaaz · Tathya · Adhikar
          </span>
        )}
      </span>
    </span>
  );
}
