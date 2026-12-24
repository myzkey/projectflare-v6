import type {
  AccessUser,
  AnnouncementList,
  ApiToken,
  Attachment,
  AutomationRule,
  AutomationRun,
  CreatedApiToken,
  GitHubEvent,
  GitHubRepository,
  InboxNotification,
  InboxPage,
  InstalledPlugin,
  Invitation,
  InvitationPreview,
  InvitationResult,
  MemberProfile,
  Notification,
  NotificationChannel,
  OnboardingState,
  PluginDescriptor,
  Project,
  ProjectMember,
  ProjectMetrics,
  ProjectRole,
  ProjectTaskFigures,
  SystemUpdateOverview,
  Task,
  TaskComment,
  TaskDependency,
  TaskEvent,
  TaskTimelineItem,
  ProjectExportManifest,
  Milestone,
  TaskCategory,
  ProjectExportPage,
  TaskStatusDefinition,
  WebhookEndpoint,
  WikiPage,
  WikiRevision,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "./types";

/** A failed API call. `code` is the server's error code, e.g. "forbidden" or "last_owner". */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    path: string,
    /** The rest of the error body (snake_case), e.g. the current revision on a 409. */
    readonly details: Record<string, unknown> = {},
  ) {
    super(`Request failed: ${path} (${code})`);
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ({ error?: string } & Record<string, unknown>) | null;
    const { error, ...details } = (snakeCaseKeys(body ?? {}) ?? {}) as { error?: string } & Record<string, unknown>;
    throw new ApiError(error ?? "request_failed", response.status, path, details);
  }
  if (response.status === 204) return undefined as T;
  return snakeCaseKeys(await response.json()) as T;
}

function deleteJson<T>(path: string): Promise<T> {
  return requestJson<T>(path, { method: "DELETE" });
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return requestJson<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(camelCaseKeys(body)),
  });
}

function patchJson<T>(path: string, body: unknown): Promise<T> {
  return requestJson<T>(path, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(camelCaseKeys(body)),
  });
}

async function postForm<T>(path: string, body: FormData): Promise<T> {
  return requestJson<T>(path, {
    method: "POST",
    body,
  });
}

function camelCaseKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelCaseKeys);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [toCamelCase(key), camelCaseKeys(child)]));
}

function snakeCaseKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(snakeCaseKeys);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [toSnakeCase(key), snakeCaseKeys(child)]));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
}

function toCamelCase(key: string): string {
  return key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function toSnakeCase(key: string): string {
  return key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

/** Identifies the last item already shown; the server returns items older than it. */
export type PageCursor = { createdAt: string; id: string };

function pageQuery(limit: number, before?: PageCursor | null) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) {
    params.set("before", before.createdAt);
    params.set("beforeId", before.id);
  }
  return params.toString();
}

export type Page<T> = { items: T[]; hasMore: boolean };

/**
 * Loads one page of a newest-first list. It asks for one extra item to know whether more remain.
 * Pass the last item already shown to get the page after it.
 */
export async function loadPage<T extends { id: string; created_at: string }>(
  fetchPage: (limit: number, before: PageCursor | null) => Promise<T[]>,
  pageSize: number,
  after?: T | null,
): Promise<Page<T>> {
  const items = await fetchPage(pageSize + 1, after ? { createdAt: after.created_at, id: after.id } : null);
  return { items: items.slice(0, pageSize), hasMore: items.length > pageSize };
}

