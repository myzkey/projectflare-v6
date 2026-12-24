import type { ProjectExportKind } from "../domain/project-export";

export type ProjectExportRow = Record<string, unknown>;

export type ProjectExportRepository = {
  /**
   * The project's rows of a kind. Paged kinds are ordered by id and start after `after`; the others come whole and
   * ignore the page.
   */
  rows(
    projectId: string,
    kind: ProjectExportKind,
    page: { after: string | null; limit: number },
  ): Promise<ProjectExportRow[]>;
  counts(projectId: string): Promise<Record<ProjectExportKind, number>>;
};
