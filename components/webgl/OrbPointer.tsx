"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { OrbPointer } from "./context/renderer";

const Context = createContext<OrbPointer | null>(null);

/** Pointer effects for every orb below, on top of their own settings; null = none. */
export function OrbPointerProvider({ pointer, children }: { pointer: OrbPointer | null; children: ReactNode }) {
  return <Context value={pointer}>{children}</Context>;
}

/** The pointer effects set by an OrbPointerProvider above, or null. */
export const useOrbPointer = () => useContext(Context);
