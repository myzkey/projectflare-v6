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

/** The colours a project can be given in its settings, by the name it is stored under. */
export const projectColorByName = {
  blue: "var(--color-project-blue)",
  teal: "var(--color-project-teal)",
  violet: "var(--color-project-violet)",
  amber: "var(--color-project-amber)",
  rose: "var(--color-project-rose)",
  green: "var(--color-project-green)",
} as const;
export type ProjectColorName = keyof typeof projectColorByName;
export const projectColorNames = Object.keys(projectColorByName) as ProjectColorName[];

/** How a project is marked: the colour chosen in its settings (else the one from its id), and its emoji if any. */
export type ProjectLook = { color: string; icon: string | null };

export function projectLook(project: { id: string; color?: string | null; icon?: string | null }): ProjectLook {
  const chosen = project.color && project.color in projectColorByName;
  return {
    color: chosen ? projectColorByName[project.color as ProjectColorName] : projectColor(project.id),
    icon: project.icon || null,
  };
}
