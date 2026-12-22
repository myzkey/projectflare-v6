import { describe, expect, it, vi } from "vitest";
import {
  acceptInvitationUseCase,
  admitSignedInUserUseCase,
  assignableUserIdUseCase,
  changeWorkspaceRoleUseCase,
  getWorkspaceMemberUseCase,
  inviteMemberUseCase,
  previewInvitationUseCase,
  removeWorkspaceMemberUseCase,
  revokeInvitationUseCase,
  setProjectMemberUseCase,
} from "../packages/core/src/application/usecases/manage-members";
import {
  effectiveProjectRole,
  hasProjectRole,
  isInvitationOpen,
  type ProjectRole,
  type WorkspaceRole,
  workspaceRoleChangeError,
} from "../packages/core/src/domain/access";
import type { Invitation, MemberUseCasePorts } from "../packages/core/src/ports/members";

const now = "2026-12-08T00:00:00.000Z";

/** An in-memory organization: ws_1 with project prj_1, plus users by email. */
function createPorts(
  options: { members?: Record<string, WorkspaceRole>; projectMembers?: Record<string, ProjectRole> } = {},
) {
  const users = new Map<string, { id: string; email: string; name: string | null }>([
    ["owner@example.com", { id: "usr_owner", email: "owner@example.com", name: "Owner" }],
    ["admin@example.com", { id: "usr_admin", email: "admin@example.com", name: "Admin" }],
    ["member@example.com", { id: "usr_member", email: "member@example.com", name: "Member" }],
    ["new@example.com", { id: "usr_new", email: "new@example.com", name: "New" }],
  ]);
  const workspaceMembers = new Map<string, WorkspaceRole>(
    Object.entries(options.members ?? { usr_owner: "owner", usr_admin: "admin", usr_member: "member" }),
  );
  const projectMembers = new Map<string, ProjectRole>(Object.entries(options.projectMembers ?? {}));
  const invitations = new Map<string, Invitation & { token_hash: string }>();
  const mailer = { send: vi.fn(async () => true) };
  let tokenCount = 0;

  const ports: MemberUseCasePorts = {
    ids: { create: () => `inv_${invitations.size + 1}` },
    clock: { now: () => now },
    tokens: { create: () => `token_${++tokenCount}`, hash: async (token) => `hash:${token}` },
    mailer,
    members: {
      findWorkspace: async (id) => (id === "ws_1" ? { id, name: "Acme", created_at: now, updated_at: now } : null),
      updateWorkspace: async () => undefined,
      countWorkspaceMembers: async () => workspaceMembers.size,
      findWorkspaceRole: async (_workspaceId, userId) => workspaceMembers.get(userId) ?? null,
      listUserWorkspaceRoles: async (userId) =>
        workspaceMembers.has(userId)
          ? [{ workspace_id: "ws_1", role: workspaceMembers.get(userId) as WorkspaceRole }]
          : [],
      findProjectAccess: async (projectId, userId) =>
        projectId === "prj_1"
          ? {
              workspaceId: "ws_1",
              workspaceRole: workspaceMembers.get(userId) ?? null,
              projectRole: projectMembers.get(userId) ?? null,
            }
          : null,
      findProjectIdOf: async () => "prj_1",
      listUserProjectIds: async (userId) => (projectMembers.has(userId) ? ["prj_1"] : []),
      listWorkspaceMembers: async () => [],
      listMemberProjects: async (_workspaceId, userId) => [
        { project_id: "prj_1", name: "One", slug: "one", role: projectMembers.get(userId) ?? null, open_task_count: 2 },
        { project_id: "prj_2", name: "Two", slug: "two", role: null, open_task_count: 0 },
      ],
      findWorkspaceMember: async (_workspaceId, userId) =>
        workspaceMembers.has(userId)
          ? {
              user_id: userId,
              email: "",
              name: null,
              role: workspaceMembers.get(userId) as WorkspaceRole,
              created_at: now,
            }
          : null,
      findUserByEmail: async (email) => users.get(email) ?? null,
      countOwners: async () => [...workspaceMembers.values()].filter((role) => role === "owner").length,
      addWorkspaceMember: async (_workspaceId, userId, role) => {
        if (!workspaceMembers.has(userId)) workspaceMembers.set(userId, role);
      },
      setWorkspaceRole: async (_workspaceId, userId, role) => void workspaceMembers.set(userId, role),
      removeWorkspaceMember: async (_workspaceId, userId) => {
        workspaceMembers.delete(userId);
        projectMembers.delete(userId);
      },
      listProjectMembers: async () => [],
      setProjectRole: async (_projectId, userId, role) => void projectMembers.set(userId, role),
      removeProjectMember: async (_projectId, userId) => void projectMembers.delete(userId),
      listOpenInvitations: async () => [...invitations.values()].filter((item) => isInvitationOpen(item, now)),
      listOpenInvitationsForEmail: async (email) =>
        [...invitations.values()].filter((item) => item.email === email && isInvitationOpen(item, now)),
      findInvitation: async (id) => invitations.get(id) ?? null,
      findInvitationByTokenHash: async (hash) =>
        [...invitations.values()].find((item) => item.token_hash === hash) ?? null,
      createInvitation: async (invitation, tokenHash) =>
        void invitations.set(invitation.id, { ...invitation, token_hash: tokenHash }),
      renewInvitation: async (id, tokenHash, expiresAt) => {
        const item = invitations.get(id);
        if (item) invitations.set(id, { ...item, token_hash: tokenHash, expires_at: expiresAt });
      },
      revokeInvitation: async (id, at) => {
        const item = invitations.get(id);
        if (item) invitations.set(id, { ...item, revoked_at: at });
      },
      markInvitationAccepted: async (id, at) => {
        const item = invitations.get(id);
        if (item) invitations.set(id, { ...item, accepted_at: at });
      },
    },
  };
  return { ports, workspaceMembers, projectMembers, invitations, mailer };
}

