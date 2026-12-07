/**
 * @file Vercel serverless entry point.
 * Owns: adapting the Hono app to a Node `(req, res)` listener for Vercel's Node.js launcher.
 * Does not: add routes or middleware.
 * Why: esbuild bundles this file into one self-contained function (D-029, D-041), so the deploy never resolves
 * workspace packages at runtime; the Node listener is the launcher's native signature.
 */
import { getRequestListener } from "@hono/node-server";
import { app } from "./app.js";

export default getRequestListener(app.fetch);
