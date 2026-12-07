/**
 * @file Deterministic topological sort (Kahn's algorithm) with a tie-break comparator.
 * Owns: ordering nodes so every prerequisite comes before its dependents, and cycle detection.
 * Does not: know about skills, priorities or roles.
 * Why: "a skill is never recommended before what it depends on" must hold by construction, in O(V + E).
 */

/** Thrown when the graph contains a cycle (the data integrity test prevents this in production data). */
export class CycleError extends Error {
  /**
   * @param remaining - Nodes that could not be ordered.
   */
  constructor(readonly remaining: readonly string[]) {
    super(`Prerequisite cycle among: ${remaining.join(", ")}`);
    this.name = "CycleError";
  }
}

/** Adjacency and in-degree of one node. */
interface GraphNode {
  indegree: number;
  dependents: string[];
}

/**
 * Builds the adjacency map, ignoring edges that touch unknown nodes.
 * @param nodes - Node ids.
 * @param edges - `[prerequisite, dependent]` pairs.
 * @returns Node id → in-degree and dependents.
 */
function buildGraph(
  nodes: readonly string[],
  edges: readonly (readonly [string, string])[],
): Map<string, GraphNode> {
  const graph = new Map<string, GraphNode>(nodes.map((n) => [n, { indegree: 0, dependents: [] }]));
  for (const [before, after] of edges) {
    const from = graph.get(before);
    const to = graph.get(after);
    if (!from || !to) continue;
    from.dependents.push(after);
    to.indegree += 1;
  }
  return graph;
}

/**
 * Orders nodes so that for every edge `[before, after]`, `before` comes first.
 * Among nodes that are ready at the same time, `compare` decides (stable and deterministic).
 * @param nodes - Node ids.
 * @param edges - `[prerequisite, dependent]` pairs; edges touching unknown nodes are ignored.
 * @param compare - Tie-break comparator (negative = first argument goes first).
 * @returns Ordered node ids.
 * @throws {CycleError} When a cycle prevents a complete order.
 * @example topoSort(["b", "a"], [["a", "b"]], (x, y) => x.localeCompare(y)) // ["a", "b"]
 */
export function topoSort(
  nodes: readonly string[],
  edges: readonly (readonly [string, string])[],
  compare: (a: string, b: string) => number,
): string[] {
  const graph = buildGraph(nodes, edges);
  const ready = nodes.filter((n) => graph.get(n)?.indegree === 0).sort(compare);
  const order: string[] = [];
  for (let next = ready.shift(); next !== undefined; next = ready.shift()) {
    order.push(next);
    for (const dependent of graph.get(next)?.dependents ?? []) {
      const node = graph.get(dependent);
      if (node && (node.indegree -= 1) === 0) ready.push(dependent);
    }
    ready.sort(compare);
  }
  if (order.length !== nodes.length) throw new CycleError(nodes.filter((n) => !order.includes(n)));
  return order;
}
