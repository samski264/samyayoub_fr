import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Source of a shader in app/lab/archive/_shared/pen/shaders, read on the server at build time. */
export const readShader = (name: string) =>
  readFileSync(join(process.cwd(), "app/lab/archive/_shared/pen/shaders", name), "utf8");
