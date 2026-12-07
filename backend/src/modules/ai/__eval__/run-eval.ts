/**
 * @file Evaluates JD extraction: keyword-only vs keyword+AI precision and recall on the labelled set.
 * Owns: running both modes over JD_CASES and printing per-case and overall scores.
 * Does not: run in CI (needs a real key and spends quota); results are recorded by hand in EVALUATION_EVIDENCE.md.
 * Why: claims about AI quality must come from a measurement, not from a demo (CLAUDE.md principle 9).
 *
 * Usage: npm run eval:ai                                   (server Gemini pool, reads backend/.env.local)
 *        npm run eval:ai -- --provider ollama --model qwen2.5:7b-instruct   (any BYOK provider; Ollama is local)
 */
import { buildConfig } from "../../../platform/config/env.js";
import { AiService } from "../ai.service.js";
import { GeminiPool } from "../llm/gemini-pool.js";
import { GeminiTransport } from "../llm/transport.js";
import { byokPool } from "../llm/providers.js";
import { ByokSchema } from "@roleready/shared/schemas/byok";
import { AiOrchestrator } from "../orchestrator.js";
import { noopTracer } from "../../../platform/observability/tracer.js";
import { JD_CASES } from "./jd-cases.js";

/**
 * Precision and recall of predicted vs expected skill ids.
 * @param predicted - Predicted ids.
 * @param expected - Labelled ids.
 * @returns True positives, predicted count and expected count.
 */
function score(
  predicted: readonly string[],
  expected: readonly string[],
): { tp: number; p: number; e: number } {
  const truth = new Set(expected);
  return {
    tp: predicted.filter((id) => truth.has(id)).length,
    p: predicted.length,
    e: expected.length,
  };
}

const config = buildConfig(process.env);
const keywordOnly = new AiService(new AiOrchestrator(undefined, noopTracer, 0));
const arg = (name: string) => process.argv[process.argv.indexOf(`--${name}`) + 1];
const provider = process.argv.includes("--provider") ? arg("provider") : undefined;
const pool = provider
  ? byokPool(
      ByokSchema.parse({ provider, model: arg("model"), apiKey: process.env.BYOK_API_KEY }),
      true,
      Date.now,
    )
  : new GeminiPool(new GeminiTransport(), config.GEMINI_API_KEYS, config.GEMINI_MODELS);
const withAi = new AiService(new AiOrchestrator(pool, noopTracer, 100));
process.stdout.write(
  `AI provider: ${provider ?? "gemini pool"}${provider ? ` / ${arg("model") ?? ""}` : ""}\n`,
);
const totals = { keyword: { tp: 0, p: 0, e: 0 }, ai: { tp: 0, p: 0, e: 0 } };
for (const c of JD_CASES) {
  const k = await keywordOnly.extractJd({ roleId: c.roleId, text: c.text });
  const a = await withAi.extractJd({ roleId: c.roleId, text: c.text });
  const ks = score(
    k.requirements.map((r) => r.skillId),
    c.expected,
  );
  const as = score(
    a.requirements.map((r) => r.skillId),
    c.expected,
  );
  for (const [t, s] of [
    [totals.keyword, ks],
    [totals.ai, as],
  ] as const) {
    t.tp += s.tp;
    t.p += s.p;
    t.e += s.e;
  }
  const missed = c.expected.filter((id) => !a.requirements.some((r) => r.skillId === id));
  const extra = a.requirements.filter((r) => !c.expected.includes(r.skillId)).map((r) => r.skillId);
  process.stdout.write(
    `${c.id.padEnd(20)} keyword ${ks.tp}/${ks.e} (pred ${ks.p})  ai ${as.tp}/${as.e} (pred ${as.p}, ${a.mode}${a.note ? `: ${a.note}` : ""}) missed [${missed.join(",")}] extra [${extra.join(",")}]\n`,
  );
}
const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${((n / d) * 100).toFixed(1)}%`);
for (const [name, t] of Object.entries(totals)) {
  process.stdout.write(`${name.padEnd(8)} precision ${pct(t.tp, t.p)} recall ${pct(t.tp, t.e)}\n`);
}
