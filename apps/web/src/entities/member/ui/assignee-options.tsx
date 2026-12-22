import { useAppTranslation } from "@/shared/i18n";
import { useProjectMembers } from "../api/member-queries";
import { memberNs } from "../i18n";

/**
 * The <option>s for picking a task's assignee: "Unassigned" and the people who can open the project.
 * The current assignee comes first and keeps its place while the members load, so a select's default
 * value finds its option; they also stay listed after leaving the project, so saving does not drop them.
 */
export function AssigneeOptions(props: {
  projectId: string | null;
  current?: { id: string | null; name?: string | null } | null;
}) {
  const { t } = useAppTranslation(memberNs);
  const { members } = useProjectMembers(props.projectId);
  const current = props.current?.id ? props.current : null;
  const currentMember = current && members.find((member) => member.user_id === current.id);
  return (
    <>
      <option value="">{t("unassigned")}</option>
      {current && (
        <option value={current.id ?? ""}>
          {currentMember ? currentMember.name || currentMember.email : current.name || current.id}
        </option>
      )}
      {members
        .filter((member) => member.user_id !== current?.id)
        .map((member) => (
          <option key={member.user_id} value={member.user_id}>
            {member.name || member.email}
          </option>
        ))}
    </>
  );
}

/** The name to show for a member picked by id (for an update that appears before the server answers). */
export function useAssigneeName(projectId: string | null) {
  const { members } = useProjectMembers(projectId);
  return (userId: string | null) => {
    const member = userId ? members.find((candidate) => candidate.user_id === userId) : null;
    return member ? member.name || member.email : null;
  };
}
