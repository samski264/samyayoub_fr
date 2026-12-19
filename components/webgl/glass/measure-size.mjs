// Gzip size of the glass module (JS + shaders), without the lab page.
// Usage: node components/webgl/glass/measure-size.mjs
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import ts from "typescript";
import terser from "next/dist/compiled/terser/bundle.min.js";

const files = [
  new URL("../renderer.ts", import.meta.url),
  new URL("GlassCanvas.tsx", import.meta.url),
  new URL("GlassPanel.tsx", import.meta.url),
];
let code = "";
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const js = ts.transpileModule(src, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  code += (await terser.minify(js, { module: true, compress: true, mangle: true })).code + "\n";
}
const shaderDir = new URL("../shaders/", import.meta.url);
for (const name of readdirSync(shaderDir).filter((f) => f.endsWith(".glsl"))) {
  code += readFileSync(new URL(name, shaderDir), "utf8") + "\n";
}
const css = readFileSync(new URL("glass.css", import.meta.url));
const kb = (n) => (n / 1024).toFixed(2) + " kB";
console.log(`JS + shaders: ${kb(code.length)} min, ${kb(gzipSync(code, { level: 9 }).length)} gzip`);
console.log(`CSS: ${kb(gzipSync(css, { level: 9 }).length)} gzip`);
