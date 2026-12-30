import { copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules/@electric-sql/pglite/dist");
const to = join(root, ".vercel/output/functions/__server.func/_libs");
const files = ["pglite.data", "pglite.wasm", "initdb.wasm"];

if (!existsSync(to)) {
  console.log("[pglite] skip asset copy, server output is missing");
  process.exit(0);
}

for (const name of files) {
  copyFileSync(join(from, name), join(to, name));
}
console.log("[pglite] copied wasm and data next to the server bundle");
