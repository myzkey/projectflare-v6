/** Same rule as the server: lowercase letters, digits and inner hyphens, at most 50; "new" is taken. */
export const projectSlugPattern = String.raw`[a-z0-9](?:[a-z0-9\-]{0,48}[a-z0-9])?`;

/** A slug from a name, or "" when the name has no Latin letters or digits (e.g. a Japanese name). */
export function suggestProjectSlug(name: string): string {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)
    .replace(/-+$/, "");
}
