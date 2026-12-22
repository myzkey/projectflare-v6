export type AuditSource = "ui" | "api" | "mcp" | "webhook" | "automation";
export type AuditActorType = "user" | "token" | "system" | "automation";

export type AuditEntry = {
  workspaceId: string | null;
  projectId?: string | null;
  actorUserId: string | null;
  actorType: AuditActorType;
  tokenId?: string | null;
  source: AuditSource;
  operationId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  toolName?: string | null;
  outcome: "success" | "failure";
  metadata?: Record<string, unknown> | null;
};

export type AuditLog = {
  record(entry: AuditEntry): Promise<void>;
};