export const api = {
  me: () => requestJson<AccessUser>("/api/me"),
  updateMe: (body: { name: string }) => patchJson<AccessUser>("/api/me", body),
  workspaces: () => requestJson<Workspace[]>("/api/workspaces"),
  workspace: (workspaceId: string) => requestJson<Workspace>(`/api/workspaces/${workspaceId}`),
  updateWorkspace: (workspaceId: string, body: { name: string }) =>
    patchJson<Workspace>(`/api/workspaces/${workspaceId}`, body),
  /** Open and overdue tasks of each project the caller can open; `today` is their date (YYYY-MM-DD). */
  projectTaskFigures: (workspaceId: string, today: string) =>
    requestJson<ProjectTaskFigures[]>(`/api/workspaces/${workspaceId}/task-figures?today=${encodeURIComponent(today)}`),
  /**
   * Tasks across the projects the caller can see: assignee "me" (default), "any" or a user id; status "open" or
   * "all". Without their descriptions (null): a project's own list has them.
   */
  workspaceTasks: (
    workspaceId: string,
    filter: { assignee?: string; status?: "open" | "all"; limit?: number } = {},
  ) => {
    const params = new URLSearchParams();
    if (filter.assignee) params.set("assignee", filter.assignee);
    if (filter.status) params.set("status", filter.status);
    if (filter.limit) params.set("limit", String(filter.limit));
    const query = params.size ? `?${params}` : "";
    return requestJson<{ tasks: Task[]; truncated: boolean }>(`/api/workspaces/${workspaceId}/tasks${query}`);
  },
  workspaceMembers: (workspaceId: string) => requestJson<WorkspaceMember[]>(`/api/workspaces/${workspaceId}/members`),
  workspaceMember: (workspaceId: string, userId: string) =>
    requestJson<MemberProfile>(`/api/workspaces/${workspaceId}/members/${encodeURIComponent(userId)}`),
  changeWorkspaceRole: (workspaceId: string, userId: string, role: WorkspaceRole) =>
    patchJson<WorkspaceMember>(`/api/workspaces/${workspaceId}/members/${encodeURIComponent(userId)}`, { role }),
  removeWorkspaceMember: (workspaceId: string, userId: string) =>
    deleteJson<void>(`/api/workspaces/${workspaceId}/members/${encodeURIComponent(userId)}`),
  invitations: (workspaceId: string) => requestJson<Invitation[]>(`/api/workspaces/${workspaceId}/invitations`),
  invite: (
    workspaceId: string,
    body: { email: string; role: "admin" | "member"; projectId?: string | null; projectRole?: ProjectRole | null },
  ) => postJson<InvitationResult>(`/api/workspaces/${workspaceId}/invitations`, body),
  resendInvitation: (invitationId: string) =>
    postJson<InvitationResult>(`/api/invitations/${encodeURIComponent(invitationId)}/resend`, {}),
  revokeInvitation: (invitationId: string) => deleteJson<void>(`/api/invitations/${encodeURIComponent(invitationId)}`),
  invitationPreview: (token: string) => requestJson<InvitationPreview>(`/api/invite/${encodeURIComponent(token)}`),
  acceptInvitation: (token: string) =>
    postJson<{ workspace_id: string; project_id: string | null }>(
      `/api/invite/${encodeURIComponent(token)}/accept`,
      {},
    ),
  /**
   * Changes the project's name, key, description or period; dates given as null are cleared. A new key renames
   * the keys of all its tasks.
   */
  updateProject: (
    projectId: string,
    body: {
      name?: string;
      key?: string;
      icon?: string | null;
      color?: string | null;
      description?: string;
      startsOn?: string | null;
      dueOn?: string | null;
    },
  ) => patchJson<Project>(`/api/projects/${projectId}`, body),
  projectMembers: (projectId: string) => requestJson<ProjectMember[]>(`/api/projects/${projectId}/members`),
  addProjectMember: (projectId: string, userId: string, role: ProjectRole) =>
    postJson<ProjectMember[]>(`/api/projects/${projectId}/members`, { userId, role }),
  changeProjectRole: (projectId: string, userId: string, role: ProjectRole) =>
    patchJson<ProjectMember[]>(`/api/projects/${projectId}/members/${encodeURIComponent(userId)}`, { role }),
  removeProjectMember: (projectId: string, userId: string) =>
    deleteJson<ProjectMember[]>(`/api/projects/${projectId}/members/${encodeURIComponent(userId)}`),
  projects: (workspaceId: string) => requestJson<Project[]>(`/api/workspaces/${workspaceId}/projects`),
  createProject: (workspaceId: string, body: unknown) =>
    postJson<Project>(`/api/workspaces/${workspaceId}/projects`, body),
  tasks: (projectId: string) => requestJson<Task[]>(`/api/projects/${projectId}/tasks`),
  createTask: (projectId: string, body: unknown) => postJson<Task>(`/api/projects/${projectId}/tasks`, body),
  updateTask: (taskId: string, body: unknown) => patchJson<Task>(`/api/tasks/${taskId}`, body),
  /** One change to several tasks of a project (at most 100). */
  updateTasks: (projectId: string, taskIds: string[], patch: unknown) =>
    patchJson<Task[]>(`/api/projects/${projectId}/tasks`, { taskIds, patch }),
  /** The project's milestones, by due date (undated last), with their tasks counted. */
  milestones: (projectId: string) => requestJson<Milestone[]>(`/api/projects/${projectId}/milestones`),
  createMilestone: (projectId: string, body: { name: string; dueOn: string | null }) =>
    postJson<Milestone>(`/api/projects/${projectId}/milestones`, body),
  /** Renames a milestone or changes its date (null clears it); what is left out stays. */
  updateMilestone: (projectId: string, milestoneId: string, body: { name?: string; dueOn?: string | null }) =>
    patchJson<Milestone>(`/api/projects/${projectId}/milestones/${milestoneId}`, body),
  /** Removes a milestone; its tasks stay, in no milestone. */
  deleteMilestone: (projectId: string, milestoneId: string) =>
    deleteJson<void>(`/api/projects/${projectId}/milestones/${milestoneId}`),
  /** The project's task categories, by name, with their tasks counted. */
  categories: (projectId: string) => requestJson<TaskCategory[]>(`/api/projects/${projectId}/categories`),
  createCategory: (projectId: string, body: { name: string; color?: string }) =>
    postJson<TaskCategory>(`/api/projects/${projectId}/categories`, body),
  /** Renames a category or changes its colour; what is left out stays. */
  updateCategory: (projectId: string, categoryId: string, body: { name?: string; color?: string }) =>
    patchJson<TaskCategory>(`/api/projects/${projectId}/categories/${categoryId}`, body),
  /** Removes a category; its tasks stay, in no category. */
  deleteCategory: (projectId: string, categoryId: string) =>
    deleteJson<void>(`/api/projects/${projectId}/categories/${categoryId}`),
  /** What a project export holds: format, versions, the kinds of rows and their counts. Project admins only. */
  projectExport: (projectId: string) => requestJson<ProjectExportManifest>(`/api/projects/${projectId}/export`),
  /** One page of a project export's rows of a kind. */
  projectExportRows: (projectId: string, kind: string, after: string | null, limit = 500) =>
    requestJson<ProjectExportPage>(
      `/api/projects/${projectId}/export/rows?${new URLSearchParams({ kind, limit: String(limit), ...(after ? { after } : {}) })}`,
    ),
  /** The task's comments and changes in one list, newest first: the newest `limit` of both. */
  taskTimeline: (taskId: string, limit = 30) =>
    requestJson<TaskTimelineItem[]>(`/api/tasks/${taskId}/timeline?limit=${limit}`),
  taskHistory: (taskId: string, limit = 50, before?: string | null) =>
    requestJson<TaskEvent[]>(
      `/api/tasks/${taskId}/history?${new URLSearchParams({ limit: String(limit), ...(before ? { before } : {}) })}`,
    ),
  projectMetrics: (projectId: string, days = 30) =>
    requestJson<ProjectMetrics>(`/api/projects/${projectId}/metrics?days=${days}`),
  automations: (projectId: string) => requestJson<AutomationRule[]>(`/api/projects/${projectId}/automations`),
  createAutomation: (projectId: string, body: Omit<AutomationRule, "id" | "project_id">) =>
    postJson<AutomationRule>(`/api/projects/${projectId}/automations`, body),
  updateAutomation: (projectId: string, ruleId: string, body: Omit<AutomationRule, "id" | "project_id">) =>
    patchJson<AutomationRule>(`/api/projects/${projectId}/automations/${encodeURIComponent(ruleId)}`, body),
  deleteAutomation: (projectId: string, ruleId: string) =>
    deleteJson<{ ok: true }>(`/api/projects/${projectId}/automations/${encodeURIComponent(ruleId)}`),
  automationRuns: (projectId: string, limit = 50) =>
    requestJson<AutomationRun[]>(`/api/projects/${projectId}/automation-runs?limit=${limit}`),
  taskStatuses: (projectId: string) => requestJson<TaskStatusDefinition[]>(`/api/projects/${projectId}/statuses`),
  createTaskStatus: (projectId: string, body: unknown) =>
    postJson<TaskStatusDefinition>(`/api/projects/${projectId}/statuses`, body),
  updateTaskStatus: (projectId: string, statusId: string, body: unknown) =>
    patchJson<TaskStatusDefinition>(`/api/projects/${projectId}/statuses/${encodeURIComponent(statusId)}`, body),
  projectDependencies: (projectId: string) => requestJson<TaskDependency[]>(`/api/projects/${projectId}/dependencies`),
  createDependency: (taskId: string, dependsOnTaskId: string) =>
    postJson<TaskDependency>(`/api/tasks/${taskId}/dependencies`, { dependsOnTaskId }),
  comments: (taskId: string, limit = 20, before?: PageCursor | null) =>
    requestJson<TaskComment[]>(`/api/tasks/${taskId}/comments?${pageQuery(limit, before)}`),
  createComment: (taskId: string, body: string) => postJson<TaskComment>(`/api/tasks/${taskId}/comments`, { body }),
  /** Changes the text of a comment the user wrote. */
  updateComment: (taskId: string, commentId: string, body: string) =>
    patchJson<TaskComment>(`/api/tasks/${taskId}/comments/${encodeURIComponent(commentId)}`, { body }),
  taskAttachments: (taskId: string) => requestJson<Attachment[]>(`/api/tasks/${taskId}/attachments`),
  uploadTaskAttachment: (taskId: string, body: FormData) =>
    postForm<Attachment>(`/api/tasks/${taskId}/attachments`, body),
  wikiPages: (projectId: string) => requestJson<WikiPage[]>(`/api/projects/${projectId}/wiki`),
  saveWikiPage: (projectId: string, pageId: string | null, body: unknown) =>
    pageId
      ? patchJson<WikiPage>(`/api/wiki/${pageId}`, body)
      : postJson<WikiPage>(`/api/projects/${projectId}/wiki`, body),
  /** Puts a page under another page of its project (or at the top, null), before a page there (or at the end). */
  moveWikiPage: (pageId: string, parentPageId: string | null, beforePageId: string | null = null) =>
    patchJson<WikiPage>(`/api/wiki/${pageId}/parent`, { parentPageId, beforePageId }),
  wikiRevisions: (pageId: string) => requestJson<WikiRevision[]>(`/api/wiki/${pageId}/revisions`),
  restoreWikiRevision: (pageId: string, revisionId: string, expectedRevision: number) =>
    postJson<WikiPage>(`/api/wiki/${pageId}/revisions/${encodeURIComponent(revisionId)}/restore`, {
      expected_revision: expectedRevision,
    }),
  wikiAttachments: (pageId: string) => requestJson<Attachment[]>(`/api/wiki/${pageId}/attachments`),
  uploadWikiAttachment: (pageId: string, body: FormData) =>
    postForm<Attachment>(`/api/wiki/${pageId}/attachments`, body),
  githubRepositories: (workspaceId: string) =>
    requestJson<GitHubRepository[]>(`/api/workspaces/${workspaceId}/github/repositories`),
  createGitHubRepository: (workspaceId: string, body: unknown) =>
    postJson<GitHubRepository>(`/api/workspaces/${workspaceId}/github/repositories`, body),
  githubEvents: (projectId: string) => requestJson<GitHubEvent[]>(`/api/projects/${projectId}/github/events`),
  webhookEndpoints: (projectId: string) =>
    requestJson<WebhookEndpoint[]>(`/api/projects/${projectId}/webhook-endpoints`),
  createWebhookEndpoint: (projectId: string, body: unknown) =>
    postJson<WebhookEndpoint>(`/api/projects/${projectId}/webhook-endpoints`, body),
  notificationChannels: (projectId: string) =>
    requestJson<NotificationChannel[]>(`/api/projects/${projectId}/notification-channels`),
  createNotificationChannel: (projectId: string, body: unknown) =>
    postJson<NotificationChannel>(`/api/projects/${projectId}/notification-channels`, body),
  notifications: (projectId: string, limit = 30, before?: PageCursor | null) =>
    requestJson<Notification[]>(`/api/projects/${projectId}/notifications?${pageQuery(limit, before)}`),
  /** The signed-in person's inbox in the organization, newest first; `unread` keeps only unread ones. */
  inbox: (workspaceId: string, limit = 30, before?: PageCursor | null, unread = false) =>
    requestJson<InboxPage>(
      `/api/workspaces/${workspaceId}/inbox?${pageQuery(limit, before)}${unread ? "&unread=1" : ""}`,
    ),
  /** The announcements tab: the organization's announcements and the updates of ProjectFlare. */
  announcements: (workspaceId: string) => requestJson<AnnouncementList>(`/api/workspaces/${workspaceId}/announcements`),
  /** Marks the given items read, or all of them without ids. */
  markAnnouncementsRead: (workspaceId: string, itemIds?: string[]) =>
    postJson<AnnouncementList>(`/api/workspaces/${workspaceId}/announcements/read`, itemIds ? { itemIds } : {}),
  createAnnouncement: (workspaceId: string, body: { title: string; body: string }) =>
    postJson<AnnouncementList>(`/api/workspaces/${workspaceId}/announcements`, body),
  deleteAnnouncement: (workspaceId: string, announcementId: string) =>
    deleteJson<AnnouncementList>(`/api/workspaces/${workspaceId}/announcements/${encodeURIComponent(announcementId)}`),
  inboxUnreadCount: (workspaceId: string) =>
    requestJson<{ count: number }>(`/api/workspaces/${workspaceId}/inbox/unread-count`),
  markInboxNotification: (notificationId: string, read = true) =>
    patchJson<InboxNotification>(`/api/inbox/${encodeURIComponent(notificationId)}`, { read }),
  markAllInboxRead: (workspaceId: string) =>
    postJson<{ updated: number }>(`/api/workspaces/${workspaceId}/inbox/read-all`, {}),
  /** A task by its key (PF-142), when the caller can see its project. */
  taskByKey: (workspaceId: string, key: string) =>
    requestJson<Task>(`/api/workspaces/${workspaceId}/tasks/${encodeURIComponent(key)}`),
  pluginCatalog: () => requestJson<PluginDescriptor[]>("/api/plugins/catalog"),
  installedPlugins: (workspaceId: string) => requestJson<InstalledPlugin[]>(`/api/workspaces/${workspaceId}/plugins`),
  installPlugin: (workspaceId: string, body: unknown) =>
    postJson<InstalledPlugin>(`/api/workspaces/${workspaceId}/plugins`, body),
  setPluginEnabled: (workspaceId: string, pluginId: string, enabled: boolean) =>
    patchJson<InstalledPlugin>(`/api/workspaces/${workspaceId}/plugins/${encodeURIComponent(pluginId)}`, { enabled }),
  apiTokens: (workspaceId: string) => requestJson<ApiToken[]>(`/api/workspaces/${workspaceId}/api-tokens`),
  createApiToken: (
    workspaceId: string,
    body: { name: string; access_level: "read" | "write"; project_ids: string[] | null; expires_in_days: number },
  ) => postJson<CreatedApiToken>(`/api/workspaces/${workspaceId}/api-tokens`, body),
  revokeApiToken: (tokenId: string) => deleteJson<ApiToken>(`/api/api-tokens/${encodeURIComponent(tokenId)}`),
  /** Updating the installation (admins of the organization it was set up with). */
  onboarding: (workspaceId: string) => requestJson<OnboardingState>(`/api/workspaces/${workspaceId}/onboarding`),
  completeOnboarding: (workspaceId: string) =>
    postJson<OnboardingState>(`/api/workspaces/${workspaceId}/onboarding/complete`, {}),
  dismissChecklist: (workspaceId: string) =>
    postJson<OnboardingState>(`/api/workspaces/${workspaceId}/onboarding/dismiss`, {}),
  markWelcomed: (workspaceId: string) =>
    postJson<OnboardingState>(`/api/workspaces/${workspaceId}/onboarding/welcome`, {}),
  removeSampleProject: (workspaceId: string) =>
    deleteJson<OnboardingState>(`/api/workspaces/${workspaceId}/sample-project`),
  systemUpdate: () => requestJson<SystemUpdateOverview>("/api/system/update"),
  checkSystemUpdate: () => postJson<SystemUpdateOverview>("/api/system/update/check", {}),
  requestSystemUpdate: (tag: string) => postJson<SystemUpdateOverview>("/api/system/update", { tag }),
  invokePluginRoute: (workspaceId: string, pluginId: string, routeName: string, body: unknown) =>
    postJson<unknown>(
      `/api/workspaces/${workspaceId}/plugins/${encodeURIComponent(pluginId)}/routes/${encodeURIComponent(routeName)}`,
      body,
    ),
};
