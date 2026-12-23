import { moveId } from "@/shared/lib";

/** The cards of a project's overview: the main column, then the side column. */
// "stats" (progress, open, overdue, next milestone) was removed: each repeated another card. A saved layout that
// lists it is read without it.
export const mainSections = ["milestones", "byStatus", "byMember", "flow"] as const;
export const asideSections = ["about", "dueSoon", "activity"] as const;
export type MainSection = (typeof mainSections)[number];
export type AsideSection = (typeof asideSections)[number];
export type OverviewSection = MainSection | AsideSection;

/** Each person's own arrangement of the overview, the same in every project. */
export type OverviewLayout = { main: MainSection[]; aside: AsideSection[]; hidden: OverviewSection[] };

/**
 * What a project looks like now and what is next; the breakdowns (by status, by member) and the flow metrics are
 * there to be shown from "Edit layout". A layout someone saved keeps what they chose.
 */
export const defaultOverviewLayout: OverviewLayout = {
  main: [...mainSections],
  aside: [...asideSections],
  hidden: ["byStatus", "byMember", "flow"],
};

/** Keeps every known card once, in the saved order; cards added in a later version join at the end. */
function complete<T extends string>(saved: unknown, known: readonly T[]): T[] {
  const listed = Array.isArray(saved) ? saved.filter((id): id is T => known.includes(id as T)) : [];
  const unique = [...new Set(listed)];
  return [...unique, ...known.filter((id) => !unique.includes(id))];
}

export function parseOverviewLayout(value: unknown): OverviewLayout {
  if (!value || typeof value !== "object")
    return { ...defaultOverviewLayout, hidden: [...defaultOverviewLayout.hidden] };
  const saved = value as Record<string, unknown>;
  const all: readonly OverviewSection[] = [...mainSections, ...asideSections];
  return {
    main: complete(saved.main, mainSections),
    aside: complete(saved.aside, asideSections),
    hidden: Array.isArray(saved.hidden) ? all.filter((id) => (saved.hidden as unknown[]).includes(id)) : [],
  };
}

/** Moves a card within its column: by one place (`delta`) or to the place of another card (`index`). */
export function moveSection(layout: OverviewLayout, id: OverviewSection, to: { delta: -1 | 1 } | { index: number }) {
  const column = (mainSections as readonly string[]).includes(id) ? "main" : "aside";
  const ids: string[] = layout[column];
  const index = "index" in to ? to.index : ids.indexOf(id) + to.delta;
  return { ...layout, [column]: moveId(ids, id, index) } as OverviewLayout;
}

export function toggleSection(layout: OverviewLayout, id: OverviewSection): OverviewLayout {
  const hidden = layout.hidden.includes(id) ? layout.hidden.filter((value) => value !== id) : [...layout.hidden, id];
  return { ...layout, hidden };
}