const owner = { id: "usr_owner", name: "Owner" };
const admin = { id: "usr_admin", name: "Admin" };
const member = { id: "usr_member", name: "Member" };
const newcomer = { id: "usr_new", name: "New" };
const context = { baseUrl: "https://flare.example.com" };

describe("access rules", () => {
  it("makes organization admins project admins everywhere and keeps members to their projects", () => {
    expect(effectiveProjectRole("owner", null)).toBe("admin");
    expect(effectiveProjectRole("admin", "viewer")).toBe("admin");
    expect(effectiveProjectRole("member", "editor")).toBe("editor");
    expect(effectiveProjectRole("member", null)).toBeNull();
    expect(effectiveProjectRole(null, "admin")).toBeNull();
  });

  it("ranks project roles", () => {
    expect(hasProjectRole("admin", "editor")).toBe(true);
    expect(hasProjectRole("editor", "editor")).toBe(true);
    expect(hasProjectRole("viewer", "editor")).toBe(false);
    expect(hasProjectRole(null, "viewer")).toBe(false);
  });

  it("lets only owners touch owners and keeps one owner", () => {
    expect(
      workspaceRoleChangeError({ actorRole: "member", currentRole: "member", nextRole: "admin", ownerCount: 1 }),
    ).toBe("forbidden");
    expect(
      workspaceRoleChangeError({ actorRole: "admin", currentRole: "member", nextRole: "owner", ownerCount: 1 }),
    ).toBe("owner_required");
    expect(
      workspaceRoleChangeError({ actorRole: "owner", currentRole: "owner", nextRole: "admin", ownerCount: 1 }),
    ).toBe("last_owner");
    expect(
      workspaceRoleChangeError({ actorRole: "owner", currentRole: "owner", nextRole: "admin", ownerCount: 2 }),
    ).toBeNull();
    expect(
      workspaceRoleChangeError({ actorRole: "admin", currentRole: "member", nextRole: null, ownerCount: 1 }),
    ).toBeNull();
  });
});

