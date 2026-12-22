import type { UserRepository, UserUseCasePorts } from "@projectflare/core/ports/users";
import { database, hasDatabase, sqlNow } from "../database";
import type { Env } from "../../cloudflare/env";

export function createUserUseCasePorts(env: Env): UserUseCasePorts {
  return { users: createD1UserRepository(env) };
}

export function createD1UserRepository(env: Env): UserRepository {
  const db = () => {
    if (!hasDatabase(env)) throw new Error("D1 binding DB is not configured.");
    return database(env).db;
  };
  return {
    async recordSignIn(input) {
      if (!hasDatabase(env)) return input;
      const now = sqlNow();
      // The name is set when the user is created; after that it is theirs to change (Access may not send one).
      await db()
        .insertInto("users")
        .values({ id: input.id, email: input.email, name: input.name, access_group: input.group, updated_at: now })
        .onConflict((oc) =>
          oc.column("email").doUpdateSet((eb) => ({ access_group: eb.ref("excluded.access_group"), updated_at: now })),
        )
        .execute();
      // A user created earlier (seed data, older ids) keeps its id and name.
      const stored = await db()
        .selectFrom("users")
        .select(["id", "email", "name"])
        .where("email", "=", input.email)
        .executeTakeFirst();
      return stored ? { id: stored.id, email: stored.email, name: stored.name || input.name } : input;
    },
    async updateName(userId, name) {
      await db().updateTable("users").set({ name, updated_at: sqlNow() }).where("id", "=", userId).execute();
    },
  };
}
