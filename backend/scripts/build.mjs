/**
 * @file Bundles the backend with esbuild.
 * Owns: producing `api/index.js` (Vercel function) and `dist/node.js` (Node/Docker entry).
 * Does not: type-check (tsc does) or deploy.
 * Why: a single self-contained bundle avoids monorepo module resolution failures on Vercel and keeps cold starts small.
 */
import { build } from "esbuild";
import { builtinModules } from "node:module";

const external = [...builtinModules, ...builtinModules.map((name) => `node:${name}`)];

/** Options shared by both bundles. */
const common = {
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external,
  sourcemap: false,
  legalComments: "none",
  logLevel: "warning",
  // Some CommonJS dependencies call require() at runtime; give the ESM bundle a real require.
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
};

await build({ ...common, entryPoints: ["src/vercel.ts"], outfile: "api/index.js" });
await build({ ...common, entryPoints: ["src/node.ts"], outfile: "dist/node.js" });