describe("invitations", () => {
  it("emails an invitation with a link and stores only a hash of its token", async () => {
    const { ports, invitations, mailer } = createPorts();
    const result = await inviteMemberUseCase(
      "ws_1",
      { email: " Someone@Example.com ", role: "admin" },
      admin,
      context,
      ports,
    );

    expect(result).toMatchObject({
      status: "invited",
      emailSent: true,
      inviteUrl: "https://flare.example.com/invite/token_1",
    });
    expect(result.invitation).toMatchObject({
      email: "someone@example.com",
      role: "admin",
      expires_at: "2026-12-15T00:00:00.000Z",
    });
    expect(invitations.get("inv_1")?.token_hash).toBe("hash:token_1");
    expect(mailer.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "someone@example.com", workspaceName: "Acme", inviterName: "Admin" }),
    );
  });

  it("does not let members invite into the organization", async () => {
    const { ports } = createPorts();
    await expect(inviteMemberUseCase("ws_1", { email: "x@example.com" }, member, context, ports)).rejects.toMatchObject(
      {
        code: "forbidden",
      },
    );
  });

  it("shows a member's projects, without revealing projects the viewer is not in", async () => {
    const { ports } = createPorts({
      members: { usr_owner: "owner", usr_admin: "admin", usr_member: "member", usr_new: "member" },
      projectMembers: { usr_member: "editor" },
    });
    const profile = await getWorkspaceMemberUseCase("ws_1", "usr_member", admin, ports);
    expect(profile.member.role).toBe("member");
    expect(profile.projects).toEqual([
      { project_id: "prj_1", name: "One", slug: "one", role: "editor", via_workspace: false, open_task_count: 2 },
    ]);
    // Organization admins are admins of every project, through the organization.
    const ofAdmin = await getWorkspaceMemberUseCase("ws_1", "usr_admin", admin, ports);
    expect(ofAdmin.projects.map((project) => [project.project_id, project.role, project.via_workspace])).toEqual([
      ["prj_1", "admin", true],
      ["prj_2", "admin", true],
    ]);
    // A plain member sees only the projects they are in themselves (here: none).
    expect((await getWorkspaceMemberUseCase("ws_1", "usr_admin", newcomer, ports)).projects).toEqual([]);
    await expect(getWorkspaceMemberUseCase("ws_1", "usr_gone", admin, ports)).rejects.toMatchObject({
      code: "member_not_found",
    });
    await expect(
      getWorkspaceMemberUseCase("ws_1", "usr_member", { id: "usr_outsider", name: null }, ports),
    ).rejects.toMatchObject({ code: "forbidden" });
  });

  it("leaves invitations to organization admins, even for a project admin's own project", async () => {
    const { ports } = createPorts({ projectMembers: { usr_member: "admin" } });
    await expect(
      inviteMemberUseCase(
        "ws_1",
        { email: "x@example.com", projectId: "prj_1", projectRole: "viewer" },
        member,
        context,
        ports,
      ),
    ).rejects.toMatchObject({ code: "forbidden" });
    // An organization admin invites into the organization and a project in one step.
    const result = await inviteMemberUseCase(
      "ws_1",
      { email: "x@example.com", projectId: "prj_1", projectRole: "viewer" },
      admin,
      context,
      ports,
    );
    expect(result.invitation).toMatchObject({ role: "member", project_id: "prj_1", project_role: "viewer" });
  });

  it("adds an existing organization member straight to the project instead of inviting them", async () => {
    const { ports, projectMembers } = createPorts();
    const result = await inviteMemberUseCase(
      "ws_1",
      { email: "member@example.com", projectId: "prj_1", projectRole: "editor" },
      admin,
      context,
      ports,
    );
    expect(result).toMatchObject({ status: "added", invitation: null });
    expect(projectMembers.get("usr_member")).toBe("editor");
    await expect(
      inviteMemberUseCase("ws_1", { email: "member@example.com" }, admin, context, ports),
    ).rejects.toMatchObject({
      code: "already_member",
    });
  });

  it("joins with the invitation's roles when the invited email accepts", async () => {
    const { ports, workspaceMembers, projectMembers, invitations } = createPorts();
    await inviteMemberUseCase(
      "ws_1",
      { email: "new@example.com", projectId: "prj_1", projectRole: "viewer" },
      admin,
      context,
      ports,
    );

    await expect(
      acceptInvitationUseCase("token_1", { id: "usr_other", email: "other@example.com" }, ports),
    ).rejects.toMatchObject({
      code: "invitation_email_mismatch",
    });
    await acceptInvitationUseCase("token_1", { id: "usr_new", email: "NEW@example.com" }, ports);

    expect(workspaceMembers.get("usr_new")).toBe("member");
    expect(projectMembers.get("usr_new")).toBe("viewer");
    expect(invitations.get("inv_1")?.accepted_at).toBe(now);
    // The invited person opening their link again sees it as joined; anyone else finds nothing.
    await expect(previewInvitationUseCase("token_1", { email: "new@example.com" }, ports)).resolves.toMatchObject({
      joined: true,
    });
    await expect(previewInvitationUseCase("token_1", { email: "other@example.com" }, ports)).rejects.toMatchObject({
      code: "invitation_not_found",
    });
  });

  it("accepts open invitations when the invited person signs in, but not revoked ones", async () => {
    const { ports, workspaceMembers } = createPorts();
    await inviteMemberUseCase("ws_1", { email: "new@example.com" }, admin, context, ports);
    await inviteMemberUseCase("ws_1", { email: "late@example.com" }, admin, context, ports);
    await revokeInvitationUseCase("inv_2", admin, ports);

    await admitSignedInUserUseCase({ id: "usr_new", email: "new@example.com" }, "ws_1", ports);
    await admitSignedInUserUseCase({ id: "usr_late", email: "late@example.com" }, "ws_1", ports);

    expect(workspaceMembers.get("usr_new")).toBe("member");
    expect(workspaceMembers.has("usr_late")).toBe(false);
  });

  it("makes the first user of an empty installation the owner, and nobody after that", async () => {
    const { ports, workspaceMembers } = createPorts({ members: {} });
    await admitSignedInUserUseCase({ id: "usr_first", email: "first@example.com" }, "ws_1", ports);
    await admitSignedInUserUseCase({ id: "usr_second", email: "second@example.com" }, "ws_1", ports);
    expect(workspaceMembers.get("usr_first")).toBe("owner");
    expect(workspaceMembers.has("usr_second")).toBe(false);
  });
});

