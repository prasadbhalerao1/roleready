/**
 * @file Global zod configuration, imported first by main.tsx so it runs before any schema is parsed.
 * Owns: switching zod to jitless mode in the browser.
 * Does not: define schemas.
 * Why: zod v4 probes `new Function("")` to enable its JIT; our CSP forbids eval, so the probe logged a CSP violation
 * on every page load. ES modules evaluate in import order, so this must be the first import (shared/knowledge parses
 * the catalog at import time).
 */
import { z } from "zod";

z.config({ jitless: true });
