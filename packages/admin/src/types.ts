export type WorkspaceRole = "owner" | "admin" | "member";
export type ProjectRole = "admin" | "editor" | "viewer";

export type AccessUser = {
  id: string;
  email: string;
  name: string;
  group: string | null;
  /** The organizations the user belongs to; empty until someone invites them. */
  workspaces?: { id: string; role: WorkspaceRole }[];
};

export type Workspace = {
  id: string;
  name: string;
  /** The signed-in user's role in this organization. */
  my_role?: WorkspaceRole | null;
};

export type WorkspaceMember = {
  user_id: string;
  email: string;
  name: string | null;
  role: WorkspaceRole;
  created_at: string;
};

/** One person of the organization: their role, and the projects they are in (among those the viewer can see). */
export type MemberProfile = {
  member: WorkspaceMember;
  projects: {
    project_id: string;
    name: string;
    slug: string;
    role: ProjectRole;
    /** An organization admin, so an admin of every project. */
    via_workspace: boolean;
    open_task_count: number;
  }[];
};

export type ProjectMember = {
  user_id: string;
  email: string;
  name: string | null;
  role: ProjectRole;
  workspace_role: WorkspaceRole;
  created_at: string;
};

export type Invitation = {
  id: string;
  workspace_id: string;
  workspace_name?: string;
  email: string;
  role: "admin" | "member";
  project_id: string | null;
  project_name?: string | null;
  project_role: ProjectRole | null;
  invited_by_name?: string | null;
  expires_at: string;
  created_at: string;
};

export type InvitationResult = {
  /** "added": the person was already in the organization and joined the project directly. */
  status: "invited" | "added";
  invitation: Invitation | null;
  /** The link to share by hand when the email was not sent. */
  invite_url: string | null;
  email_sent: boolean;
};

export type InvitationPreview = Pick<
  Invitation,
  | "workspace_name"
  | "project_name"
  | "email"
  | "role"
  | "project_role"
  | "invited_by_name"
  | "expires_at"
  | "project_id"
> & {
  /** The signed-in user already joined with this invitation (signing in accepts it). */
  joined: boolean;
};

export type Project = {
  id: string;
  workspace_id: string;
  workspace_name?: string;
  name: string;
  /** The project's name in URLs (/projects/:slug). */
  slug: string;
  /** The start of its tasks' keys (PF-142): 2–6 uppercase letters or digits, unique in the organization. */
  key?: string | null;
  /** One emoji that marks the project, or null. */
  icon?: string | null;
  /** blue, teal, violet, amber, rose or green; null: the colour that follows from its id. */
  color?: string | null;
  description: string | null;
  status: string;
  starts_on: string | null;
  due_on: string | null;
  github_repository_url: string | null;
  /** The signed-in user's role in this project (organization admins are admins everywhere). */
  my_role?: ProjectRole | null;
};

export type TaskStatus = string;
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type TaskStatusDefinition = {
  id: string;
  project_id: string;
  name: string;
  color: string;
  position: number;
  is_done: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
};

export type Task = {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  status_name?: string | null;
  status_color?: string | null;
  status_position?: number | null;
  status_is_done?: number | null;
  status_is_archived?: number | null;
  priority: TaskPriority;
  assignee_user_id: string | null;
  assignee_name?: string | null;
  parent_task_id: string | null;
  category_id: string | null;
  category_name?: string | null;
  category_color?: string | null;
  milestone_id: string | null;
  milestone_name?: string | null;
  milestone_due_on?: string | null;
  tags: string[];
  starts_on: string | null;
  due_on: string | null;
  progress: number;
  source: string | null;
  github_issue_url?: string | null;
  completed_at?: string | null;
  created_at?: string;
  updated_at?: string;
  /** Its number within the project. */
  number?: number | null;
  /** How people refer to it: the project's key and its number, e.g. "PF-142". */
  task_key?: string | null;
};

export type TaskDependency = {
  task_id: string;
  depends_on_task_id: string;
  task_title?: string;
  depends_on_title?: string;
};

export type TaskComment = {
  id: string;
  task_id: string;
  /** Who wrote it; null for comments brought in from elsewhere (e.g. GitHub) or by a removed user. */
  author_user_id?: string | null;
  author_name?: string | null;
  body: string;
  created_at: string;
  /** Differs from created_at once the comment has been edited. */
  updated_at?: string;
};

export type Attachment = {
  id: string;
  workspace_id: string;
  project_id: string;
  object_key: string;
  filename: string;
  content_type: string;
  byte_size: number;
  attachable_type: "task" | "wiki_page";
  attachable_id: string;
  created_by_user_id: string | null;
  created_at: string;
  url: string;
  markdown: string;
};

