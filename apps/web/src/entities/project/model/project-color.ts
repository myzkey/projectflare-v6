/** The six project colours of the design (see packages/ui styles.css), of like lightness. */
export const projectColors = [
  "var(--color-project-blue)",
  "var(--color-project-teal)",
  "var(--color-project-violet)",
  "var(--color-project-amber)",
  "var(--color-project-rose)",
  "var(--color-project-green)",
] as const;

/**
 * A project's colour, for the sidebar, headers and timelines. Projects store no colour: it follows from the id, so
 * each keeps the same one everywhere and across visits.
 */
export function projectColor(projectId: string) {
  let hash = 0;
  for (const char of projectId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return projectColors[hash % projectColors.length];
}
