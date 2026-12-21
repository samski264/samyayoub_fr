"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { OrbPointerProvider } from "@/components/webgl/OrbPointer";
import type { OrbPointer } from "@/components/webgl/context/renderer";
import {
  ORBIT,
  POINTER,
  RISE,
  SCHEMAS,
  type OrbitSettings,
  type Rise,
  type SchemaSettings,
} from "./settings";

export type Settings = {
  rise: Rise;
  schemas: SchemaSettings;
  orbit: OrbitSettings;
  pointer: OrbPointer;
};

/** Everything the page runs on, as written in settings.ts. */
export const DEFAULTS: Settings = { rise: RISE, schemas: SCHEMAS, orbit: ORBIT, pointer: POINTER };

const Context = createContext<{ settings: Settings; setSettings: (next: Settings) => void }>({
  settings: DEFAULTS,
  setSettings: () => {},
});

/** The settings of the Controls above; the defaults without one. */
export const useSettings = () => useContext(Context).settings;

/** The settings and their setter, for the ControlPanel. */
export const useControls = () => useContext(Context);

/** Gives the page the settings of settings.ts; a ControlPanel inside may change them. */
export default function Controls({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULTS);
  const value = useMemo(() => ({ settings, setSettings }), [settings]);
  return (
    <Context value={value}>
      <OrbPointerProvider pointer={settings.pointer}>{children}</OrbPointerProvider>
    </Context>
  );
}
