// @vitest-environment jsdom

// The shell on phones and tablets (docs/design.md, "Responsive"). jsdom has no layout: every size's controls are in
// the document, so these tests check what each offers and where it leads, not what is hidden at which width.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/app/app";

const project = (id: string, name: string, slug: string) => ({
  id,
  workspace_id: "ws_demo",
  my_role: "admin",
  name,
  slug,
  description: null,
  status: "active",
  starts_on: null,
  due_on: null,
  github_repository_url: null,
});

const openTask = (id: string, projectId: string, dueOn: string | null) => ({
  id,
  project_id: projectId,
  title: `Task ${id}`,
  description: null,
  status: "todo",
  status_is_done: 0,
  status_color: "#64748b",
  priority: "medium",
  assignee_user_id: null,
  assignee_name: null,
  parent_task_id: null,
  tags: [],
  starts_on: null,
  due_on: dueOn,
  progress: 0,
  source: "app",
});

let responses: Record<string, unknown> = {};

function baseResponses(role: "owner" | "member" = "owner"): Record<string, unknown> {
  return {
    "/api/me": { id: "usr_1", name: "Local User", email: "local@example.com", group: null },
    "/api/workspaces": [{ id: "ws_demo", name: "Demo Workspace", my_role: role }],
    "/api/workspaces/ws_demo/projects": [
      project("prj_1", "Cloudflare Native MVP", "mvp"),
      project("prj_2", "Billing API", "billing"),
    ],
    "/api/workspaces/ws_demo/tasks": {
      tasks: [openTask("tsk_1", "prj_1", null), openTask("tsk_2", "prj_2", "2020-01-01")],
      truncated: false,
    },
    // One open task in each project, counted by the server; Billing API's is past its due date, so it is behind.
    "/api/workspaces/ws_demo/task-figures": [
      { projectId: "prj_1", open: 1, overdue: 0 },
      { projectId: "prj_2", open: 1, overdue: 1 },
    ],
    "/api/workspaces/ws_demo/inbox/unread-count": { count: 3 },
    "/api/projects/prj_1/statuses": [],
    "/api/projects/prj_1/tasks": [],
    "/api/projects/prj_2/statuses": [],
    "/api/projects/prj_2/tasks": [],
  };
}

/** The tab bar at the bottom on phones. */
const tabBar = () => screen.getByRole("navigation", { name: "Main menu" });

