import {
  acceptInvitationUseCase,
  changeWorkspaceRoleUseCase,
  inviteMemberUseCase,
  listInvitationsUseCase,
  listProjectMembersUseCase,
  listWorkspaceMembersUseCase,
  previewInvitationUseCase,
  removeProjectMemberUseCase,
  removeWorkspaceMemberUseCase,
  resendInvitationUseCase,
  revokeInvitationUseCase,
  setProjectMemberUseCase,
  updateWorkspaceUseCase,
  getWorkspaceMemberUseCase,
} from "@projectflare/core/application/usecases/manage-members";
import { createMemberUseCasePorts } from "../../infrastructure/database/repositories/member-repository";
import type { RouteContext, RouteHandlers } from "./api-route";
import { json } from "./responses";

type Body = Record<string, unknown>;

/** The use cases' ports, the caller as actor, and the app's address for invitation links. */
function members({ request, env, access }: RouteContext) {
  return {
    ports: createMemberUseCasePorts(env),
    actor: { id: access.user.id, name: access.user.name },
    baseUrl: new URL(request.url).origin,
    body: () => request.json<Body>(),
  };
}

/**
 * Organization settings, members, invitations and project members.
 * `authorizeApiRoute` has already checked who may call each route.
 */
export const memberRoutes = {
  "GET /api/workspaces/:workspaceId": async (context) =>
    json(await members(context).ports.members.findWorkspace(context.params.workspaceId)),
  "PATCH /api/workspaces/:workspaceId": async (context) => {
    const { ports, actor, body } = members(context);
    const input = await body();
    return json(await updateWorkspaceUseCase(context.params.workspaceId, { name: text(input.name) }, actor, ports));
  },
  "GET /api/workspaces/:workspaceId/members": async (context) => {
    const { ports, actor } = members(context);
    return json(await listWorkspaceMembersUseCase(context.params.workspaceId, actor, ports));
  },
  "GET /api/workspaces/:workspaceId/members/:userId": async (context) => {
    const { ports, actor } = members(context);
    const { workspaceId, userId } = context.params;
    return json(await getWorkspaceMemberUseCase(workspaceId, userId, actor, ports));
  },
  "PATCH /api/workspaces/:workspaceId/members/:userId": async (context) => {
    const { ports, actor, body } = members(context);
    const { workspaceId, userId } = context.params;
    return json(await changeWorkspaceRoleUseCase(workspaceId, userId, (await body()).role, actor, ports));
  },
  "DELETE /api/workspaces/:workspaceId/members/:userId": async (context) => {
    const { ports, actor } = members(context);
    await removeWorkspaceMemberUseCase(context.params.workspaceId, context.params.userId, actor, ports);
    return new Response(null, { status: 204 });
  },
  "GET /api/workspaces/:workspaceId/invitations": async (context) => {
    const { ports, actor } = members(context);
    return json(await listInvitationsUseCase(context.params.workspaceId, actor, ports));
  },
  "POST /api/workspaces/:workspaceId/invitations": async (context) => {
    const { ports, actor, baseUrl, body } = members(context);
    const input = await body();
    const result = await inviteMemberUseCase(
      context.params.workspaceId,
      {
        email: text(input.email),
        role: input.role,
        projectId: text(input.projectId),
        projectRole: input.projectRole,
      },
      actor,
      { baseUrl },
      ports,
    );
    return json(result, result.status === "invited" ? 201 : 200);
  },
  "POST /api/invitations/:invitationId/resend": async (context) => {
    const { ports, actor, baseUrl } = members(context);
    return json(await resendInvitationUseCase(context.params.invitationId, actor, { baseUrl }, ports));
  },
  "DELETE /api/invitations/:invitationId": async (context) => {
    const { ports, actor } = members(context);
    await revokeInvitationUseCase(context.params.invitationId, actor, ports);
    return new Response(null, { status: 204 });
  },
  "GET /api/invite/:token": async (context) => {
    const invitation = await previewInvitationUseCase(
      context.params.token,
      context.access.user,
      members(context).ports,
    );
    return json({
      workspace_name: invitation.workspace_name,
      project_name: invitation.project_name,
      email: invitation.email,
      role: invitation.role,
      project_role: invitation.project_role,
      invited_by_name: invitation.invited_by_name,
      expires_at: invitation.expires_at,
      project_id: invitation.joined ? invitation.project_id : null,
      joined: invitation.joined,
    });
  },
  "POST /api/invite/:token/accept": async (context) => {
    const invitation = await acceptInvitationUseCase(context.params.token, context.access.user, members(context).ports);
    return json({ workspace_id: invitation.workspace_id, project_id: invitation.project_id });
  },
  "GET /api/projects/:projectId/members": async (context) =>
    json(await listProjectMembersUseCase(context.params.projectId, members(context).ports)),
  "POST /api/projects/:projectId/members": async (context) => {
    const { ports, body } = members(context);
    const input = await body();
    const userId = String(input.userId ?? "");
    return json(await setProjectMemberUseCase(context.params.projectId, userId, input.role, ports), 201);
  },
  "PATCH /api/projects/:projectId/members/:userId": async (context) => {
    const { ports, body } = members(context);
    const { projectId, userId } = context.params;
    return json(await setProjectMemberUseCase(projectId, userId, (await body()).role, ports));
  },
  "DELETE /api/projects/:projectId/members/:userId": async (context) => {
    const { projectId, userId } = context.params;
    return json(await removeProjectMemberUseCase(projectId, userId, members(context).ports));
  },
} satisfies RouteHandlers;

function text(value: unknown) {
  return typeof value === "string" ? value : null;
}
