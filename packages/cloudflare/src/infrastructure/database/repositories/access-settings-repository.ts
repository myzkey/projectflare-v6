import type { AccessJwtConfig } from "../../cloudflare/identity/access-jwt";
import type { Env } from "../../cloudflare/env";
import { database, hasDatabase, sqlNow } from "../database";

/** The Access application learned from the first sign-in, or null (also without a database). */
export async function findLearnedAccessConfig(env: Env): Promise<AccessJwtConfig | null> {
  if (!hasDatabase(env)) return null;
  const row = await database(env)
    .db.selectFrom("access_settings")
    .select(["team_domain", "audience"])
    .where("id", "=", "default")
    .executeTakeFirst();
  return row ? { teamDomain: row.team_domain, audience: row.audience } : null;
}

/**
 * Records the Access application, unless one is recorded already (two first sign-ins at once: the first write wins).
 * Returns what is recorded afterwards.
 */
export async function learnAccessConfig(
  env: Env,
  config: AccessJwtConfig,
  email: string,
): Promise<AccessJwtConfig | null> {
  await database(env)
    .db.insertInto("access_settings")
    .values({
      id: "default",
      team_domain: config.teamDomain,
      audience: config.audience,
      learned_by_email: email,
      learned_at: sqlNow(),
    })
    .onConflict((oc) => oc.column("id").doNothing())
    .execute();
  return findLearnedAccessConfig(env);
}
