/**
 * Demo data for local development: an organization with people in every role, three projects,
 * tasks spread around today, comments, wiki pages and pending invitations.
 *
 * Every statement is INSERT OR IGNORE, so seeding twice changes nothing and never overwrites edits.
 * Use `pnpm db:reset:local` for a fresh copy.
 */
import { createHash } from "node:crypto";
import { commentExcerpt, commentRecipients } from "../../packages/core/src/domain/inbox.ts";

/** Same as the Worker's stableId: a signed-in Access email maps to the seeded user. */
export function stableId(prefix: string, value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(31, hash) + value.charCodeAt(index);
  }
  return `${prefix}_${Math.abs(hash).toString(36)}`;
}

/** Open /invite/<token> locally to try accepting an invitation (sign in as the invited email). */
export const seedInvitationToken = "pfi_seed_demo_invitation";

type Person = { email: string; name: string; workspaceRole: "owner" | "admin" | "member" };

export const seedPeople = [
  // The local development user (no Access headers) is the owner.
  { email: "local@example.com", name: "local", workspaceRole: "owner" },
  { email: "sato@example.com", name: "佐藤 美咲", workspaceRole: "admin" },
  { email: "suzuki@example.com", name: "鈴木 健太", workspaceRole: "member" },
  { email: "takahashi@example.com", name: "高橋 結衣", workspaceRole: "member" },
  { email: "tanaka@example.com", name: "田中 翔", workspaceRole: "member" },
  { email: "ito@example.com", name: "伊藤 さくら", workspaceRole: "member" },
  { email: "pm@projectflare.local", name: "Project Manager", workspaceRole: "member" },
  { email: "engineer@projectflare.local", name: "Platform Engineer", workspaceRole: "member" },
] as const satisfies readonly Person[];

type Email = (typeof seedPeople)[number]["email"];

/** The first migration created these two with fixed ids; keep them so existing tasks stay assigned. */
const fixedUserIds: Partial<Record<Email, string>> = {
  "pm@projectflare.local": "usr_pm",
  "engineer@projectflare.local": "usr_engineer",
};

export function userId(email: Email) {
  return fixedUserIds[email] ?? stableId("usr", email);
}

type ProjectRole = "admin" | "editor" | "viewer";

type SeedTask = {
  key: string;
  title: string;
  description?: string;
  status: "todo" | "in_progress" | "review" | "done";
  priority: "low" | "medium" | "high" | "urgent";
  assignee?: Email;
  category?: string;
  milestone?: string;
  /** Days from today. */
  start?: number;
  due?: number;
  progress?: number;
  parent?: string;
  tags?: string[];
  dependsOn?: string[];
  comments?: { by: Email; body: string; daysAgo: number }[];
};

type SeedProject = {
  id: string;
  /** The project's name in URLs. */
  slug: string;
  /** The start of its tasks' keys (CNM-12). */
  key: string;
  name: string;
  description: string;
  /** Days from today. */
  start: number;
  due: number;
  members: Partial<Record<Email, ProjectRole>>;
  categories: { key: string; name: string; color: string }[];
  milestones: { key: string; name: string; due: number }[];
  tasks: SeedTask[];
  wiki: { slug: string; title: string; body: string; by: Email }[];
  notifications: { title: string; body: string; daysAgo: number }[];
};