export type WikiPage = {
  id: string;
  project_id: string;
  /** The page it sits under in the wiki's tree; null at the top. */
  parent_page_id?: string | null;
  title: string;
  slug: string;
  body_markdown: string;
  updated_at: string;
  /** Sent back as expected_revision when saving, so a newer edit is never overwritten. */
  revision?: number;
  /** Its place among the pages under the same parent (the list comes in this order). */
  position?: number;
};

export type WikiRevision = {
  id: string;
  wiki_page_id: string;
  author_name?: string | null;
  created_at: string;
  body_markdown?: string;
  title?: string | null;
  revision_number?: number | null;
  restored_from_revision_id?: string | null;
};

export type GitHubRepository = {
  id: string;
  project_id: string | null;
  owner: string;
  name: string;
  repository_url: string;
};

export type GitHubEvent = {
  id: string;
  event_type: string;
  status: string;
  created_at: string;
};

export type WebhookEndpoint = {
  id: string;
  name: string;
  endpoint_url?: string;
  token?: string;
};

export type NotificationChannel = {
  id: string;
  name: string;
  channel_type: string;
  target_url: string;
};

export type Notification = {
  id: string;
  title: string;
  body: string;
  source: string;
  read_at: string | null;
  created_at: string;
};

/** Something in the signed-in person's inbox: a task assigned to them, a comment on it, or a mention. */
export type InboxNotification = {
  id: string;
  workspace_id: string;
  kind: "assigned" | "commented" | "mentioned";
  project_id: string;
  project_name: string | null;
  project_slug: string | null;
  task_id: string;
  task_title: string | null;
  /** PF-142; null while the project has no key. */
  task_key: string | null;
  comment_id: string | null;
  /** Who did it; null for an automation. */
  actor_user_id: string | null;
  actor_name: string | null;
  /** The start of the comment ("commented", "mentioned"). */
  excerpt: string | null;
  read_at: string | null;
  created_at: string;
};

export type InboxPage = { items: InboxNotification[]; unread_count: number; has_more: boolean };

export type PluginCapability =
  | "tasks:read"
  | "tasks:write"
  | "projects:read"
  | "notifications:write"
  | "webhooks:receive"
  | "network:request"
  | "storage:kv"
  | "hooks.lifecycle:register"
  | "hooks.tasks:register"
  | "routes:register";

export type PluginDescriptor = {
  id: string;
  name: string;
  version: string;
  description: string;
  author?: string;
  entrypoint: string;
  capabilities: PluginCapability[];
  hooks?: string[];
  routes?: Array<{
    name: string;
    method: "GET" | "POST";
    description: string;
  }>;
  storage?: Array<{
    name: string;
    indexes?: string[];
  }>;
};

export type InstalledPlugin = {
  workspace_id: string;
  plugin_id: string;
  version: string;
  enabled: number;
  capabilities_json: string;
  settings_json: string | null;
  installed_at: string;
  updated_at: string;
  descriptor: PluginDescriptor | null;
};

/** A token for the Remote MCP endpoint. The secret itself is returned once, when it is created. */
export type ApiToken = {
  id: string;
  workspace_id: string;
  user_id: string;
  name: string;
  token_prefix: string;
  access_level: "read" | "write";
  project_ids: string[] | null;
  expires_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
};

export type CreatedApiToken = { token: string; api_token: ApiToken };

/** One recorded change of a task field ("created" for the creation). */
/** A point the project works toward, with its due date (YYYY-MM-DD or null) and how far its tasks are. */
export type Milestone = {
  id: string;
  project_id: string;
  name: string;
  due_on: string | null;
  task_count?: number;
  done_count?: number;
};

/** A kind of work in a project (design, build, docs), with its colour and how many tasks are in it. */
export type TaskCategory = {
  id: string;
  project_id: string;
  name: string;
  color: string;
  task_count?: number;
};

/** What a project export holds (`GET /api/projects/:projectId/export`). */
export type ProjectExportManifest = {
  format: string;
  format_version: number;
  app_version: string;
  schema_migration: string | null;
  exported_at: string;
  project_id: string;
  kinds: string[];
  counts: Record<string, number>;
};

/** One page of an export's rows of a kind; `next` is where the following page starts (null at the end). */
export type ProjectExportPage = { rows: Array<Record<string, unknown>>; next: string | null };

