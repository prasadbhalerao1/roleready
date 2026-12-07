/**
 * @file Vercel serverless entry point.
 * Owns: adapting the Hono app to Vercel's Node runtime.
 * Does not: add routes or middleware.
 * Why: esbuild bundles this file into `api/index.js` so the function has no runtime workspace resolution (D-029).
 */
import { handle } from "@hono/vercel";
import { app } from "./app.js";

export default handle(app);
