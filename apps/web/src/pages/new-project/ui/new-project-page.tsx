import { EmptyState } from "@projectflare/ui";
import { projectNs, usePermissions } from "@/entities/project";
import { CreateProjectForm } from "@/features/create-project";
import { useAppTranslation } from "@/shared/i18n";

/** Creates a project; only the organization's owners and admins can. Cancelling goes back. */
export function NewProjectPage() {
  const { t } = useAppTranslation(projectNs);
  const { isWorkspaceAdmin } = usePermissions();
  if (!isWorkspaceAdmin) return <EmptyState mascot={true}>{t("adminsOnly")}</EmptyState>;
  return <CreateProjectForm onCancel={() => window.history.back()} />;
}