describe("members", () => {
  it("lets admins change roles but keeps owners to owners", async () => {
    const { ports, workspaceMembers } = createPorts();
    await changeWorkspaceRoleUseCase("ws_1", "usr_member", "admin", admin, ports);
    expect(workspaceMembers.get("usr_member")).toBe("admin");
    await expect(changeWorkspaceRoleUseCase("ws_1", "usr_owner", "member", admin, ports)).rejects.toMatchObject({
      code: "owner_required",
    });
    await expect(changeWorkspaceRoleUseCase("ws_1", "usr_owner", "member", owner, ports)).rejects.toMatchObject({
      code: "last_owner",
      status: 409,
    });
  });

  it("removes a member from the organization and its projects", async () => {
    const { ports, workspaceMembers, projectMembers } = createPorts({
      members: { usr_owner: "owner", usr_member: "member" },
      projectMembers: { usr_member: "editor" },
    });
    await removeWorkspaceMemberUseCase("ws_1", "usr_member", owner, ports);
    expect(workspaceMembers.has("usr_member")).toBe(false);
    expect(projectMembers.has("usr_member")).toBe(false);
  });

  it("assigns tasks only to people who can open the project", async () => {
    const { ports } = createPorts({ projectMembers: { usr_member: "viewer" } });
    await expect(assignableUserIdUseCase("prj_1", "usr_member", ports)).resolves.toBe("usr_member");
    // Organization admins see every project.
    await expect(assignableUserIdUseCase("prj_1", "usr_admin", ports)).resolves.toBe("usr_admin");
    await expect(assignableUserIdUseCase("prj_1", null, ports)).resolves.toBeNull();
    await expect(assignableUserIdUseCase("prj_1", "usr_new", ports)).rejects.toMatchObject({
      code: "assignee_not_member",
      status: 400,
    });
  });

  it("adds only organization members to a project", async () => {
    const { ports, projectMembers } = createPorts();
    await setProjectMemberUseCase("prj_1", "usr_member", "viewer", ports);
    expect(projectMembers.get("usr_member")).toBe("viewer");
    await expect(setProjectMemberUseCase("prj_1", "usr_stranger", "viewer", ports)).rejects.toMatchObject({
      code: "not_workspace_member",
    });
    await expect(setProjectMemberUseCase("prj_1", "usr_member", "boss", ports)).rejects.toMatchObject({
      code: "invalid_role",
    });
  });
});
