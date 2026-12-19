"use client";

import { createContext, useContext, type ReactNode } from "react";

const Context = createContext<ReactNode>(null);

/**
 * The settings the page's panel holds besides the rise's own, by name: each group of controls
 * puts its current values here, and the panel's copy button takes them all.
 */
export const allSettings = new Map<string, unknown>();

/** More settings for the panel of the RisingScene below, appended to its own. */
export function ExtraControls({ controls, children }: { controls: ReactNode; children: ReactNode }) {
  return <Context value={controls}>{children}</Context>;
}

export const useExtraControls = () => useContext(Context);
