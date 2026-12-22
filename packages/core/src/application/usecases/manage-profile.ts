import { ApplicationError } from "../../domain/errors";
import type { UserUseCasePorts } from "../../ports/users";

export const maxNameLength = 80;

/** Renames the signed-in user. The email comes from Cloudflare Access and cannot be changed here. */
export async function updateProfileUseCase(
  userId: string,
  input: { name?: unknown },
  ports: UserUseCasePorts,
): Promise<{ name: string }> {
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > maxNameLength) throw new ApplicationError("invalid_name", 400);
  await ports.users.updateName(userId, name);
  return { name };
}
