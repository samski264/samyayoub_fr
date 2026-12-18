import type { ComponentPropsWithoutRef } from "react";

export default function GlassPanel({ className, ...rest }: ComponentPropsWithoutRef<"section">) {
  return <section data-glass="" className={className ? `glass-panel ${className}` : "glass-panel"} {...rest} />;
}
