import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const src = "node_modules/pyodide";
const dest = "public/pyodide";
const keep = /\.(mjs|js|wasm|zip|json)$/;

mkdirSync(dest, { recursive: true });
for (const file of readdirSync(src)) {
  if (keep.test(file) && file !== "package.json") cpSync(join(src, file), join(dest, file));
}
