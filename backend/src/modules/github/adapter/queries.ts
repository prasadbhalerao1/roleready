/**
 * @file GraphQL documents for the GitHub adapter, built with aliases so N repositories cost one request.
 * Owns: the owner/repo-list query, the batched repository "core" query and the batched blob query.
 * Does not: send requests or map results.
 * Why: EFFICIENCY.md — 10 repositories in ~12 requests instead of ~70. Every user-influenced value (login,
 * repo names, file expressions) is passed as a GraphQL variable, never interpolated into the document.
 */

/** Root manifests read in the core query; nested ones are fetched in the blob batch (monorepos). */
export const ROOT_FILES = {
  readme: "README.md",
  readmeLower: "readme.md",
  npm: "package.json",
  pip: "requirements.txt",
  pyproject: "pyproject.toml",
  maven: "pom.xml",
  go: "go.mod",
} as const;

/** Repositories listed for the picker (most recently pushed, owner's own, no forks). */
export const LIST_QUERY = `query RepoList($login: String!) {
  repositoryOwner(login: $login) {
    __typename
    ... on User {
      avatarUrl
      repositories(first: 30, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false, orderBy: {field: PUSHED_AT, direction: DESC}) {
        nodes { name pushedAt description isArchived diskUsage primaryLanguage { name } }
      }
    }
  }
}`;

const BLOB = "... on Blob { text byteSize isBinary }";

/** Fields fetched for every analysed repository. */
const CORE_FIELDS = `name url pushedAt description isFork isArchived owner { login }
  languages(first: 8, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name } } }
  ${Object.entries(ROOT_FILES)
    .map(([alias, file]) => `${alias}: object(expression: "HEAD:${file}") { ${BLOB} }`)
    .join("\n  ")}
  defaultBranchRef { target { ... on Commit { oid history(first: 50) { totalCount nodes { committedDate } } } } }
  pullRequests { totalCount }`;

/**
 * Builds the batched core query for `count` repositories (aliases r0..rN, variables $n0..$nN).
 * @param count - Number of repositories (1–10).
 * @returns GraphQL document.
 */
export function coreQuery(count: number): string {
  const vars = Array.from({ length: count }, (_, i) => `$n${i}: String!`).join(", ");
  const fields = Array.from(
    { length: count },
    (_, i) => `r${i}: repository(owner: $owner, name: $n${i}) { ${CORE_FIELDS} }`,
  );
  return `query Core($owner: String!, ${vars}) {\n${fields.join("\n")}\n}`;
}

/**
 * Builds the batched blob query: per repository alias `rI`, per file alias `fJ` (variables $nI, $eI_J).
 * @param filesPerRepo - Number of file expressions for each repository, in order.
 * @returns GraphQL document.
 */
export function blobQuery(filesPerRepo: readonly number[]): string {
  const vars: string[] = ["$owner: String!"];
  const repos = filesPerRepo.map((files, i) => {
    vars.push(`$n${i}: String!`);
    const blobs = Array.from({ length: files }, (_, j) => {
      vars.push(`$e${i}_${j}: String!`);
      return `f${j}: object(expression: $e${i}_${j}) { ${BLOB} }`;
    });
    return `r${i}: repository(owner: $owner, name: $n${i}) { ${blobs.join(" ")} }`;
  });
  return `query Blobs(${vars.join(", ")}) {\n${repos.join("\n")}\n}`;
}
