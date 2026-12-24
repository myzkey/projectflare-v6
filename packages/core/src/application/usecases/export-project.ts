import { ApplicationError } from "../../domain/errors";
import {
  isProjectExportKind,
  pagedExportKinds,
  projectExportFormat,
  projectExportFormatVersion,
  projectExportKinds,
} from "../../domain/project-export";
import type { ProjectExportRepository, ProjectExportRow } from "../../ports/project-export";

/** What the export will hold: its format, the app and schema it comes from, and how many rows of each kind. */
export async function projectExportManifestUseCase(
  input: { projectId: string; appVersion: string; schemaMigration: string | null; now: string },
  exports: ProjectExportRepository,
) {
  return {
    format: projectExportFormat,
    formatVersion: projectExportFormatVersion,
    appVersion: input.appVersion,
    schemaMigration: input.schemaMigration,
    exportedAt: input.now,
    projectId: input.projectId,
    kinds: [...projectExportKinds],
    counts: await exports.counts(input.projectId),
  };
}

/**
 * One page of a kind's rows (1–1000, 500 by default), and where the next starts (null at the end). Kinds that are
 * not paged come whole, with no next.
 */
export async function projectExportRowsUseCase(
  input: { projectId: string; kind?: string | null; after?: string | null; limit?: number | null },
  exports: ProjectExportRepository,
): Promise<{ rows: ProjectExportRow[]; next: string | null }> {
  if (!isProjectExportKind(input.kind)) throw new ApplicationError("invalid_export_kind", 400);
  const paged = pagedExportKinds.has(input.kind);
  const limit = Math.min(Math.max(Math.floor(Number(input.limit)) || 500, 1), 1000);
  const rows = await exports.rows(input.projectId, input.kind, {
    after: paged ? input.after || null : null,
    limit: paged ? limit : Number.MAX_SAFE_INTEGER,
  });
  const last = rows.at(-1);
  return { rows, next: paged && rows.length === limit && last ? String(last.id) : null };
}