const projects: SeedProject[] = [
  {
    // Created by the first migration; the seed adds members, more tasks and pages.
    id: "prj_launch",
    slug: "cloudflare-mvp",
    key: "CNM",
    name: "Cloudflare Native MVP",
    description: "A first usable slice: tasks, gantt, wiki, webhooks, and Access-backed users.",
    start: -30,
    due: 30,
    members: {
      "pm@projectflare.local": "admin",
      "engineer@projectflare.local": "editor",
      "suzuki@example.com": "editor",
      "ito@example.com": "viewer",
    },
    categories: [],
    milestones: [],
    tasks: [
      {
        key: "access-roles",
        title: "Enforce organization and project roles",
        description: "Every API route declares the role it needs; viewers can only read.",
        status: "review",
        priority: "high",
        assignee: "engineer@projectflare.local",
        start: -6,
        due: 2,
        progress: 80,
        tags: ["security"],
        comments: [
          {
            by: "pm@projectflare.local",
            body: "閲覧者でログインして、編集ボタンが出ないことを確認しました。",
            daysAgo: 1,
          },
          {
            by: "engineer@projectflare.local",
            body: "Thanks @Project Manager! I also added a test that fails when a route has no rule. @local FYI",
            daysAgo: 0,
          },
        ],
      },
      {
        key: "invite-email",
        title: "Send invitation emails",
        description: "Use Cloudflare Email Service; show the link when email is not configured.",
        status: "in_progress",
        priority: "medium",
        assignee: "suzuki@example.com",
        start: -3,
        due: 5,
        progress: 40,
        dependsOn: ["access-roles"],
      },
    ],
    wiki: [
      {
        slug: "roles",
        title: "Roles and permissions",
        by: "pm@projectflare.local",
        body: "# Roles and permissions\n\n| Role | Can |\n| --- | --- |\n| Admin | Members, statuses, integrations |\n| Editor | Tasks, comments, wiki |\n| Viewer | Read only |\n",
      },
    ],
    notifications: [],
  },
  {
    id: "prj_website",
    slug: "corporate-site",
    key: "WEB",
    name: "コーポレートサイト刷新",
    description: "採用ページとお知らせを中心に、サイト全体のデザインと CMS を作り直す。",
    start: -21,
    due: 45,
    members: {
      "takahashi@example.com": "admin",
      "tanaka@example.com": "editor",
      "suzuki@example.com": "editor",
      "ito@example.com": "viewer",
    },
    categories: [
      { key: "design", name: "デザイン", color: "#db2777" },
      { key: "dev", name: "実装", color: "#2563eb" },
      { key: "content", name: "コンテンツ", color: "#16a34a" },
    ],
    milestones: [
      { key: "design", name: "デザイン確定", due: 7 },
      { key: "launch", name: "公開", due: 45 },
    ],
    tasks: [
      {
        key: "research",
        title: "競合サイトの調査",
        description: "同業 5 社のサイト構成と採用ページの導線を比較する。",
        status: "done",
        priority: "medium",
        assignee: "takahashi@example.com",
        category: "design",
        milestone: "design",
        start: -21,
        due: -14,
        progress: 100,
        tags: ["調査"],
      },
      {
        key: "sitemap",
        title: "サイトマップとワイヤーフレーム",
        status: "done",
        priority: "high",
        assignee: "takahashi@example.com",
        category: "design",
        milestone: "design",
        start: -14,
        due: -5,
        progress: 100,
        dependsOn: ["research"],
        comments: [
          { by: "sato@example.com", body: "採用ページはトップから 1 クリックで行けるようにしたいです。", daysAgo: 9 },
        ],
      },
      {
        key: "visual",
        title: "ビジュアルデザイン",
        description: "トップ・下層・採用の 3 テンプレートを作る。",
        status: "review",
        priority: "high",
        assignee: "takahashi@example.com",
        category: "design",
        milestone: "design",
        start: -5,
        due: 7,
        progress: 70,
        dependsOn: ["sitemap"],
        comments: [
          { by: "tanaka@example.com", body: "スマホ版のヘッダーだけ先にもらえると実装を始められます。", daysAgo: 2 },
          { by: "takahashi@example.com", body: "@local Figma に置きました。確認お願いします。", daysAgo: 1 },
        ],
      },
      {
        key: "cms",
        title: "CMS の選定",
        status: "in_progress",
        priority: "medium",
        assignee: "tanaka@example.com",
        category: "dev",
        start: -4,
        due: 3,
        progress: 50,
        tags: ["技術選定"],
      },
      {
        key: "frontend",
        title: "フロントエンド実装",
        status: "todo",
        priority: "high",
        assignee: "tanaka@example.com",
        category: "dev",
        milestone: "launch",
        start: 8,
        due: 35,
        dependsOn: ["visual", "cms"],
      },
      {
        key: "frontend-top",
        title: "トップページ",
        status: "todo",
        priority: "medium",
        assignee: "tanaka@example.com",
        category: "dev",
        start: 8,
        due: 18,
        parent: "frontend",
      },
      {
        key: "frontend-recruit",
        title: "採用ページ",
        status: "todo",
        priority: "medium",
        assignee: "suzuki@example.com",
        category: "dev",
        start: 15,
        due: 28,
        parent: "frontend",
      },
      {
        key: "copy",
        title: "採用ページの原稿",
        description: "社員インタビュー 3 本と募集要項。",
        status: "in_progress",
        priority: "medium",
        assignee: "ito@example.com",
        category: "content",
        start: -7,
        due: -1,
        progress: 30,
        tags: ["原稿"],
      },
      {
        key: "photos",
        title: "撮影の手配",
        status: "todo",
        priority: "low",
        category: "content",
        start: 3,
        due: 12,
      },
      {
        key: "redirects",
        title: "旧 URL のリダイレクト設定",
        status: "todo",
        priority: "urgent",
        assignee: "suzuki@example.com",
        category: "dev",
        milestone: "launch",
        start: 38,
        due: 44,
      },
    ],
    wiki: [
      {
        slug: "guidelines",
        title: "制作ガイドライン",
        by: "takahashi@example.com",
        body: "# 制作ガイドライン\n\n## 文字\n\n- 本文は 16px、行間 1.8\n- 見出しは太字のみ。色は使わない\n\n## 画像\n\n- 写真は 3:2、横幅 1600px で書き出す\n",
      },
      {
        slug: "release-checklist",
        title: "公開前チェックリスト",
        by: "tanaka@example.com",
        body: "# 公開前チェックリスト\n\n- [ ] OGP 画像\n- [ ] 404 ページ\n- [ ] 旧 URL のリダイレクト\n- [ ] フォームの送信テスト\n",
      },
    ],
    notifications: [{ title: "レビュー待ち", body: "「ビジュアルデザイン」がレビューに移動しました。", daysAgo: 1 }],
  },
  {
    id: "prj_mobile",
    slug: "mobile-app",
    key: "MOB",
    name: "モバイルアプリ v2",
    description: "オフライン対応とプッシュ通知を入れた次のメジャーバージョン。",
    start: -10,
    due: 60,
    members: {
      "suzuki@example.com": "admin",
      "tanaka@example.com": "editor",
      "engineer@projectflare.local": "editor",
    },
    categories: [
      { key: "ios", name: "iOS", color: "#0f172a" },
      { key: "android", name: "Android", color: "#16a34a" },
      { key: "api", name: "API", color: "#9333ea" },
    ],
    milestones: [
      { key: "beta", name: "ベータ版", due: 30 },
      { key: "release", name: "ストア公開", due: 60 },
    ],
    tasks: [
      {
        key: "spec",
        title: "オフライン同期の仕様",
        status: "done",
        priority: "high",
        assignee: "suzuki@example.com",
        category: "api",
        start: -10,
        due: -4,
        progress: 100,
      },
      {
        key: "sync-api",
        title: "差分同期 API",
        status: "in_progress",
        priority: "high",
        assignee: "engineer@projectflare.local",
        category: "api",
        milestone: "beta",
        start: -4,
        due: 10,
        progress: 35,
        dependsOn: ["spec"],
        comments: [
          { by: "engineer@projectflare.local", body: "競合した変更は更新日時が新しい方を採用します。", daysAgo: 3 },
        ],
      },
      {
        key: "push",
        title: "プッシュ通知",
        status: "todo",
        priority: "medium",
        assignee: "tanaka@example.com",
        category: "ios",
        milestone: "beta",
        start: 5,
        due: 20,
      },
      {
        key: "crash",
        title: "起動直後のクラッシュ（Android 15）",
        description: "一部の端末で起動直後に落ちる。再現手順を調査中。",
        status: "in_progress",
        priority: "urgent",
        assignee: "tanaka@example.com",
        category: "android",
        start: -2,
        due: -1,
        progress: 20,
        tags: ["不具合"],
      },
      {
        key: "store",
        title: "ストア申請の準備",
        status: "todo",
        priority: "low",
        category: "ios",
        milestone: "release",
        start: 45,
        due: 58,
        dependsOn: ["push", "sync-api"],
      },
    ],
    wiki: [
      {
        slug: "architecture",
        title: "アーキテクチャ",
        by: "suzuki@example.com",
        body: "# アーキテクチャ\n\n端末側は SQLite に保存し、オンラインに戻ったら差分を送る。\n",
      },
    ],
    notifications: [
      { title: "期限超過", body: "「起動直後のクラッシュ（Android 15）」の期限が過ぎています。", daysAgo: 0 },
    ],
  },
];

