/**
 * @file Builds crawlable HTML for every public route except "/" (which prerender.mjs renders with React).
 * Owns: per-route title, description, canonical URL and readable body text built from the knowledge base;
 * the sitemap listing those routes.
 * Does not: show any student's data (dashboard and roadmap describe what appears there) or ship scripts;
 * the SPA replaces this body with createRoot on load (main.tsx), so no hydration can mismatch.
 * Why: AI evaluators and crawlers often read HTML without running JavaScript; before this every route
 * returned the landing page, so the 16 project briefs and the product pages were invisible to them.
 */
import { readFile } from "node:fs/promises";

const SITE = "https://roleready-web.vercel.app";
const knowledge = new URL("../../shared/knowledge/", import.meta.url);

/**
 * Reads a JSON file from the knowledge base.
 * @param {string} path - Path relative to shared/knowledge.
 * @returns {Promise<any>} Parsed JSON.
 */
async function readKnowledge(path) {
  return JSON.parse(await readFile(new URL(path, knowledge), "utf8"));
}

/**
 * Escapes text for HTML element content and attribute values.
 * @param {unknown} value - Text.
 * @returns {string} Escaped text.
 */
function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Renders a list of strings.
 * @param {string[]} items - Items (already escaped HTML allowed).
 * @returns {string} `<ul>` markup.
 */
const list = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;

const NAV = `<nav aria-label="Main"><a href="/">RoleReady</a> · <a href="/analyze">Analyse GitHub</a> · <a href="/dashboard">Dashboard</a> · <a href="/roadmap">Roadmap</a> · <a href="/projects">Projects</a> · <a href="/settings">AI provider</a></nav>`;

const LADDER = list([
  "<strong>Not observed</strong>: nothing in the public code shows it yet (absence is not proof of a gap).",
  "<strong>Claimed</strong>: named in a resume, README or by the student.",
  "<strong>Dependency</strong>: a library is listed in a manifest.",
  "<strong>Implementation</strong>: a rule token on a code line in a source file (tests, docs and comments never count).",
  "<strong>Tested</strong>: tests for the skill in a repository that also implements it.",
  "<strong>Proof-checked</strong>: a project repository passed RoleReady's Proof Check.",
]);

/** Product pages whose content depends on the student; the static text explains what appears there. */
const PRODUCT_PAGES = [
  {
    path: "/analyze",
    title: "Analyse your GitHub work",
    description:
      "Pick a role, enter a public GitHub username, optionally add a resume and a job description; RoleReady reads the code (never runs it) and cites every finding.",
    body: `<p>Choose Backend Developer, AI Engineer or ML Specialist and enter a public GitHub username. RoleReady preselects up to 10 repositories (forks and archived repositories only if you pick them), reads manifests and a bounded sample of source files, and never clones, installs or executes anything.</p><p>A resume (PDF or image) is read in your browser and never uploaded; its skills count only as <em>claimed</em>. A job description is matched to the role's skills with verbatim quotes. Every finding is placed on the evidence ladder:</p>${LADDER}`,
  },
  {
    path: "/dashboard",
    title: "Dashboard",
    description:
      "What a student's public code proves for their target role: skills shown in code, skills only mentioned, skills not found yet, the next action and a recommended project.",
    body: `<p>After an analysis the dashboard groups the role's skills into <em>your code proves</em>, <em>mentioned, not shown</em> and <em>not found yet</em>. Every proven skill links to the repository, file, line and rule that produced it, with a caveat saying what that evidence does not prove.</p><p>It also shows the next action (the highest-priority open skill whose prerequisites are met), a recommended project, an Evidence Map of repositories to skills, and a briefing that is labelled when AI wrote it and checked against the computed facts. There is no readiness percentage and no hiring prediction. Progress stays in your browser; no account is needed.</p><p>Try it from the home page with <a href="/">Explore a demo profile</a>, a dated snapshot of the real analyser.</p>`,
  },
  {
    path: "/roadmap",
    title: "Roadmap",
    description:
      "A prerequisite-ordered learning roadmap for the target role, grouped into phases and scheduled at the student's weekly hours.",
    body: `<p>The roadmap orders the role's skills with a topological sort over required prerequisites, so nothing appears before what it depends on. Ties are broken by priority: role tier, importance, job-description emphasis and how far the current evidence is from implementation. Each skill shows written reasons, never a score.</p><p>Foundations that proven code already builds on (for example programming fundamentals under built JavaScript) do not lock later skills. A weekly plan spreads the open skills over the hours the student sets.</p>`,
  },
  {
    path: "/settings",
    title: "AI provider",
    description:
      "Optional bring-your-own-key AI: Gemini, OpenAI, Anthropic, Groq, OpenRouter or local Ollama; keys stay in the browser session and are never stored or logged.",
    body: `<p>AI is optional. It extracts requirements from a job description (each one must quote the text verbatim) and writes a briefing that may cite only real evidence ids. It never sets a skill level, a priority or a Proof Check result.</p><p>Students can use their own key for Gemini, OpenAI, Anthropic, Groq, OpenRouter or a local Ollama model. The key is kept in session storage, sent per request to a fixed list of provider endpoints, and never stored or logged by the server. Without any key the product works with keyword matching and a template briefing, and says so.</p>`,
  },
  {
    path: "/receipt",
    title: "Proof receipt",
    description:
      "A dated, shareable record of a Proof Check: which acceptance criteria a project repository met, with the files that showed them.",
    body: `<p>A proof receipt records one Proof Check of a student's project repository: the date, the project, each criterion as found, partial or missing, and the files cited. The receipt lives in the link itself, is validated when opened, and states that it is a dated reading of public code, not a certification.</p>`,
  },
];

