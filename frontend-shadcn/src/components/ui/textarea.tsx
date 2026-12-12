import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "bg-field flex field-sizing-content min-h-16 w-full rounded-lg border border-field-edge px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-field-focus focus-visible:ring-[0.5px] focus-visible:ring-field-focus disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-destructive/40 dark:aria-invalid:focus-visible:ring-destructive/60",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
