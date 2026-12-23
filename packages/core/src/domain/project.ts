export type Workspace = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type Project = {
  id: string;
  workspace_id: string;
  workspace_name?: string;
  name: string;
  /** The project's name in URLs (/projects/:slug), unique in its organization. */
  slug: string;
  /** Short and uppercase (PF): the start of its tasks' keys (PF-142), unique in its organization. */
  key?: string | null;
  /** One emoji that marks the project, or null: then its colour alone marks it. */
  icon?: string | null;
  /** One of projectColorNames, or null: then its colour follows from its id. */
  color?: string | null;
  description: string | null;
  status: string;
  starts_on: string | null;
  due_on: string | null;
  github_repository_url: string | null;
  created_at: string;
  updated_at: string;
};

/** Lowercase letters, digits and inner hyphens; "new" is the new-project page. */
const projectSlugPattern = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;
const reservedProjectSlugs = new Set(["new"]);

export function isProjectSlug(value: string): boolean {
  return projectSlugPattern.test(value) && !reservedProjectSlugs.has(value);
}

/** A slug from a name, or "" when the name has no Latin letters or digits. */
export function suggestProjectSlug(name: string): string {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
}

/** 2 to 6 uppercase letters or digits, starting with a letter (PF, WEB2). */
const projectKeyPattern = /^[A-Z][A-Z0-9]{1,5}$/;

export function isProjectKey(value: string): boolean {
  return projectKeyPattern.test(value);
}

/** A key typed by someone, as stored: trimmed and uppercase. */
export function normalizeProjectKey(value: string): string {
  return value.trim().toUpperCase();
}

/**
 * A key from a project's slug or name: the initials of its words when it has two or more (website-redesign → WR),
 * else its first three letters (mobile → MOB); "PRJ" when it has fewer than two Latin letters.
 */
export function suggestProjectKey(slugOrName: string): string {
  const words = slugOrName
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .map((word) => word.replace(/^[0-9]+/, ""))
    .filter(Boolean);
  const initials = words
    .map((word) => word[0])
    .join("")
    .slice(0, 4);
  const key = words.length >= 2 ? initials : (words[0] ?? "").replace(/[0-9]/g, "").slice(0, 3);
  return isProjectKey(key) ? key : "PRJ";
}

/** The colours a project can be given: the design's six project colours. */
export const projectColorNames = ["blue", "teal", "violet", "amber", "rose", "green"] as const;
export type ProjectColorName = (typeof projectColorNames)[number];

export function isProjectColor(value: string): value is ProjectColorName {
  return (projectColorNames as readonly string[]).includes(value);
}

/** A project's icon: exactly one emoji (a flag, a person with a skin tone or a family counts as one). */
export function isProjectIcon(value: string): boolean {
  if (!value || value.length > 32) return false;
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value)];
  return graphemes.length === 1 && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(value);
}

/** The task's key (PF-142), or null while its project has no key or it has no number. */
export function taskKeyOf(projectKey: string | null | undefined, number: number | null | undefined): string | null {
  return projectKey && number ? `${projectKey}-${number}` : null;
}

/** Splits a task key (PF-142, pf-142) into its project key and number, or null when it is not one. */
export function parseTaskKey(value: string): { key: string; number: number } | null {
  const match = /^([A-Za-z][A-Za-z0-9]{1,5})-([1-9][0-9]{0,8})$/.exec(value.trim());
  return match ? { key: (match[1] as string).toUpperCase(), number: Number(match[2]) } : null;
}
