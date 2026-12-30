import { cn } from "cn";
import type { ReactNode } from "react";

type Props = { look: "dawn" | "meadow" | "night"; className?: string; children: ReactNode };

/**
 * A block with a colourful background from edge to edge. Its text stays in the column of the page.
 * It must be a direct child of <main>. The pictures are in globals.css.
 */
export function Band({ look, className, children }: Props) {
  return (
    // "night" is dark in both themes, so its text and buttons use the dark colours.
    <section className={cn("col-span-full! grid grid-cols-subgrid text-foreground first:-mt-8 last:-mb-8 [section+&]:-mt-4", `band-${look}`, look === "night" && "dark")}>
      <div className={cn("col-start-2 grid", className)}>{children}</div>
    </section>
  );
}
