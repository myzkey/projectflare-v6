import { admitSignedInUserUseCase } from "@projectflare/core/application/usecases/manage-members";
import { createMemberUseCasePorts } from "../../database/repositories/member-repository";
import { createD1UserRepository } from "../../database/repositories/user-repository";
import { ApplicationError } from "@projectflare/core/domain/errors";
import { database, hasDatabase } from "../../database/database";
import { accessMode, type Env, isDevelopmentMode } from "../env";
import { accessJwtConfig, verifyAccessJwt } from "./access-jwt";
import { stableId } from "../ids";

export type AccessUser = {
  id: string;
  email: string;
  name: string;
  group: string | null;
};

/** The organization a fresh installation's first user owns (created by the first migration). */
export const bootstrapWorkspaceId = "ws_demo";

/**
 * The signed-in user, from Cloudflare Access. When ACCESS_TEAM_DOMAIN and ACCESS_AUD are set, the Access JWT is
 * verified and is the only source of the identity. The headers Access adds are trusted only when
 * ACCESS_TRUST_HEADERS is "true": a freshly deployed Worker is reachable without Access, where anyone could send them.
 * A request without an identity is refused (401; "access_not_configured" while neither is set), unless AUTH_MODE is
 * "development": then it is a local user who owns the demo organization. Signing in also accepts the open invitations
 * for the user's email.
 */
export function getOrCreateAccessUser(request: Request, env: Env): Promise<AccessUser> {
  // Handlers ask again for the user the router already resolved: sign in once per request.
  let user = resolved.get(request);
  if (!user) {
    user = signIn(request, env);
    resolved.set(request, user);
  }
  return user;
}

const resolved = new WeakMap<Request, Promise<AccessUser>>();

type Identity = { email: string; name: string | null; group: string | null };

/** Who Cloudflare Access says made the request, or null. */
export async function accessIdentity(request: Request, env: Env): Promise<Identity | null> {
  const config = accessJwtConfig(env);
  if (config) {
    const verified = await verifyAccessJwt(request.headers.get("Cf-Access-Jwt-Assertion"), config);
    return verified ? { email: verified.email, name: verified.name, group: verified.groups[0] ?? null } : null;
  }
  if (accessMode(env) !== "headers") return null;
  const email = request.headers.get("CF-Access-Authenticated-User-Email")?.trim();
  if (!email) return null;
  return {
    email,
    name: request.headers.get("CF-Access-Authenticated-User-Name"),
    group: request.headers.get("Cf-Access-Groups")?.split(",")[0]?.trim() || null,
  };
}

async function signIn(request: Request, env: Env): Promise<AccessUser> {
  const identity = await accessIdentity(request, env);
  // Never fall back to the local user on a deployed Worker: that would make everyone an owner.
  if (!identity && !isDevelopmentMode(env)) {
    throw new ApplicationError(accessMode(env) === "unconfigured" ? "access_not_configured" : "unauthenticated", 401);
  }
  const accessEmail = identity?.email ?? null;
  const email = accessEmail ?? "local@example.com";
  const fallbackName = identity?.name ?? email.split("@")[0] ?? email;
  const group = identity?.group ?? null;
  if (!hasDatabase(env)) return { id: stableId("usr", email), email, name: fallbackName, group };

  const stored = await createD1UserRepository(env).recordSignIn({
    id: stableId("usr", email),
    email,
    name: fallbackName,
    group,
  });
  const user = { ...stored, group };

  if (!accessEmail) {
    await database(env)
      .db.insertInto("workspace_members")
      .values({ workspace_id: bootstrapWorkspaceId, user_id: user.id, role: "owner" })
      .onConflict((oc) => oc.columns(["workspace_id", "user_id"]).doNothing())
      .execute();
    return user;
  }

  await admitSignedInUserUseCase(user, bootstrapWorkspaceId, createMemberUseCasePorts(env));
  return user;
}
