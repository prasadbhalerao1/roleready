/**
 * @file Bundles the backend with esbuild and writes Vercel Build Output API v3 files.
 * Owns: `.vercel/output` (serverless function + routes) and `dist/node.js` (Node/Docker entry).
 * Does not: type-check (tsc does) or deploy.
 * Why: a single self-contained bundle avoids monorepo module resolution failures on Vercel; emitting the Build
 * Output layout ourselves makes the deployed shape explicit instead of relying on framework detection (D-041).
 */
import { build } from "esbuild";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { builtinModules } from "node:module";

const OUTPUT = ".vercel/output";
const FUNCTION_DIR = `${OUTPUT}/functions/api.func`;
/** Upper bound for one invocation; GitHub analysis is budgeted well below this. */
const MAX_DURATION_SECONDS = 30;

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

await rm(OUTPUT, { recursive: true, force: true });
await mkdir(FUNCTION_DIR, { recursive: true });
await build({ ...common, entryPoints: ["src/vercel.ts"], outfile: `${FUNCTION_DIR}/index.js` });
await build({ ...common, entryPoints: ["src/node.ts"], outfile: "dist/node.js" });

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
await writeFile(`${FUNCTION_DIR}/package.json`, json({ type: "module" }));
await writeFile(
  `${FUNCTION_DIR}/.vc-config.json`,
  json({
    runtime: "nodejs22.x",
    handler: "index.js",
    launcherType: "Nodejs",
    shouldAddHelpers: false,
    maxDuration: MAX_DURATION_SECONDS,
    regions: ["sin1"],
  }),
);
await writeFile(
  `${OUTPUT}/config.json`,
  json({ version: 3, routes: [{ src: "/(.*)", dest: "/api" }] }),
);