const statuses = [
  ["todo", "Todo", "#64748b", 1, 0, 0],
  ["in_progress", "In Progress", "#2563eb", 2, 0, 0],
  ["review", "Review", "#d97706", 3, 0, 0],
  ["done", "Done", "#16a34a", 4, 1, 0],
  ["archived", "Archived", "#6b7280", 5, 0, 1],
] as const;

function sql(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

function insert(table: string, row: Record<string, string | number | null | undefined>) {
  const columns = Object.keys(row);
  return `INSERT OR IGNORE INTO ${table} (${columns.join(", ")}) VALUES (${columns.map((column) => sql(row[column])).join(", ")});`;
}

const flow = ["todo", "in_progress", "review", "done"] as const;

/**
 * The status changes that brought a seed task from "todo" to its status, oldest first, in days before today:
 * spread over the 20 days since it was created, finishing on its due date when that has passed.
 */
export function statusPath(task: Pick<SeedTask, "status" | "start" | "due">): { status: string; daysAgo: number }[] {
  const steps = flow.slice(1, flow.indexOf(task.status) + 1);
  if (!steps.length) return [];
  const first = Math.min(19, Math.max(2, -(task.start ?? -12)));
  const last = Math.min(first - 1, Math.max(1, -(task.due ?? -1)));
  return steps.map((status, index) => ({
    status,
    daysAgo: steps.length === 1 ? last : Math.round(first - ((first - last) * index) / (steps.length - 1)),
  }));
}

export function buildSeedSql(today = new Date()): string {
  const day = (offset: number) => new Date(today.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const iso = (daysAgo: number, minutes = 0) =>
    new Date(today.getTime() - daysAgo * 86_400_000 - minutes * 60_000).toISOString();
  const at = (daysAgo: number, minutes = 0) => iso(daysAgo, minutes).replace("T", " ").slice(0, 19);
  const lines: string[] = ["-- Generated by scripts/seed/build-seed-sql.ts", "PRAGMA foreign_keys = ON;"];

  lines.push(insert("workspaces", { id: "ws_demo", name: "ProjectFlare Demo" }));
  for (const person of seedPeople) {
    lines.push(insert("users", { id: userId(person.email), email: person.email, name: person.name }));
    lines.push(
      insert("workspace_members", {
        workspace_id: "ws_demo",
        user_id: userId(person.email),
        role: person.workspaceRole,
      }),
    );
  }

  for (const project of projects) {
    const key = (name: string) => `${project.id}_${name}`.replace(/^prj_/, "");
    lines.push(
      insert("projects", {
        id: project.id,
        workspace_id: "ws_demo",
        name: project.name,
        slug: project.slug,
        key: project.key,
        description: project.description,
        status: "active",
        starts_on: day(project.start),
        due_on: day(project.due),
      }),
      // The first migration's project got a slug from its id; give it the seed's while still unchanged.
      `UPDATE projects SET slug = ${sql(project.slug)} WHERE id = ${sql(project.id)} AND slug = ${sql(project.id.replace("_", "-"))};`,
      // A project seeded before migration 0010 got a key from its slug there (PRJL, CLOU); give it the seed's.
      `UPDATE OR IGNORE projects SET key = ${sql(project.key)} WHERE id = ${sql(project.id)} AND key IN ('PRJL', upper(substr(replace(slug, '-', ''), 1, 4)));`,
    );
    for (const [id, name, color, position, isDone, isArchived] of statuses) {
      lines.push(
        insert("task_statuses", {
          id,
          project_id: project.id,
          name,
          color,
          position,
          is_done: isDone,
          is_archived: isArchived,
        }),
      );
    }
    for (const [email, role] of Object.entries(project.members)) {
      lines.push(insert("project_members", { project_id: project.id, user_id: userId(email as Email), role }));
    }
    for (const category of project.categories) {
      lines.push(
        insert("task_categories", {
          id: `cat_${key(category.key)}`,
          project_id: project.id,
          name: category.name,
          color: category.color,
        }),
      );
    }
    for (const milestone of project.milestones) {
      lines.push(
        insert("task_milestones", {
          id: `ms_${key(milestone.key)}`,
          project_id: project.id,
          name: milestone.name,
          due_on: day(milestone.due),
        }),
      );
    }
    // Parents before children, so the parent exists when a child refers to it.
    const ordered = [...project.tasks].sort((a, b) => Number(Boolean(a.parent)) - Number(Boolean(b.parent)));
    for (const task of ordered) {
      const index = project.tasks.indexOf(task);
      // When the task took its n-th status step; minutes apart, so two steps on the same day stay in order.
      // ISO times, as the app writes for events and completion.
      const stepAt = (n: number) => iso(statusPath(task)[n]?.daysAgo ?? 0, index * 10 + 5 - n);
      lines.push(
        insert("tasks", {
          id: `tsk_${key(task.key)}`,
          project_id: project.id,
          title: task.title,
          description: task.description ?? null,
          status: task.status,
          priority: task.priority,
          assignee_user_id: task.assignee ? userId(task.assignee) : null,
          category_id: task.category ? `cat_${key(task.category)}` : null,
          milestone_id: task.milestone ? `ms_${key(task.milestone)}` : null,
          starts_on: task.start === undefined ? null : day(task.start),
          due_on: task.due === undefined ? null : day(task.due),
          progress: task.progress ?? (task.status === "done" ? 100 : 0),
          parent_task_id: task.parent ? `tsk_${key(task.parent)}` : null,
          tags_json: JSON.stringify(task.tags ?? []),
          source: "seed",
          created_at: at(20, index),
          completed_at: task.status === "done" ? stepAt(statusPath(task).length - 1) : null,
        }),
      );
      // Its number: the next in the project (a task seeded before keeps its own).
      lines.push(
        `UPDATE tasks SET number = (SELECT COALESCE(MAX(n.number), 0) + 1 FROM tasks n WHERE n.project_id = ${sql(project.id)}) WHERE id = ${sql(`tsk_${key(task.key)}`)} AND number IS NULL;`,
      );
      // Its history: created, then each status it went through, so the history and flow metrics have data.
      const taskId = `tsk_${key(task.key)}`;
      const actor = userId(task.assignee ?? "sato@example.com");
      const event = (n: number, field: string, from: unknown, to: unknown, occurredAt: string) =>
        insert("task_events", {
          id: `evt_${key(task.key)}_${n}`,
          task_id: taskId,
          project_id: project.id,
          field,
          old_value_json: from === null ? null : JSON.stringify(from),
          new_value_json: JSON.stringify(to),
          actor_user_id: actor,
          actor_type: "user",
          source: "ui",
          operation_id: `op_${key(task.key)}_${n}`,
          automation_depth: 0,
          occurred_at: occurredAt,
        });
      lines.push(event(0, "created", null, { title: task.title, status: "todo" }, iso(20, index)));
      let from = "todo";
      statusPath(task).forEach((step, n) => {
        lines.push(event(n + 1, "status", from, step.status, stepAt(n)));
        from = step.status;
      });
    }
    lines.push(
      `UPDATE projects SET last_task_number = max(last_task_number, (SELECT COALESCE(MAX(number), 0) FROM tasks WHERE project_id = projects.id)) WHERE id = ${sql(project.id)};`,
    );
    // Who can see the project (its members and the organization's admins): who can be mentioned and notified.
    const audience = seedPeople
      .filter((person) => person.workspaceRole !== "member" || person.email in project.members)
      .map((person) => ({ user_id: userId(person.email), name: person.name, email: person.email }));
    for (const task of project.tasks) {
      for (const dependency of task.dependsOn ?? []) {
        lines.push(
          insert("task_dependencies", {
            task_id: `tsk_${key(task.key)}`,
            depends_on_task_id: `tsk_${key(dependency)}`,
          }),
        );
      }
      (task.comments ?? []).forEach((comment, index) => {
        lines.push(
          insert("task_comments", {
            id: `comment_${key(task.key)}_${index + 1}`,
            task_id: `tsk_${key(task.key)}`,
            author_user_id: userId(comment.by),
            body: comment.body,
            created_at: at(comment.daysAgo, 60 - index),
            updated_at: at(comment.daysAgo, 60 - index),
          }),
        );
        // Inbox notifications, as the app makes them; older than a day: already read.
        const recipients = commentRecipients({
          body: comment.body,
          authorUserId: userId(comment.by),
          assigneeUserId: task.assignee ? userId(task.assignee) : null,
          audience,
        });
        for (const recipient of recipients) {
          lines.push(
            insert("inbox_notifications", {
              id: `inbox_${key(task.key)}_${index + 1}_${recipient.userId}`,
              workspace_id: "ws_demo",
              user_id: recipient.userId,
              kind: recipient.kind,
              project_id: project.id,
              task_id: `tsk_${key(task.key)}`,
              comment_id: `comment_${key(task.key)}_${index + 1}`,
              actor_user_id: userId(comment.by),
              excerpt: commentExcerpt(comment.body),
              read_at: comment.daysAgo > 1 ? iso(comment.daysAgo - 1) : null,
              created_at: iso(comment.daysAgo, 60 - index),
            }),
          );
        }
      });
    }
    for (const page of project.wiki) {
      const id = `wiki_${key(page.slug)}`;
      lines.push(
        insert("wiki_pages", {
          id,
          project_id: project.id,
          title: page.title,
          slug: page.slug,
          body_markdown: page.body,
          created_by_user_id: userId(page.by),
          updated_by_user_id: userId(page.by),
        }),
      );
      lines.push(
        insert("wiki_revisions", {
          id: `${id}_rev_1`,
          wiki_page_id: id,
          body_markdown: page.body,
          author_user_id: userId(page.by),
        }),
      );
    }
    project.notifications.forEach((notification, index) => {
      lines.push(
        insert("notifications", {
          id: `notification_${key(String(index + 1))}`,
          project_id: project.id,
          title: notification.title,
          body: notification.body,
          source: "seed",
          created_at: at(notification.daysAgo, 30),
        }),
      );
    });
  }

  // A pending invitation with a known link, one into a project, and one that has expired.
  const invitedBy = userId("sato@example.com");
  lines.push(
    insert("workspace_invitations", {
      id: "inv_seed_newcomer",
      workspace_id: "ws_demo",
      email: "newcomer@example.com",
      role: "member",
      project_id: "prj_website",
      project_role: "editor",
      token_hash: createHash("sha256").update(seedInvitationToken).digest("hex"),
      invited_by_user_id: invitedBy,
      expires_at: new Date(today.getTime() + 7 * 86_400_000).toISOString(),
      created_at: today.toISOString(),
    }),
    insert("workspace_invitations", {
      id: "inv_seed_partner",
      workspace_id: "ws_demo",
      email: "partner@example.com",
      role: "admin",
      token_hash: createHash("sha256").update(`${seedInvitationToken}_partner`).digest("hex"),
      invited_by_user_id: invitedBy,
      expires_at: new Date(today.getTime() + 3 * 86_400_000).toISOString(),
      created_at: new Date(today.getTime() - 4 * 86_400_000).toISOString(),
    }),
    insert("workspace_invitations", {
      id: "inv_seed_expired",
      workspace_id: "ws_demo",
      email: "late@example.com",
      role: "member",
      token_hash: createHash("sha256").update(`${seedInvitationToken}_expired`).digest("hex"),
      invited_by_user_id: invitedBy,
      expires_at: new Date(today.getTime() - 86_400_000).toISOString(),
      created_at: new Date(today.getTime() - 8 * 86_400_000).toISOString(),
    }),
  );

  return `${lines.join("\n")}\n`;
}
