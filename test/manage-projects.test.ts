import { describe, expect, it, vi } from "vitest";
import { createProjectUseCase, updateProjectUseCase } from "../packages/core/src/application/usecases/manage-projects";
import type { Project } from "../packages/core/src/domain/project";
import type { ProjectUseCasePorts } from "../packages/core/src/ports/projects";

const existing: Project = {
  id: "prj_site",
  workspace_id: "ws_1",
  name: "Site",
  slug: "site",
  description: null,
  status: "active",
  starts_on: null,
  due_on: null,
  github_repository_url: null,
  created_at: "2026-12-01",
  updated_at: "2026-12-01",
};

function createPorts(taken: string[] = ["site"]) {
  const createProject = vi.fn(async () => undefined);
  const updateProject = vi.fn(async () => undefined);
  const ports: ProjectUseCasePorts = {
    ids: { create: () => "prj_new" },
    clock: { now: () => "2026-12-08T00:00:00.000Z" },
    projects: {
      listWorkspaces: async () => [],
      createWorkspace: async () => undefined,
      listProjects: async () => [existing],
      findProject: async (id) => (id === existing.id ? existing : null),
      createProject,
      updateProject,
      // "site" is the existing project's own slug; the others belong to other projects.
      projectSlugTaken: async (_workspaceId, slug, exceptId) =>
        taken.includes(slug) && !(exceptId === existing.id && slug === existing.slug),
      projectKeyTaken: async (_workspaceId, key) => key === "TAKEN",
      workspaceMemberIds: async () => ["usr_owner", "usr_dev", "usr_qa"],
    },
  };
  return { ports, createProject, updateProject };
}

const base = { workspaceId: "ws_1", ownerUserId: "usr_owner", name: "Launch" };

describe("projects", () => {
  it("creates a project with its slug and members, the owner staying admin", async () => {
    const { ports, createProject } = createPorts();
    const project = await createProjectUseCase(
      {
        ...base,
        slug: " launch-2027 ",
        members: [
          { userId: "usr_dev", role: "editor" },
          { userId: "usr_qa", role: "viewer" },
          { userId: "usr_owner", role: "viewer" },
        ],
      },
      ports,
    );
    expect(project.slug).toBe("launch-2027");
    expect(createProject).toHaveBeenCalledWith(project, "usr_owner", [
      { userId: "usr_dev", role: "editor" },
      { userId: "usr_qa", role: "viewer" },
    ]);
  });

  it("makes a free slug from the name when none is given", async () => {
    const { ports } = createPorts(["site", "site-2", "project"]);
    await expect(createProjectUseCase({ ...base, name: "Site" }, ports)).resolves.toMatchObject({ slug: "site-3" });
    await expect(createProjectUseCase({ ...base, name: "Café Launch" }, ports)).resolves.toMatchObject({
      slug: "cafe-launch",
    });
    // No Latin letters in the name.
    await expect(createProjectUseCase({ ...base, name: "サイト刷新" }, ports)).resolves.toMatchObject({
      slug: "project-2",
    });
    // "new" is the new-project page.
    await expect(createProjectUseCase({ ...base, name: "New" }, ports)).resolves.toMatchObject({ slug: "new-2" });
  });

  it("refuses an invalid or taken slug", async () => {
    const { ports, createProject } = createPorts();
    for (const slug of ["Launch", "-launch", "launch-", "la_unch", "new", "x".repeat(51)]) {
      await expect(createProjectUseCase({ ...base, slug }, ports)).rejects.toMatchObject({
        code: "invalid_slug",
        status: 400,
      });
    }
    await expect(createProjectUseCase({ ...base, slug: "site" }, ports)).rejects.toMatchObject({
      code: "slug_taken",
      status: 409,
    });
    expect(createProject).not.toHaveBeenCalled();
  });

  it("adds only people of the organization, with a project role", async () => {
    const { ports } = createPorts();
    await expect(
      createProjectUseCase({ ...base, members: [{ userId: "usr_stranger", role: "editor" }] }, ports),
    ).rejects.toMatchObject({ code: "member_not_in_workspace", status: 400 });
    await expect(
      createProjectUseCase({ ...base, members: [{ userId: "usr_dev", role: "owner" }] }, ports),
    ).rejects.toMatchObject({ code: "invalid_role", status: 400 });
  });

  it("changes the description and period: left out keeps them, null or empty clears them", async () => {
    const { ports, updateProject } = createPorts(["site"]);
    await updateProjectUseCase(
      "prj_site",
      { description: "  Offline and push  ", startsOn: "2026-11-27", dueOn: "2027-02-05" },
      ports,
    );
    expect(updateProject).toHaveBeenLastCalledWith(
      "prj_site",
      expect.objectContaining({ description: "Offline and push", starts_on: "2026-11-27", due_on: "2027-02-05" }),
    );
    await updateProjectUseCase("prj_site", { description: "", startsOn: null, dueOn: "" }, ports);
    expect(updateProject).toHaveBeenLastCalledWith(
      "prj_site",
      expect.objectContaining({ description: null, starts_on: null, due_on: null }),
    );
  });

  it("gives a project an icon and colour, refusing what is not one emoji or not a project colour", async () => {
    const { ports, updateProject } = createPorts(["site"]);
    await updateProjectUseCase("prj_site", { icon: " 🚀 ", color: "violet" }, ports);
    expect(updateProject).toHaveBeenLastCalledWith(
      "prj_site",
      expect.objectContaining({ icon: "🚀", color: "violet" }),
    );
    // A flag, or a person with a skin tone, is one emoji too.
    for (const icon of ["🇯🇵", "👩🏽‍💻", "❤️"]) {
      await updateProjectUseCase("prj_site", { icon }, ports);
      expect(updateProject).toHaveBeenLastCalledWith("prj_site", expect.objectContaining({ icon }));
    }
    for (const icon of ["A", "🚀🚀", "ab", "1"]) {
      await expect(updateProjectUseCase("prj_site", { icon }, ports)).rejects.toMatchObject({
        code: "invalid_project_icon",
        status: 400,
      });
    }
    await expect(updateProjectUseCase("prj_site", { color: "#ff0000" }, ports)).rejects.toMatchObject({
      code: "invalid_project_color",
      status: 400,
    });
    // Empty or null takes them away.
    await updateProjectUseCase("prj_site", { icon: "", color: null }, ports);
    expect(updateProject).toHaveBeenLastCalledWith("prj_site", expect.objectContaining({ icon: null, color: null }));
  });

  it("changes the slug, keeping its own and refusing another project's", async () => {
    const { ports, updateProject } = createPorts(["site", "blog"]);
    await updateProjectUseCase("prj_site", { slug: "site" }, ports);
    expect(updateProject).toHaveBeenLastCalledWith("prj_site", expect.objectContaining({ slug: "site" }));
    await updateProjectUseCase("prj_site", { slug: "site-v2" }, ports);
    expect(updateProject).toHaveBeenLastCalledWith("prj_site", expect.objectContaining({ slug: "site-v2" }));
    await expect(updateProjectUseCase("prj_site", { slug: "blog" }, ports)).rejects.toMatchObject({
      code: "slug_taken",
      status: 409,
    });
  });
});
