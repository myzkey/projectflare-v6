import type { ProjectFlareQueueMessage } from "@projectflare/core/ports/queue";
import type { SqlDatabase } from "../database/database";

export type Env = {
  ASSETS?: Fetcher;
  /** D1, the default database. */
  DB?: D1Database;
  /** "d1" (default) or "postgres" (through HYPERDRIVE). */
  DATABASE_DRIVER?: string;
  /** Hyperdrive in front of a PostgreSQL database, used when DATABASE_DRIVER is "postgres". */
  HYPERDRIVE?: Hyperdrive;
  /**
   * A database given from outside (tests, or another host): used instead of DB/HYPERDRIVE.
   * Set per request by `withDatabase`, so connections never outlive the request.
   */
  SQL?: SqlDatabase;
  FILES?: R2Bucket;
  PROJECTFLARE_QUEUE?: Queue<ProjectFlareQueueMessage>;
  GITHUB_WEBHOOK_SECRET?: string;
  /**
   * "access" (the default) signs users in only through Cloudflare Access and refuses requests without it.
   * "development" lets a request without Access act as a local owner, and lets webhooks skip their secrets:
   * set it only for `wrangler dev` and tests, never on a deployed Worker.
   */
  AUTH_MODE?: string;
  /** Cloudflare Access team domain (e.g. "acme.cloudflareaccess.com"); with ACCESS_AUD, Access JWTs are verified. */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Application Audience (AUD) tag of the Access application in front of this Worker. */
  ACCESS_AUD?: string;
  /**
   * "true" trusts the identity headers Cloudflare Access adds without verifying its JWT. Only for a Worker that can
   * be reached solely through Access; otherwise anyone can send the headers. Without it and without
   * ACCESS_TEAM_DOMAIN and ACCESS_AUD, nobody can sign in (the app shows how to set Access up).
   */
  ACCESS_TRUST_HEADERS?: string;
  /** The deployed version, set by the deploy script (`git describe`), shown by /api/health. */
  APP_VERSION?: string;
  /** The build id (commit), compared by scripts/cloudflare/verify.ts with what was just deployed. */
  BUILD_ID?: string;
  CF_VERSION_METADATA?: { id: string; tag?: string; timestamp?: string };
  /** The release tag deployed (set by the deploy script when it deployed a release). */
  RELEASE_TAG?: string;
  /** The full commit deployed (set by the deploy script). */
  SOURCE_COMMIT?: string;
  /**
   * The Workers Builds deploy hook of this Worker (a secret): POSTing it starts a build, which carries out an update
   * asked for in the app. Without it, updating from the app is not possible.
   */
  DEPLOY_HOOK_URL?: string;
  /** "stable" or "edge": the update channel this installation follows. */
  UPDATE_CHANNEL?: string;
  /** Cloudflare Email Service binding for invitation emails (optional). */
  EMAIL?: { send(message: EmailSendMessage): Promise<{ messageId: string }> };
  /** Sender address on a domain onboarded to Email Service, e.g. invites@example.com. */
  INVITE_FROM_EMAIL?: string;
};

type EmailAddress = string | { email: string; name?: string };

export type EmailSendMessage = {
  to: EmailAddress | EmailAddress[];
  from: EmailAddress;
  subject: string;
  html?: string;
  text?: string;
};

/** True only when the operator opted in to development behaviour (local user, webhooks without secrets). */
/** How the Worker learns who signs in: a verified Access JWT, trusted Access headers, or not set up yet. */
export function accessMode(
  env: Pick<Env, "ACCESS_TEAM_DOMAIN" | "ACCESS_AUD" | "ACCESS_TRUST_HEADERS">,
): "jwt" | "headers" | "unconfigured" {
  if (env.ACCESS_TEAM_DOMAIN?.trim() && env.ACCESS_AUD?.trim()) return "jwt";
  return env.ACCESS_TRUST_HEADERS?.trim() === "true" ? "headers" : "unconfigured";
}

export function isDevelopmentMode(env: Pick<Env, "AUTH_MODE">): boolean {
  return env.AUTH_MODE === "development";
}
