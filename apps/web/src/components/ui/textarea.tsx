import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    suppressHydrationWarning
    className={cn(
      "flex min-h-[96px] w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground transition placeholder:text-muted/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/15",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
