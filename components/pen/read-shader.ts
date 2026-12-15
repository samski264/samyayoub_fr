import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Source of a shader in components/pen/shaders, read on the server at build time. */
export const readShader = (name: string) =>
  readFileSync(join(process.cwd(), "components/pen/shaders", name), "utf8");
