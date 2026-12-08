/**
 * @file SSRF-safe reachability check for a student's demo URL.
 * Owns: https-only, DNS resolution of every address, private/loopback/link-local/CGNAT blocking, HEAD only,
 * a 5 s budget and at most 2 redirects, each re-validated.
 * Does not: read response bodies or follow redirects to non-https or private hosts.
 * Why: SECURITY.md (SSRF) - the server must never become a proxy into internal networks or cloud metadata.
 * Residual risk: DNS can change between our lookup and the request (rebinding); the request uses HEAD,
 * no credentials and no body, and the result is a boolean, which bounds the impact.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  DEMO_CHECK_TIMEOUT_MS,
  DEMO_MAX_REDIRECTS,
  DNS_LOOKUP_TIMEOUT_MS,
} from "../config/limits.js";

/** Outcome of the demo check. */
export type DemoReachability = "reachable" | "unreachable";

/** Blocked IPv4 ranges as [network, prefix length]. */
const BLOCKED_V4: readonly [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

/**
 * IPv4 dotted quad → unsigned 32-bit integer.
 * @param ip - IPv4 address.
 * @returns Integer value.
 */
function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, part) => ((acc << 8) + Number(part)) >>> 0, 0);
}

/**
 * Whether an address is private, loopback, link-local, CGNAT, multicast or otherwise non-public.
 * @param address - IPv4 or IPv6 literal.
 * @returns True when the server must not connect to it.
 * @example isBlockedAddress("169.254.169.254") // true
 */
export function isBlockedAddress(address: string): boolean {
  const v4 = address.toLowerCase().startsWith("::ffff:") ? address.slice(7) : address;
  if (isIP(v4) === 4) {
    const value = ipv4ToInt(v4);
    return BLOCKED_V4.some(
      ([net, bits]) =>
        (value & (bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0)) >>> 0 === ipv4ToInt(net),
    );
  }
  const v6 = address.toLowerCase();
  return (
    v6 === "::" || v6 === "::1" || /^f[cd]/.test(v6) || /^fe[89ab]/.test(v6) || v6.startsWith("ff")
  );
}

/**
 * Resolves every address of a host within the DNS budget.
 * @param host - Host name.
 * @returns Resolved addresses.
 * @throws {Error} When the lookup fails or exceeds DNS_LOOKUP_TIMEOUT_MS (callers treat it as unsafe).
 */
async function lookupWithin(host: string): Promise<{ address: string }[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("DNS lookup timed out"));
    }, DNS_LOOKUP_TIMEOUT_MS);
  });
  try {
    return await Promise.race([lookup(host, { all: true, order: "verbatim" }), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Validates a URL: https, no credentials, and every resolved address public (resolved within the DNS budget).
 * @param url - Candidate URL.
 * @returns True when the server may request it.
 */
export async function isSafeTarget(url: URL): Promise<boolean> {
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  try {
    const addresses = isIP(host) ? [{ address: host }] : await lookupWithin(host);
    return addresses.length > 0 && addresses.every((a) => !isBlockedAddress(a.address));
  } catch {
    return false;
  }
}

/**
 * Parses an absolute URL or resolves a redirect location safely.
 * @param location - URL or Location header value.
 * @param base - Optional base URL for redirects.
 * @returns Parsed URL, or null when malformed.
 */
function parseUrl(location: string, base?: URL): URL | null {
  try {
    return base ? new URL(location, base) : new URL(location);
  } catch {
    return null;
  }
}

/**
 * Sends a single SSRF-checked HEAD request.
 * @param url - Candidate URL.
 * @param signal - Abort deadline.
 * @param fetchImpl - Fetch implementation.
 * @returns Response, or undefined if blocked or failed.
 */
async function safeHead(
  url: URL,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<Response | undefined> {
  if (!(await isSafeTarget(url))) return undefined;
  return fetchImpl(url, { method: "HEAD", redirect: "manual", signal }).catch(() => undefined);
}

/**
 * Sends a HEAD request to a validated URL, following at most two validated redirects.
 * @param rawUrl - Student-supplied https URL.
 * @param fetchImpl - Injectable fetch (tests).
 * @returns "reachable" for 2xx/3xx final responses, otherwise "unreachable".
 */
export async function checkDemoUrl(
  rawUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<DemoReachability> {
  let url = parseUrl(rawUrl);
  const deadline = AbortSignal.timeout(DEMO_CHECK_TIMEOUT_MS);
  for (let hop = 0; url && hop <= DEMO_MAX_REDIRECTS; hop += 1) {
    const response = await safeHead(url, deadline, fetchImpl);
    if (!response) return "unreachable";
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location)
      return response.status < 400 ? "reachable" : "unreachable";
    url = parseUrl(location, url);
  }
  return "unreachable";
}