/** One entry of a task's timeline: a comment, or one recorded change. `at` is an ISO time. */
export type TaskTimelineItem =
  | { kind: "comment"; at: string; comment: TaskComment }
  | { kind: "event"; at: string; event: TaskEvent };

export type TaskEvent = {
  id: string;
  task_id: string;
  project_id: string;
  field: string;
  old_value: unknown;
  new_value: unknown;
  actor_user_id: string | null;
  actor_name?: string | null;
  actor_type: "user" | "token" | "system" | "automation";
  source: "ui" | "api" | "mcp" | "webhook" | "automation" | "import";
  operation_id: string;
  automation_depth: number;
  occurred_at: string;
};

export type ProjectMetrics = {
  days: number;
  since: string;
  completed_count: number;
  median_lead_time_hours: number | null;
  median_cycle_time_hours: number | null;
  rework_count: number;
  hours_in_status: Record<string, number>;
  throughput: { date: string; completed: number }[];
};

export type AutomationTrigger =
  | { type: "task.created" }
  | { type: "task.status_changed"; from?: string; to?: string }
  | { type: "task.field_changed"; field: string }
  | { type: "task.overdue" };

export type AutomationCondition = {
  field: "status" | "priority" | "assignee_user_id" | "category_id" | "milestone_id" | "tags" | "due_on";
  op: "eq" | "neq" | "in" | "empty" | "not_empty" | "contains";
  value?: string | string[] | null;
};

export type AutomationAction =
  | { type: "set_status"; status: string }
  | { type: "assign"; user_id: string | null }
  | { type: "set_priority"; priority: string }
  | { type: "set_due"; in_days: number }
  | { type: "notify"; title: string; body: string }
  | { type: "webhook"; url: string };

export type AutomationRule = {
  id: string;
  project_id: string;
  name: string;
  enabled: boolean;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  cascade: boolean;
};

export type AutomationRun = {
  id: string;
  rule_id: string;
  rule_name: string;
  task_id: string | null;
  trigger_key: string;
  status: "running" | "succeeded" | "failed" | "skipped";
  attempts: number;
  error: string | null;
  started_at: string;
  finished_at: string | null;
};

export type SystemUpdateStatus = "requested" | "building" | "deployed" | "failed";

export type SystemUpdate = {
  id: string;
  tag: string;
  commit_sha: string;
  from_build: string | null;
  status: SystemUpdateStatus;
  requested_by_user_id: string | null;
  hook_build_uuid: string | null;
  build_uuid: string | null;
  error: string | null;
  requested_at: string;
  started_at: string | null;
  finished_at: string | null;
};

export type SystemDeployment = {
  id: string;
  tag: string | null;
  commit_sha: string;
  version_id: string | null;
  source: "update" | "push";
  update_id: string | null;
  build_uuid: string | null;
  deployed_at: string;
};

export type Release = {
  tag: string;
  commit_sha: string;
  name: string | null;
  notes: string | null;
  url: string | null;
  published_at: string | null;
};

/** GET /api/system/update: what runs, the latest release, and the update in progress. */
export type SystemUpdateOverview = {
  running: { version: string; build: string | null; tag: string | null; commit_sha: string | null };
  latest: Release | null;
  checked_at: string | null;
  check_error: string | null;
  update_available: boolean;
  hook_configured: boolean;
  active: SystemUpdate | null;
  updates: SystemUpdate[];
  deployments: SystemDeployment[];
};

/** Where the organization and the signed-in member are in the first-run setup. */
export type OnboardingState = {
  /** The first owner went through the walk-through (or the organization was already in use). */
  onboarded: boolean;
  checklist_dismissed: boolean;
  /** The signed-in member saw the welcome. */
  welcomed: boolean;
  /** The sample project, while the organization still has it. */
  sample_project_id: string | null;
  steps: {
    project: boolean;
    invite: boolean;
    /** Null outside the installation's own organization, or for someone who cannot run updates. */
    updates: boolean | null;
  };
};

/** One item of the announcements tab (docs/announcements.md). */
export type AnnouncementItem = {
  /** An announcement's id; "release:<tag>" or "release-available:<tag>" for the updates of ProjectFlare. */
  id: string;
  kind: "announcement" | "release" | "releaseAvailable";
  /** The announcement's title, or the release's tag. */
  title: string;
  /** Markdown. */
  body: string;
  author_name: string | null;
  created_at: string;
  read: boolean;
  url: string | null;
};

export type AnnouncementList = { items: AnnouncementItem[]; unread_count: number };

/** A project's open tasks, counted: how many, and how many are past their due date. */
export type ProjectTaskFigures = { project_id: string; open: number; overdue: number };
