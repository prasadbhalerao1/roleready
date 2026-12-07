/**
 * @file Repository snapshot fixtures shaped like real GitHub data (trimmed).
 * Owns: representative repositories for detector, analysis and Proof Check tests.
 * Does not: describe any real user's repositories.
 * Why: detectors are judged on realistic shapes — monorepos, empty test files, malformed manifests — not toys.
 */
import type { RepoSnapshot } from "../../shared/schemas/github.ts";

/**
 * Builds a snapshot with safe defaults.
 * @param overrides - Fields to set.
 * @returns A complete RepoSnapshot.
 */
export function snapshot(overrides: Partial<RepoSnapshot> & { name: string }): RepoSnapshot {
  return {
    url: `https://github.com/student/${overrides.name}`,
    ownerLogin: "student",
    pushedAt: "2026-11-20T10:00:00Z",
    description: null,
    isFork: false,
    isArchived: false,
    languages: [],
    manifests: [],
    paths: [],
    treeTruncated: false,
    samples: [],
    commitDates: [],
    totalCommits: 0,
    pullRequests: 0,
    ...overrides,
  };
}

const files = (...entries: [string, number][]) => entries.map(([path, size]) => ({ path, size }));

export const expressPgApi = snapshot({
  name: "notes-api",
  languages: [{ name: "JavaScript", bytes: 42_000 }],
  readme:
    "# Notes API\n\nREST API built with Express and PostgreSQL. Uses Redis later.\n\n## Setup\n## Testing",
  manifests: [
    {
      path: "package.json",
      kind: "npm",
      text: JSON.stringify({
        dependencies: { express: "^4", pg: "^8", bcrypt: "^5", zod: "^3" },
        devDependencies: { jest: "^29", supertest: "^7" },
      }),
    },
  ],
  paths: files(
    ["src/app.js", 1200],
    ["src/routes/notes.js", 2100],
    ["src/middleware/auth.js", 800],
    ["tests/notes.test.js", 1900],
    [".github/workflows/ci.yml", 400],
    ["migrations/001_init.sql", 600],
    [".gitignore", 20],
  ),
  samples: [
    {
      path: "src/app.js",
      text: "const express = require('express');\nconst app = express();\napp.use(express.json());\nmodule.exports = app;",
    },
    {
      path: "src/routes/notes.js",
      text: "const router = require('express').Router();\nrouter.get('/', list);\nrouter.post('/', create);\nres.status(201).json(note);",
    },
    {
      path: "src/middleware/auth.js",
      text: "const jwt = require('jsonwebtoken');\nmodule.exports = (req, res, next) => { jwt.verify(token); next(); };",
    },
    {
      path: "tests/notes.test.js",
      text: "const request = require('supertest');\ndescribe('notes', () => { it('lists', async () => { await request(app).get('/'); }); });",
    },
    { path: ".github/workflows/ci.yml", text: "jobs:\n  test:\n    steps:\n      - run: npm test" },
    {
      path: "migrations/001_init.sql",
      text: "CREATE TABLE notes (id serial primary key, user_id int references users(id));",
    },
  ],
  commitDates: ["2026-11-01T10:00:00Z", "2026-11-02T10:00:00Z", "2026-11-05T10:00:00Z"],
  totalCommits: 3,
  pullRequests: 1,
});

export const reactSite = snapshot({
  name: "portfolio",
  languages: [
    { name: "TypeScript", bytes: 30_000 },
    { name: "CSS", bytes: 5_000 },
  ],
  manifests: [
    {
      path: "package.json",
      kind: "npm",
      text: JSON.stringify({
        dependencies: { react: "^19", "react-dom": "^19" },
        devDependencies: { typescript: "^5", vite: "^7" },
      }),
    },
  ],
  paths: files(["src/App.tsx", 3000], ["src/main.tsx", 300], ["index.html", 400]),
  samples: [{ path: "src/App.tsx", text: "export function App() { return <main>Hello</main>; }" }],
});

