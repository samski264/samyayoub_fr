import type { ReactNode } from "react";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="mt-3 border-t border-black/10 pt-2">
      <summary className="cursor-pointer font-semibold">{title}</summary>
      {children}
    </details>
  );
}

export function Color(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-2 flex items-center justify-between">
      {props.label}
      <input type="color" value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

export function Range(props: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="mt-2 block">
      {props.label} : {props.value}
      <input
        type="range"
        className="block w-full"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onChange={(e) => props.onChange(+e.target.value)}
      />
    </label>
  );
}
