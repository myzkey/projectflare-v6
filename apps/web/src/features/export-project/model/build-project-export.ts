import { api, type ProjectExportManifest } from "@/shared/api";
import { createZip } from "@/shared/lib";

type Row = Record<string, unknown>;
type File = { name: string; data: Uint8Array };

export type ExportProgress = { kind: string; done: number; total: number };

const encoder = new TextEncoder();
const text = (value: string) => encoder.encode(value);
const str = (value: unknown) => (value === null || value === undefined ? "" : String(value));

/**
 * The project's ZIP: manifest.json (format, versions, counts, each file's size and SHA-256), data/<kind>.json with
 * the rows as stored, tasks.csv to open in a spreadsheet, the wiki as Markdown files in its tree, and with
 * `withFiles` the attachments themselves.
 */
export async function buildProjectExport(input: {
  projectId: string;
  withFiles: boolean;
  onProgress?(progress: ExportProgress): void;
}): Promise<{ blob: Blob; fileName: string }> {
  const manifest = await api.projectExport(input.projectId);
  const data: Record<string, Row[]> = {};
  for (const kind of manifest.kinds) {
    const rows: Row[] = [];
    let after: string | null = null;
    do {
      const page = await api.projectExportRows(input.projectId, kind, after);
      rows.push(...page.rows);
      after = page.next;
      input.onProgress?.({ kind, done: rows.length, total: manifest.counts[kind] ?? rows.length });
    } while (after);
    data[kind] = rows;
  }

  const files: File[] = [
    ...Object.entries(data).map(([kind, rows]) => ({
      name: `data/${kind}.json`,
      data: text(`${JSON.stringify(rows, null, 2)}\n`),
    })),
    { name: "tasks.csv", data: text(tasksCsv(data)) },
    ...wikiFiles(data.wiki_pages ?? []),
  ];
  if (input.withFiles) {
    const attachments = data.attachments ?? [];
    for (const [index, attachment] of attachments.entries()) {
      const response = await fetch(`/api/attachments/${str(attachment.id)}/content`);
      if (response.ok) {
        files.push({
          name: `attachments/${str(attachment.id)}-${safeName(str(attachment.filename)) || "file"}`,
          data: new Uint8Array(await response.arrayBuffer()),
        });
      }
      input.onProgress?.({ kind: "files", done: index + 1, total: attachments.length });
    }
  }

  const listed = await Promise.all(
    files.map(async (file) => ({ path: file.name, bytes: file.data.length, sha256: await sha256(file.data) })),
  );
  const manifestFile = {
    name: "manifest.json",
    data: text(`${JSON.stringify({ ...manifest, files: listed }, null, 2)}\n`),
  };
  const project = data.project?.[0];
  return { blob: createZip([manifestFile, ...files]), fileName: exportFileName(manifest, project) };
}

function exportFileName(manifest: ProjectExportManifest, project: Row | undefined) {
  // The day where the export was made, not in UTC.
  const at = new Date(manifest.exported_at);
  const day = `${at.getFullYear()}${String(at.getMonth() + 1).padStart(2, "0")}${String(at.getDate()).padStart(2, "0")}`;
  return `${safeName(str(project?.slug ?? project?.key ?? manifest.project_id)) || "project"}-export-${day}.zip`;
}

/** Tasks as CSV (UTF-8 with a BOM, so Excel reads Japanese), names in place of ids, the key first. */
export function tasksCsv(data: Record<string, Row[]>): string {
  const project = data.project?.[0];
  const byId = (rows: Row[] | undefined) => new Map((rows ?? []).map((row) => [str(row.id), row]));
  const statuses = byId(data.statuses);
  const milestones = byId(data.milestones);
  const categories = byId(data.categories);
  const members = new Map((data.members ?? []).map((row) => [str(row.user_id), row]));
  const tasks = byId(data.tasks);
  const keyOf = (task: Row | undefined) =>
    task && project?.key && task.number !== null && task.number !== undefined
      ? `${str(project.key)}-${str(task.number)}`
      : str(task?.id);
  const tags = (task: Row) => {
    try {
      const parsed = JSON.parse(str(task.tags_json) || "[]");
      return Array.isArray(parsed) ? parsed.join(", ") : "";
    } catch {
      return "";
    }
  };
  const header = [
    "key",
    "title",
    "status",
    "assignee",
    "priority",
    "starts_on",
    "due_on",
    "progress",
    "milestone",
    "category",
    "tags",
    "parent",
    "created_at",
    "updated_at",
    "completed_at",
  ];
  // In the order of their keys (numbers); tasks without one after them.
  const ordered = [...tasks.values()].sort(
    (a, b) => (Number(a.number) || Number.MAX_SAFE_INTEGER) - (Number(b.number) || Number.MAX_SAFE_INTEGER),
  );
  const lines = ordered.map((task) =>
    [
      keyOf(task),
      task.title,
      statuses.get(str(task.status))?.name ?? task.status,
      members.get(str(task.assignee_user_id))?.name ?? task.assignee_user_id,
      task.priority,
      task.starts_on,
      task.due_on,
      task.progress,
      milestones.get(str(task.milestone_id))?.name,
      categories.get(str(task.category_id))?.name,
      tags(task),
      task.parent_task_id ? keyOf(tasks.get(str(task.parent_task_id))) || task.parent_task_id : "",
      task.created_at,
      task.updated_at,
      task.completed_at,
    ].map(csvCell),
  );
  return `\uFEFF${[header, ...lines].map((cells) => cells.join(",")).join("\r\n")}\r\n`;
}

function csvCell(value: unknown) {
  const cell = str(value);
  return /[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}

/** Each page as wiki/<its parents' titles>/<its title>.md; a page with pages under it also names their folder. */
export function wikiFiles(pages: Row[]): File[] {
  const byId = new Map(pages.map((page) => [str(page.id), page]));
  const used = new Set<string>();
  const path = (page: Row): string[] => {
    const names: string[] = [];
    const seen = new Set<string>();
    for (let current: Row | undefined = page; current && !seen.has(str(current.id));) {
      seen.add(str(current.id));
      names.unshift(safeName(str(current.title)) || str(current.slug) || str(current.id));
      current = current.parent_page_id ? byId.get(str(current.parent_page_id)) : undefined;
    }
    return names;
  };
  return pages.map((page) => {
    let name = `wiki/${path(page).join("/")}.md`;
    // Two pages of the same title in one place keep apart by id.
    if (used.has(name)) name = name.replace(/\.md$/, `-${str(page.id)}.md`);
    used.add(name);
    return { name, data: text(str(page.body_markdown)) };
  });
}

/** A file or folder name: no slashes, control characters or characters Windows refuses, at most 80 characters. */
function safeName(value: string) {
  return value
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 80);
}

async function sha256(data: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", data as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
