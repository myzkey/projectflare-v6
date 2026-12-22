/**
 * Verifies the Cloudflare Access JWT (`Cf-Access-Jwt-Assertion`) so the user's email cannot be forged by a request
 * that reaches the Worker without passing through Access (for example on its workers.dev hostname).
 */
export type AccessJwtConfig = { teamDomain: string; audience: string };

export type AccessIdentity = { email: string; name: string | null; groups: string[] };

type Jwk = JsonWebKey & { kid?: string };

const keyCache = new Map<string, { keys: Map<string, CryptoKey>; fetchedAt: number }>();
const keyTtlMs = 10 * 60 * 1000;

export function accessJwtConfig(env: { ACCESS_TEAM_DOMAIN?: string; ACCESS_AUD?: string }): AccessJwtConfig | null {
  const teamDomain = env.ACCESS_TEAM_DOMAIN?.trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  const audience = env.ACCESS_AUD?.trim();
  return teamDomain && audience ? { teamDomain, audience } : null;
}

/**
 * The Access application a token says it is from: its team domain (the issuer, which must be a
 * <team>.cloudflareaccess.com) and its one audience. Not verified: pass the result to verifyAccessJwt.
 */
export function accessConfigClaimedBy(token: string | null): AccessJwtConfig | null {
  const payloadPart = token?.split(".")[1];
  const payload = payloadPart ? parseJson(payloadPart) : null;
  if (!payload || typeof payload.iss !== "string") return null;
  const teamDomain = /^https:\/\/([a-z0-9-]+\.cloudflareaccess\.com)$/i.exec(payload.iss)?.[1]?.toLowerCase();
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  const audience = audiences.length === 1 && typeof audiences[0] === "string" ? audiences[0] : null;
  return teamDomain && audience ? { teamDomain, audience } : null;
}

/** The identity in a valid token, or null when the token is missing, malformed, expired or not for this app. */
export async function verifyAccessJwt(
  token: string | null,
  config: AccessJwtConfig,
  options: { now?: number; fetcher?: typeof fetch } = {},
): Promise<AccessIdentity | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];
  const header = parseJson(headerPart);
  const payload = parseJson(payloadPart);
  if (!header || !payload || header.alg !== "RS256" || typeof header.kid !== "string") return null;

  const key = await signingKey(config.teamDomain, header.kid, options.fetcher ?? fetch);
  if (!key) return null;
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    base64UrlDecode(signaturePart),
    new TextEncoder().encode(`${headerPart}.${payloadPart}`),
  );
  if (!valid) return null;

  const nowSeconds = Math.floor((options.now ?? Date.now()) / 1000);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(config.audience)) return null;
  if (payload.iss !== `https://${config.teamDomain}`) return null;
  if (typeof payload.exp !== "number" || payload.exp < nowSeconds) return null;
  if (typeof payload.nbf === "number" && payload.nbf > nowSeconds + 60) return null;
  if (typeof payload.email !== "string" || !payload.email) return null;

  return {
    email: payload.email,
    name: typeof payload.name === "string" ? payload.name : null,
    groups: Array.isArray(payload.groups)
      ? payload.groups.filter((group): group is string => typeof group === "string")
      : [],
  };
}

async function signingKey(teamDomain: string, kid: string, fetcher: typeof fetch): Promise<CryptoKey | null> {
  const cached = keyCache.get(teamDomain);
  const fresh = cached && Date.now() - cached.fetchedAt < keyTtlMs;
  if (fresh && cached.keys.has(kid)) return cached.keys.get(kid) ?? null;

  // A key we have not seen may be a rotation: fetch the set again (at most once per call).
  const response = await fetcher(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) return cached?.keys.get(kid) ?? null;
  const body = (await response.json()) as { keys?: Jwk[] };
  const keys = new Map<string, CryptoKey>();
  for (const jwk of body.keys ?? []) {
    if (!jwk.kid || jwk.kty !== "RSA") continue;
    keys.set(
      jwk.kid,
      await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]),
    );
  }
  keyCache.set(teamDomain, { keys, fetchedAt: Date.now() });
  return keys.get(kid) ?? null;
}

/** For tests: forget fetched signing keys. */
export function clearAccessKeyCache() {
  keyCache.clear();
}

function parseJson(part: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(base64UrlDecode(part)));
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