/**
 * Renders the projects index from the catalog.
 * @param {{ roles: { slug: string; name: string; summary: string }[] }} catalog - Catalog.
 * @param {any[]} projects - Project briefs.
 * @param {(slug: string) => string} skillName - Skill display name.
 * @returns {{ path: string; title: string; description: string; body: string }} Page.
 */
function projectsIndex(catalog, projects, skillName) {
  const roleBlocks = catalog.roles.map((role) => {
    const own = projects.filter((p) => p.roleSlugs.includes(role.slug));
    const items = own.map(
      (p) =>
        `<a href="/projects/${esc(p.slug)}">${esc(p.title)}</a>: ${esc(p.problem)} (${esc(p.difficulty)}, about ${esc(p.hours)} h; skills: ${esc(p.skills.map((s) => skillName(s.slug)).join(", "))})`,
    );
    return `<h2>${esc(role.name)}</h2><p>${esc(role.summary)}</p>${list(items)}`;
  });
  return {
    path: "/projects",
    title: "Projects",
    description: `${projects.length} industry-style and practice projects for Backend Developer, AI Engineer and ML Specialist roles, each with milestones and Proof Check criteria.`,
    body: `<p>Each project comes with milestones, tasks, acceptance criteria and the checks RoleReady's Proof Check runs against the student's repository.</p>${roleBlocks.join("")}`,
  };
}

/**
 * Renders one project brief.
 * @param {any} p - Project brief.
 * @param {(slug: string) => string} skillName - Skill display name.
 * @returns {{ path: string; title: string; description: string; body: string }} Page.
 */
function projectPage(p, skillName) {
  const milestones = p.milestones.map(
    (m) =>
      `<h3>${esc(m.seq)}. ${esc(m.title)}</h3><p>${esc(m.description)}</p><p>Tasks:</p>${list(m.tasks.map(esc))}<p>Acceptance criteria:</p>${list(m.acceptanceCriteria.map((a) => `${esc(a.criterion)} (${esc(a.verification)})`))}`,
  );
  const proof = p.proofCriteria.map(
    (c) => `${esc(c.label)} (skills: ${esc(c.skillSlugs.map(skillName).join(", "))})`,
  );
  return {
    path: `/projects/${p.slug}`,
    title: p.title,
    description: `${p.problem} ${p.outcome}`.slice(0, 300),
    body: `<p>${esc(p.problem)}</p><p><strong>Outcome:</strong> ${esc(p.outcome)}</p><p><strong>Scope:</strong> ${esc(p.scope)}</p><p>${esc(p.type)} project · ${esc(p.difficulty)} · about ${esc(p.hours)} hours · skills: ${esc(p.skills.map((s) => `${skillName(s.slug)} (${s.coverage})`).join(", "))}</p><h2>Milestones</h2>${milestones.join("")}<h2>What Proof Check looks for</h2><p>Besides README sections, real test files, CI, commit spread and an optional live demo, the repository is checked for the following. A listed dependency or a README mention alone counts as partial; the skill must be implemented in source code.</p>${list(proof)}${p.stretchGoals.length ? `<h2>Stretch goals</h2>${list(p.stretchGoals.map(esc))}` : ""}<p><a href="/projects">All projects</a></p>`,
  };
}

/**
 * Builds every static page and the sitemap.
 * @param {(page: { path: string; title: string; description: string; body: string }) => string} toHtml - Wraps a page in the site shell.
 * @returns {Promise<{ files: { path: string; html: string }[]; sitemap: string; llmsSection: string }>} Files
 * to write, sitemap XML and a Markdown "Pages" section for llms.txt.
 */
export async function buildStaticPages(toHtml) {
  const catalog = await readKnowledge("catalog.json");
  const skills = await readKnowledge("skills.json");
  const names = new Map(skills.map((s) => [s.slug, s.name]));
  const skillName = (slug) => names.get(slug) ?? slug;
  const projects = await Promise.all(
    catalog.projects.map((slug) => readKnowledge(`projects/${slug}.json`)),
  );
  const pages = [
    ...PRODUCT_PAGES,
    projectsIndex(catalog, projects, skillName),
    ...projects.map((p) => projectPage(p, skillName)),
  ];
  const files = pages.map((page) => ({
    path: `${page.path.slice(1)}/index.html`,
    html: toHtml({ ...page, body: `${NAV}<main><h1>${esc(page.title)}</h1>${page.body}</main>` }),
  }));
  const urls = ["/", ...pages.map((p) => p.path), "/llms.txt"];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`;
  const links = pages.map((p) => `- [${p.title}](${SITE}${p.path}): ${p.description}`);
  const llmsSection = `\n## Pages (readable without JavaScript)\n${links.join("\n")}\n`;
  return { files, sitemap, llmsSection };
}

export { esc, SITE };