export const pythonRag = snapshot({
  name: "docs-rag",
  languages: [{ name: "Python", bytes: 25_000 }],
  readme: "# Docs RAG\nRetrieval augmented generation with FastAPI, Chroma and citations.",
  manifests: [
    {
      path: "requirements.txt",
      kind: "pip",
      text: "fastapi==0.115\nchromadb>=0.5\nopenai\npydantic[email]>=2\n# comment\n-r dev.txt\npytest",
    },
  ],
  paths: files(
    ["app/main.py", 1500],
    ["app/rag.py", 2500],
    ["app/ingest.py", 1800],
    ["tests/test_api.py", 900],
    ["Dockerfile", 300],
  ),
  samples: [
    {
      path: "app/main.py",
      text: "from fastapi import FastAPI\napp = FastAPI()\n@app.post('/ask')\nasync def ask(q: Query): ...",
    },
    {
      path: "app/rag.py",
      text: "docs = store.similarity_search(q, k=4)\nreturn {'answer': a, 'source_documents': docs}",
    },
    {
      path: "app/ingest.py",
      text: "splitter = RecursiveCharacterTextSplitter(chunk_size=800, chunk_overlap=100)",
    },
    {
      path: "tests/test_api.py",
      text: "from fastapi.testclient import TestClient\nclient = TestClient(app)\ndef test_ask():\n    assert client.post('/ask').status_code == 200",
    },
    { path: "Dockerfile", text: "FROM python:3.12-slim\nEXPOSE 8000" },
  ],
});

export const emptyRepo = snapshot({ name: "empty" });

export const emptyTests = snapshot({
  name: "hollow-tests",
  languages: [{ name: "JavaScript", bytes: 3_000 }],
  manifests: [
    {
      path: "package.json",
      kind: "npm",
      text: JSON.stringify({ devDependencies: { jest: "^29" } }),
    },
  ],
  paths: files(["src/index.js", 500], ["tests/a.test.js", 0], ["tests/b.test.js", 0]),
  samples: [{ path: "src/index.js", text: "console.log('hi')" }],
});

export const monorepo = snapshot({
  name: "fullstack-app",
  languages: [{ name: "TypeScript", bytes: 80_000 }],
  manifests: [
    {
      path: "package.json",
      kind: "npm",
      text: JSON.stringify({ devDependencies: { typescript: "^5" } }),
    },
    {
      path: "backend/package.json",
      kind: "npm",
      text: JSON.stringify({ dependencies: { express: "^5", ioredis: "^5", bullmq: "^5" } }),
    },
    {
      path: "frontend/package.json",
      kind: "npm",
      text: JSON.stringify({ dependencies: { react: "^19" } }),
    },
    {
      path: "ml/pyproject.toml",
      kind: "pyproject",
      text: '[project]\nname = "ml"\ndependencies = [\n  "scikit-learn>=1.5",\n  "pandas",\n]\n[tool.poetry.dependencies]\npython = "^3.12"\nxgboost = "^2"',
    },
  ],
  paths: files(
    ["backend/src/server.ts", 900],
    ["backend/src/workers/email.worker.ts", 700],
    ["frontend/src/App.tsx", 800],
  ),
  samples: [
    {
      path: "backend/src/workers/email.worker.ts",
      text: "import { Worker } from 'bullmq';\nnew Worker('email', processJob);",
    },
    {
      path: "backend/src/server.ts",
      text: "import Redis from 'ioredis';\nconst redis = new Redis();\nawait redis.get(key);",
    },
  ],
});

export const mernRealtime = snapshot({
  name: "chat-service",
  languages: [{ name: "JavaScript", bytes: 20_000 }],
  manifests: [
    {
      path: "package.json",
      kind: "npm",
      text: JSON.stringify({
        dependencies: { express: "^4", mongoose: "^8", "socket.io": "^4", kafkajs: "^2" },
      }),
    },
  ],
  paths: files(["src/server.js", 1200], ["src/models/message.js", 500]),
  samples: [
    {
      path: "src/server.js",
      text: "const io = require('socket.io')(server);\nio.on('connection', (s) => {});",
    },
    {
      path: "src/models/message.js",
      text: "const schema = new mongoose.Schema({ text: String });",
    },
  ],
});

export const malformedManifest = snapshot({
  name: "broken",
  manifests: [{ path: "package.json", kind: "npm", text: "{ not json" }],
});
