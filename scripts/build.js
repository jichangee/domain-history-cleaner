import { cp, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";

await build();
for (const path of ["background.js", "domains.js", "icons"]) {
  await cp(path, `dist/${path}`, { recursive: true });
}
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
manifest.action.default_popup = "popup.html";
await writeFile("dist/manifest.json", `${JSON.stringify(manifest, null, 2)}\n`);