describe("responsive shell", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("projectflare.locale", "en");
    responses = baseResponses();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const path = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
        const url = (path.startsWith("http") ? new URL(path).pathname : path).split("?")[0] ?? "";
        const body = responses[url];
        if (body === undefined) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
        return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
      }),
    );
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("shows the unread notifications on the inbox tab", async () => {
    window.history.replaceState(null, "", "/my-tasks");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "My tasks", level: 1 })).toBeTruthy();
    expect(within(tabBar()).getByRole("button", { name: "My tasks" }).getAttribute("aria-current")).toBe("page");
    expect(await within(tabBar()).findByRole("button", { name: "Inbox (3 unread)" })).toBeTruthy();
  });

  it("lists the projects after the roadmap, with their open tasks and state", async () => {
    window.history.replaceState(null, "", "/projects");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Projects", level: 1 })).toBeTruthy();
    // The page loads on demand.
    const list = await screen.findByRole("region", { name: /^All projects/ });
    const roadmap = within(screen.getByRole("main")).getByRole("button", { name: /^Roadmap/ });
    expect(roadmap.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const billing = await within(list).findByRole("button", { name: /^Billing API/ });
    await waitFor(() => expect(billing.textContent).toContain("Behind"));
    expect(billing.textContent).toContain("1 open");
    expect(within(list).getByRole("button", { name: /^Cloudflare Native MVP/ }).textContent).toContain("On track");

    // Admins start a project from the end of the list.
    fireEvent.click(within(list).getByRole("button", { name: "New project" }));
    expect(window.location.pathname).toBe("/projects/new");
    fireEvent.click(within(tabBar()).getByRole("button", { name: "Projects" }));
    fireEvent.click(await within(screen.getByRole("main")).findByRole("button", { name: /^Roadmap/ }));
    expect(window.location.pathname).toBe("/roadmap");
    fireEvent.click(within(tabBar()).getByRole("button", { name: "Projects" }));
    fireEvent.click(await within(screen.getByRole("main")).findByRole("button", { name: /^Billing API/ }));
    expect(window.location.pathname).toBe("/projects/billing");
  });

  it("offers no new project to members", async () => {
    responses = baseResponses("member");
    window.history.replaceState(null, "", "/projects");
    render(<App />);

    const list = await screen.findByRole("region", { name: /^All projects/ });
    expect(await within(list).findByRole("button", { name: /^Billing API/ })).toBeTruthy();
    expect(within(list).queryByRole("button", { name: "New project" })).toBeNull();
  });

  it("opens every page of the project from the all-pages sheet", async () => {
    window.history.replaceState(null, "", "/projects/mvp");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "All pages" }));
    const sheet = screen.getByRole("dialog", { name: "All pages" });
    const pages = within(within(sheet).getByRole("navigation", { name: "All pages" })).getAllByRole("button");
    // The project's six pages, the current one marked; members, integrations and plugins are tabs of its settings.
    expect(pages.map((page) => page.textContent)).toEqual(["Overview", "Tasks", "Board", "Gantt", "Wiki", "Settings"]);
    expect(pages[0]?.getAttribute("aria-current")).toBe("page");
    fireEvent.click(within(sheet).getByRole("button", { name: "Settings" }));
    expect(window.location.pathname).toBe("/projects/mvp/settings");
    expect(screen.queryByRole("dialog", { name: "All pages" })).toBeNull();
  });

  it("puts the pages after the fifth in a menu on tablets", async () => {
    window.history.replaceState(null, "", "/projects/mvp");
    render(<App />);

    const more = await screen.findByRole("button", { name: "More" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    const menu = screen.getByRole("menu", { name: "More" });
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toEqual(["Settings"]);
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Settings" }));
    expect(window.location.pathname).toBe("/projects/mvp/settings");
    expect(screen.queryByRole("menu", { name: "More" })).toBeNull();
  });

  it("switches projects from the name in the top bar, and goes back to the list", async () => {
    window.history.replaceState(null, "", "/projects/mvp/board");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Switch project" }));
    const sheet = screen.getByRole("dialog", { name: "Switch project" });
    expect(
      within(sheet)
        .getByRole("button", { name: /^Cloudflare Native MVP/ })
        .getAttribute("aria-current"),
    ).toBe("page");
    fireEvent.click(within(sheet).getByRole("button", { name: /^Billing API/ }));
    expect(window.location.pathname).toBe("/projects/billing");
    expect(screen.queryByRole("dialog", { name: "Switch project" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Back to projects" }));
    expect(window.location.pathname).toBe("/projects");
  });

  it("reaches the personal and organization settings from the avatar in the top bar", async () => {
    window.history.replaceState(null, "", "/projects");
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Account and settings" }));
    const sheet = screen.getByRole("dialog", { name: "Local User" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Organization" }));
    expect(window.location.pathname).toBe("/settings");
    expect(screen.queryByRole("dialog", { name: "Local User" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Account and settings" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Local User" })).getByRole("button", { name: "Personal settings" }),
    );
    expect(window.location.pathname).toBe("/account");
  });

  it("puts the bell with the unread count in the top bar of every page, projects or not", async () => {
    window.history.replaceState(null, "", "/my-tasks");
    render(<App />);

    // The bar is the header around the page's title.
    const title = await screen.findByRole("heading", { level: 1, name: "My tasks" });
    const topBar = title.closest("header") as HTMLElement;
    fireEvent.click(await within(topBar).findByRole("button", { name: "Inbox (3 unread)" }));
    expect(window.location.pathname).toBe("/inbox");

    cleanup();
    window.history.replaceState(null, "", "/projects/mvp");
    render(<App />);
    const projectTitle = await screen.findByRole("heading", { level: 1, name: "Cloudflare Native MVP" });
    expect(
      await within(projectTitle.closest("header") as HTMLElement).findByRole("button", { name: "Inbox (3 unread)" }),
    ).toBeTruthy();
  });

  it("goes to the person's own tasks from the logo and organization name in the sidebar", async () => {
    window.history.replaceState(null, "", "/projects");
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: /^My tasks: ProjectFlare/ }));
    expect(window.location.pathname).toBe("/my-tasks");
  });
});
