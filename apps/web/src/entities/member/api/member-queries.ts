import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ProjectRole, type WorkspaceRole } from "@/shared/api";
import { notify } from "@/shared/lib";
import { useMemberErrorMessage } from "../model/error-message";

/** Member requests fail for reasons worth explaining (last owner, no permission): show those words instead. */
function useReportError() {
  const message = useMemberErrorMessage();
  return { meta: { handlesError: true }, onError: (error: unknown) => notify.error(message(error)) };
}

const workspaceKey = (workspaceId: string | null) => ["workspaces", workspaceId] as const;
export const memberKeys = {
  workspace: (workspaceId: string | null) => [...workspaceKey(workspaceId), "members"] as const,
  invitations: (workspaceId: string | null) => [...workspaceKey(workspaceId), "invitations"] as const,
  project: (projectId: string | null) => ["projects", projectId, "members"] as const,
  profile: (workspaceId: string | null, userId: string | null) =>
    [...workspaceKey(workspaceId), "members", userId] as const,
};

/** One person of the organization, with the projects they are in. */
export function useMemberProfile(workspaceId: string | null, userId: string | null) {
  const query = useQuery({
    queryKey: memberKeys.profile(workspaceId, userId),
    queryFn: () => api.workspaceMember(workspaceId ?? "", userId ?? ""),
    enabled: Boolean(workspaceId && userId),
    retry: false,
  });
  return { profile: query.data ?? null, isPending: query.isPending, error: query.error };
}

export function useWorkspaceMembers(workspaceId: string | null) {
  const query = useQuery({
    queryKey: memberKeys.workspace(workspaceId),
    queryFn: () => api.workspaceMembers(workspaceId ?? ""),
    enabled: Boolean(workspaceId),
  });
  return { members: query.data ?? [], isPending: query.isPending };
}

export function useProjectMembers(projectId: string | null) {
  const query = useQuery({
    queryKey: memberKeys.project(projectId),
    queryFn: () => api.projectMembers(projectId ?? ""),
    enabled: Boolean(projectId),
  });
  return { members: query.data ?? [], isPending: query.isPending };
}

/** Open invitations; only organization admins can list them. */
export function useInvitations(workspaceId: string | null, enabled = true) {
  const query = useQuery({
    queryKey: memberKeys.invitations(workspaceId),
    queryFn: () => api.invitations(workspaceId ?? ""),
    enabled: Boolean(workspaceId) && enabled,
  });
  return query.data ?? [];
}

/** Everything about the organization's people changes together: members, invitations and project members. */
function useInvalidatePeople(workspaceId: string | null) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: workspaceKey(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: ["projects"], predicate: (query) => query.queryKey[2] === "members" }),
    ]);
}

export function useChangeWorkspaceRole(workspaceId: string | null) {
  const report = useReportError();
  const invalidate = useInvalidatePeople(workspaceId);
  return useMutation({
    ...report,
    mutationFn: ({ userId, role }: { userId: string; role: WorkspaceRole }) =>
      api.changeWorkspaceRole(workspaceId ?? "", userId, role),
    onSettled: invalidate,
  });
}

export function useRemoveWorkspaceMember(workspaceId: string | null) {
  const report = useReportError();
  const invalidate = useInvalidatePeople(workspaceId);
  return useMutation({
    ...report,
    mutationFn: (userId: string) => api.removeWorkspaceMember(workspaceId ?? "", userId),
    onSettled: invalidate,
  });
}

export function useInvite(workspaceId: string | null) {
  const invalidate = useInvalidatePeople(workspaceId);
  return useMutation({
    // The invite form shows the error next to it.
    meta: { handlesError: true },
    mutationFn: (body: Parameters<typeof api.invite>[1]) => api.invite(workspaceId ?? "", body),
    onSuccess: invalidate,
  });
}

export function useResendInvitation(workspaceId: string | null) {
  const report = useReportError();
  const invalidate = useInvalidatePeople(workspaceId);
  return useMutation({
    ...report,
    mutationFn: (invitationId: string) => api.resendInvitation(invitationId),
    onSuccess: invalidate,
  });
}

export function useRevokeInvitation(workspaceId: string | null) {
  const report = useReportError();
  const invalidate = useInvalidatePeople(workspaceId);
  return useMutation({
    ...report,
    mutationFn: (invitationId: string) => api.revokeInvitation(invitationId),
    onSettled: invalidate,
  });
}

export function useSetProjectMember(projectId: string | null) {
  const report = useReportError();
  const queryClient = useQueryClient();
  return useMutation({
    ...report,
    mutationFn: ({ userId, role, added }: { userId: string; role: ProjectRole; added?: boolean }) =>
      added
        ? api.addProjectMember(projectId ?? "", userId, role)
        : api.changeProjectRole(projectId ?? "", userId, role),
    onSuccess: (members) => queryClient.setQueryData(memberKeys.project(projectId), members),
    onSettled: () => queryClient.invalidateQueries({ queryKey: memberKeys.project(projectId) }),
  });
}

export function useRemoveProjectMember(projectId: string | null) {
  const report = useReportError();
  const queryClient = useQueryClient();
  return useMutation({
    ...report,
    mutationFn: (userId: string) => api.removeProjectMember(projectId ?? "", userId),
    onSuccess: (members) => queryClient.setQueryData(memberKeys.project(projectId), members),
  });
}
