import type { ApiToken } from "../domain/api-token";

export type StoredApiToken = ApiToken & { token_hash: string };

export type ApiTokenRepository = {
  create(token: StoredApiToken): Promise<void>;
  listByWorkspace(workspaceId: string, userId: string | null): Promise<ApiToken[]>;
  findById(id: string): Promise<ApiToken | null>;
  findByHash(hash: string): Promise<ApiToken | null>;
  revoke(id: string, at: string): Promise<void>;
  /** Records use, at most once an hour per token so reads do not turn into writes. */
  touch(id: string, at: string): Promise<void>;
};

export type ApiTokenUseCasePorts = {
  ids: { create(): string };
  clock: { now(): string };
  secrets: { create(): string; hash(value: string): Promise<string> };
  tokens: ApiTokenRepository;
  access: {
    workspaceRole(workspaceId: string, userId: string): Promise<string | null>;
    isWorkspaceAdmin(workspaceId: string, userId: string): Promise<boolean>;
    /** The projects of the organization the user can open. */
    accessibleProjectIds(workspaceId: string, userId: string): Promise<string[]>;
  };
};
