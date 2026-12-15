"use client";

import { createContext, useContext, type ReactNode } from "react";

const Context = createContext<ReactNode>(null);

/** More settings for the panel of the HomeLab below, appended to its own. */
export function ExtraControls({ controls, children }: { controls: ReactNode; children: ReactNode }) {
  return <Context value={controls}>{children}</Context>;
}

export const useExtraControls = () => useContext(Context);
