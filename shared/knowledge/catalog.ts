/**
 * @file The role catalog without schema validation, for the first page load.
 * Owns: exposing catalog.json as a typed `Catalog`.
 * Does not: validate at runtime. `knowledge/index.ts` parses the same file with `CatalogSchema` and its tests fail
 * on a bad edit, so the data is still checked before it ships.
 * Why: parsing here would pull zod (about 60 kB gzip) into the landing page, which only needs role names and counts.
 */
import catalogJson from "./catalog.json" with { type: "json" };
import type { Catalog } from "../schemas/knowledge.ts";

/** Role list and dataset version (validated by the catalog test in `knowledge.test.ts`). */
export const catalog: Catalog = catalogJson;
