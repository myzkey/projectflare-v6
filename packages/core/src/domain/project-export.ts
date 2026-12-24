/** The export of one project: a ZIP made by the browser from the rows the API gives, a kind at a time. */
export const projectExportFormat = "projectflare-project-export";
export const projectExportFormatVersion = 1;

/** What an export holds, in the order it is read. Rows are the database's, with its column names. */
export const projectExportKinds = [
  "project",
  "members",
  "statuses",
  "milestones",
  "categories",
  "labels",
  "tasks",
  "dependencies",
  "comments",
  "events",
  "wiki_pages",
  "wiki_revisions",
  "attachments",
  "automations",
] as const;

export type ProjectExportKind = (typeof projectExportKinds)[number];

/** Kinds that can be large: read in pages, by id. The others come whole. */
export const pagedExportKinds: ReadonlySet<ProjectExportKind> = new Set([
  "tasks",
  "comments",
  "events",
  "wiki_pages",
  "wiki_revisions",
  "attachments",
]);

export function isProjectExportKind(value: unknown): value is ProjectExportKind {
  return typeof value === "string" && (projectExportKinds as readonly string[]).includes(value);
}
