import { describe, expect, it, vi } from "vitest";
import { updateProfileUseCase } from "../packages/core/src/application/usecases/manage-profile";
import type { UserUseCasePorts } from "../packages/core/src/ports/users";

function createPorts() {
  const updateName = vi.fn(async () => undefined);
  const ports: UserUseCasePorts = { users: { recordSignIn: async (input) => input, updateName } };
  return { ports, updateName };
}

describe("profile", () => {
  it("renames the user, tidying the spaces", async () => {
    const { ports, updateName } = createPorts();
    await expect(updateProfileUseCase("usr_1", { name: "  Ada   Lovelace " }, ports)).resolves.toEqual({
      name: "Ada Lovelace",
    });
    expect(updateName).toHaveBeenCalledWith("usr_1", "Ada Lovelace");
  });

  it("refuses an empty, overlong or missing name", async () => {
    const { ports, updateName } = createPorts();
    for (const name of ["   ", "x".repeat(81), undefined, 42]) {
      await expect(updateProfileUseCase("usr_1", { name }, ports)).rejects.toMatchObject({
        code: "invalid_name",
        status: 400,
      });
    }
    expect(updateName).not.toHaveBeenCalled();
  });
});
