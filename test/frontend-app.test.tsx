// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/app/app";

const responses: Record<string, unknown> = {
  "/api/me": { id: "usr_1", name: "Local User", email: "local@example.com", group: null },
  "/api/workspaces": [{ id: "ws_demo", name: "Demo Workspace", my_role: "owner" }],
  "/api/workspaces/ws_demo/projects": [
    {
      id: "prj_1",
      workspace_id: "ws_demo",
      my_role: "admin",
      name: "Cloudflare Native MVP",
      slug: "mvp",
      description: "A real project dashboard",
      status: "active",
      starts_on: "2026-06-01",
      due_on: "2026-07-15",
      github_repository_url: null,
    },
  ],
  "/api/plugins/catalog": [
    {
      id: "projectflare-demo-plugin",
      name: "ProjectFlare Demo Plugin",
      version: "0.1.0",
      description: "A first-party sample plugin",
      entrypoint: "builtin:projectflare-demo-plugin",
      capabilities: ["routes:register", "hooks.lifecycle:register", "storage:kv"],
      hooks: ["plugin:install"],
      routes: [{ name: "status", method: "POST", description: "Status route" }],
      storage: [{ name: "kv", indexes: ["key"] }],
    },
  ],
  "/api/workspaces/ws_demo/plugins": [
    {
      workspace_id: "ws_demo",
      plugin_id: "projectflare-demo-plugin",
      version: "0.1.0",
      enabled: 1,
      capabilities_json: '["routes:register","hooks.lifecycle:register","storage:kv"]',
      settings_json: null,
      installed_at: "2026-06-12T00:00:00.000Z",
      updated_at: "2026-06-12T00:00:00.000Z",
      descriptor: {
        id: "projectflare-demo-plugin",
        name: "ProjectFlare Demo Plugin",
        version: "0.1.0",
        description: "A first-party sample plugin",
        entrypoint: "builtin:projectflare-demo-plugin",
        capabilities: ["routes:register", "hooks.lifecycle:register", "storage:kv"],
      },
    },
  ],
  "/api/workspaces/ws_demo/plugins/projectflare-demo-plugin/routes/status": {
    plugin: { id: "projectflare-demo-plugin", enabled: true },
    workspaceId: "ws_demo",
    input: { projectId: "prj_1" },
  },
  "/api/projects/prj_1/statuses": [
    {
      id: "todo",
      project_id: "prj_1",
      name: "Todo",
      color: "#64748b",
      position: 1,
      is_done: 0,
      is_archived: 0,
      created_at: "2026-06-12T00:00:00.000Z",
      updated_at: "2026-06-12T00:00:00.000Z",
    },
    {
      id: "in_progress",
      project_id: "prj_1",
      name: "In Progress",
      color: "#2563eb",
      position: 2,
      is_done: 0,
      is_archived: 0,
      created_at: "2026-06-12T00:00:00.000Z",
      updated_at: "2026-06-12T00:00:00.000Z",
    },
    {
      id: "done",
      project_id: "prj_1",
      name: "Done",
      color: "#16a34a",
      position: 3,
      is_done: 1,
      is_archived: 0,
      created_at: "2026-06-12T00:00:00.000Z",
      updated_at: "2026-06-12T00:00:00.000Z",
    },
  ],
  "/api/projects/prj_1/tasks": [
    {
      id: "tsk_1",
      project_id: "prj_1",
      title: "Design React shell",
      description: "Replace inline HTML with Vite assets",
      status: "in_progress",
      priority: "high",
      assignee_user_id: "usr_1",
      assignee_name: "Local User",
      parent_task_id: null,
      category_id: "cat_product",
      category_name: "Product",
      category_color: "#16a34a",
      milestone_id: "ms_mvp",
      milestone_name: "MVP",
      milestone_due_on: "2026-07-15",
      tags: ["react", "ui"],
      starts_on: "2026-06-10",
      due_on: "2026-06-18",
      progress: 60,
      source: "app",
    },
    {
      id: "tsk_2",
      project_id: "prj_1",
      title: "Wire child tasks",
      description: "Nest related work under a parent",
      status: "todo",
      priority: "medium",
      assignee_user_id: null,
      assignee_name: null,
      parent_task_id: "tsk_1",
      category_id: "cat_product",
      category_name: "Product",
      category_color: "#16a34a",
      milestone_id: "ms_mvp",
      milestone_name: "MVP",
      milestone_due_on: "2026-07-15",
      tags: ["nesting"],
      starts_on: null,
      due_on: null,
      progress: 10,
      source: "app",
    },
  ],
  "/api/projects/prj_1/dependencies": [],
  "/api/tasks/tsk_1/history": [],
  "/api/projects/prj_1/metrics": {
    days: 30,
    since: "2026-05-12 00:00:00",
    completedCount: 0,
    medianLeadTimeHours: null,
    medianCycleTimeHours: null,
    reworkCount: 0,
    hoursInStatus: {},
    throughput: [],
  },
  "/api/projects/prj_1/wiki": [
    {
      id: "wiki_1",
      project_id: "prj_1",
      title: "Architecture",
      slug: "architecture",
      body_markdown: "# Architecture",
      updated_at: "2026-06-11T00:00:00.000Z",
    },
  ],
  "/api/workspaces/ws_demo/github/repositories": [],
  "/api/projects/prj_1/github/events": [],
  "/api/projects/prj_1/webhook-endpoints": [],
  "/api/projects/prj_1/notification-channels": [],
  "/api/projects/prj_1/notifications": [],
  "/api/tasks/tsk_1/comments": [],
  "/api/wiki/wiki_1/revisions": [],
};

/** Per-test replacements for the mocked API responses. */
let overrides: Record<string, unknown> = {};

const people = {
  "/api/workspaces/ws_demo/members": [
    { user_id: "usr_1", email: "local@example.com", name: "Local User", role: "owner", created_at: "2026-06-01" },
    { user_id: "usr_2", email: "dev@example.com", name: "Dev", role: "member", created_at: "2026-06-02" },
  ],
  "/api/workspaces/ws_demo/invitations": [
    {
      id: "inv_1",
      workspace_id: "ws_demo",
      email: "new@example.com",
      role: "member",
      project_id: null,
      project_role: null,
      invited_by_name: "Local User",
      expires_at: "2026-12-15T00:00:00.000Z",
      created_at: "2026-12-08T00:00:00.000Z",
    },
  ],
  "/api/projects/prj_1/members": [
    {
      user_id: "usr_1",
      email: "local@example.com",
      name: "Local User",
      role: "admin",
      workspace_role: "owner",
      created_at: "2026-06-01",
    },
    {
      user_id: "usr_2",
      email: "dev@example.com",
      name: "Dev",
      role: "viewer",
      workspace_role: "member",
      created_at: "2026-06-02",
    },
  ],
};

/** Opens a project from the list in the sidebar (in any language). */
function switchProject(name: string) {
  const list = screen
    .getAllByRole("navigation")
    .find((nav) => /^(Projects|プロジェクト)$/.test(nav.getAttribute("aria-label") ?? ""));
  if (!list) throw new Error("no project list");
  fireEvent.click(within(list).getByRole("button", { name: new RegExp(`^${name}`) }));
}

describe("React app", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("projectflare.locale", "en");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
        const url = (path.startsWith("http") ? new URL(path).pathname : path).split("?")[0];
        // Updates echo the patch back, like the API does with the saved task.
        if (init?.method === "PATCH") {
          const patch = JSON.parse(String(init.body ?? "{}"));
          return new Response(JSON.stringify({ id: url.split("/").pop(), ...patch }), {
            headers: { "content-type": "application/json" },
          });
        }
        const response = overrides[`${init?.method ?? "GET"} ${url}`] ?? overrides[url];
        const body =
          typeof response === "function" ? response(init) : (response ?? responses[url as keyof typeof responses]);
        if (!body) {
          return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
        }
        return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
      }),
    );
  });

  afterEach(() => {
    overrides = {};
    cleanup();
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("renders the project dashboard from API data", async () => {
    overrides = people;
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Recent updates" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Tasks/ }));
    expect(await screen.findByText("Design React shell")).toBeTruthy();
    expect(screen.getAllByText("Local User").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("react").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "New task" }));
    expect(window.location.pathname).toBe("/projects/mvp/tasks/new");
    expect(screen.getByRole("region", { name: "New task" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Parent task" })).toBeTruthy();
    expect(screen.getByLabelText("Assignee")).toBeTruthy();
    expect(screen.getByLabelText("Category")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Tasks/ }));
    // A click on a task's row opens it in a drawer from the side; "Open page" goes to its own page.
    const row = (await screen.findByRole("link", { name: /^Design React shell/ })).closest("tr") as HTMLElement;
    fireEvent.click(row.querySelectorAll("td")[1] as HTMLElement);
    const drawer = await screen.findByRole("dialog", { name: "Design React shell" });
    await waitFor(() => expect(window.location.search).toContain("task=tsk_1"));
    expect(window.location.pathname).toBe("/projects/mvp/tasks");
    fireEvent.click(within(drawer).getByRole("button", { name: "Open page" }));
    expect(await screen.findByRole("heading", { name: "Design React shell" })).toBeTruthy();
    expect(window.location.pathname).toBe("/projects/mvp/tasks/tsk_1");
    expect(screen.getByRole("region", { name: "Comments" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Subtasks" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    // The properties are edited in place; each change sends only that field.
    const details = screen.getByRole("region", { name: "Details" });
    fireEvent.change(within(details).getByRole("combobox", { name: "Status" }), { target: { value: "done" } });
    await waitFor(() => {
      const patch = vi
        .mocked(fetch)
        .mock.calls.find(([url, init]) => String(url).endsWith("/api/tasks/tsk_1") && init?.method === "PATCH");
      expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ status: "done" });
    });
    // The assignee is picked from the project's members and sent by id.
    vi.mocked(fetch).mockClear();
    const assignee = within(screen.getByRole("region", { name: "Details" })).getByRole("combobox", {
      name: "Assignee",
    });
    await waitFor(() => expect(within(assignee).getByRole("option", { name: "Dev" })).toBeTruthy());
    fireEvent.change(assignee, { target: { value: "usr_2" } });
    await waitFor(() => {
      const patch = vi
        .mocked(fetch)
        .mock.calls.find(([url, init]) => String(url).endsWith("/api/tasks/tsk_1") && init?.method === "PATCH");
      expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ assigneeUserId: "usr_2" });
    });
    vi.mocked(fetch).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(window.location.pathname).toBe("/projects/mvp/tasks/tsk_1/edit");
    const title = screen.getByRole("textbox", { name: "Task title" }) as HTMLInputElement;
    expect(title.value).toBe("Design React shell");
    fireEvent.change(title, { target: { value: "Design React shell v2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      const patch = vi
        .mocked(fetch)
        .mock.calls.find(([url, init]) => String(url).endsWith("/api/tasks/tsk_1") && init?.method === "PATCH");
      expect(JSON.parse(String(patch?.[1]?.body))).toMatchObject({ title: "Design React shell v2" });
    });
    await waitFor(() => expect(window.location.pathname).toBe("/projects/mvp/tasks/tsk_1"));
    fireEvent.click(screen.getByRole("button", { name: "Back to tasks" }));
    expect(window.location.pathname).toBe("/projects/mvp/tasks");
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Integrations/ }),
    );
    expect(screen.getByRole("region", { name: "Linked repositories" })).toBeTruthy();
    expect(screen.queryByPlaceholderText("Slack Incoming Webhook URL")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByPlaceholderText("Slack Incoming Webhook URL")).toBeTruthy();
    expect(screen.getByDisplayValue("Slack")).toBeTruthy();
    expect(screen.getAllByText("Demo Workspace").length).toBeGreaterThan(0);
    expect(within(screen.getByRole("navigation", { name: "Primary" })).getByText("Overview")).toBeTruthy();
  });

  it("lets each person rearrange and hide the overview's cards", async () => {
    window.history.replaceState(null, "", "/projects/mvp");
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit layout" }));
    const flow = screen.getByRole("group", { name: "Flow metrics" });
    fireEvent.click(within(flow).getByRole("button", { name: "Move up" }));
    const about = screen.getByRole("group", { name: "About this project" });
    fireEvent.click(within(about).getByRole("button", { name: "Hide" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.queryByRole("region", { name: "About this project" })).toBeNull();
    expect(JSON.parse(localStorage.getItem("projectflare.overview-layout") ?? "{}")).toMatchObject({
      main: ["stats", "milestones", "byStatus", "flow", "byMember"],
      hidden: ["about"],
    });

    fireEvent.click(screen.getByRole("button", { name: "Edit layout" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(await screen.findByRole("region", { name: "About this project" })).toBeTruthy();
    expect(localStorage.getItem("projectflare.overview-layout")).toBeNull();
  });

  it("lets each person reorder the projects in the sidebar", async () => {
    const first = (responses["/api/workspaces/ws_demo/projects"] as Record<string, unknown>[])[0];
    overrides["/api/workspaces/ws_demo/projects"] = [
      first,
      { ...first, id: "prj_2", name: "Second Project", slug: "second" },
    ];
    render(<App />);

    const list = await screen.findByRole("navigation", { name: "Projects" });
    // The projects themselves, not their chevrons or their pages.
    const names = () =>
      within(list)
        .getAllByRole("button")
        .filter((item) => item.getAttribute("draggable") === "true")
        .map((item) => item.getAttribute("title"));
    await waitFor(() => expect(names()[1]).toBe("Second Project"));
    const second = within(list).getByRole("button", { name: /^Second Project/ });
    expect(second.getAttribute("aria-keyshortcuts")).toBe("Alt+ArrowUp Alt+ArrowDown");
    fireEvent.keyDown(second, { key: "ArrowUp", altKey: true });

    await waitFor(() => expect(names()[0]).toBe("Second Project"));
    expect(JSON.parse(localStorage.getItem("projectflare.project-order.ws_demo") ?? "[]")).toEqual(["prj_2", "prj_1"]);
    // One project is open at a time: opening another closes the current one.
    expect(within(list).getByRole("group", { name: "Cloudflare Native MVP pages" })).toBeTruthy();
    fireEvent.click(within(list).getByRole("button", { name: "Show the pages of Second Project" }));
    expect(within(list).getByRole("group", { name: "Second Project pages" })).toBeTruthy();
    expect(within(list).queryByRole("group", { name: "Cloudflare Native MVP pages" })).toBeNull();
  });

  it("searches tasks on the task list page", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Tasks/ }));
    expect(await screen.findByText("Design React shell")).toBeTruthy();
    // Child tasks are folded under their parent until expanded.
    expect(screen.queryByText("Wire child tasks")).toBeNull();
    const toggle = screen.getByRole("button", { name: "Show 1 subtasks" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(screen.getByText("Wire child tasks")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hide subtasks" }));
    expect(screen.queryByText("Wire child tasks")).toBeNull();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search tasks" }), { target: { value: "react" } });
    expect(screen.getByText("Design React shell")).toBeTruthy();
    expect(screen.queryByText("Wire child tasks")).toBeNull();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search tasks" }), { target: { value: "nothing-matches" } });
    expect(screen.getByText("No tasks match.")).toBeTruthy();
  });

  it("pages through long task lists", async () => {
    const original = responses["/api/projects/prj_1/tasks"];
    const base = (original as Array<Record<string, unknown>>)[1];
    responses["/api/projects/prj_1/tasks"] = Array.from({ length: 120 }, (_, index) => ({
      ...base,
      id: `tsk_page_${index}`,
      title: `Paged task ${index + 1}`,
      parent_task_id: null,
    }));
    try {
      render(<App />);
      expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
      fireEvent.click(
        within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Tasks/ }),
      );

      expect(await screen.findByText("1–50 of 120")).toBeTruthy();
      expect(screen.getByText("Paged task 50")).toBeTruthy();
      expect(screen.queryByText("Paged task 51")).toBeNull();

      const pages = screen.getByRole("navigation", { name: "Task pages" });
      fireEvent.click(within(pages).getByRole("button", { name: "3" }));
      expect(screen.getByText("101–120 of 120")).toBeTruthy();
      expect(screen.getByText("Paged task 120")).toBeTruthy();
      expect(within(pages).getByRole("button", { name: "Next page" })).toHaveProperty("disabled", true);

      fireEvent.change(screen.getByRole("searchbox", { name: "Search tasks" }), { target: { value: "11" } });
      expect(screen.getByText("1–11 of 11")).toBeTruthy();
      expect(screen.queryByRole("navigation", { name: "Task pages" })).toBeNull();
    } finally {
      responses["/api/projects/prj_1/tasks"] = original;
    }
  });

  it("shows scheduled tasks on the Gantt chart", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Gantt/ }));

    const chart = await screen.findByRole("figure", { name: "Gantt chart" });
    expect(screen.getByText("1 of 2 scheduled")).toBeTruthy();
    expect(within(chart).getByRole("button", { name: "Design React shell" })).toBeTruthy();
    expect(within(chart).queryByRole("button", { name: "Wire child tasks" })).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: "Show unscheduled" }));
    expect(within(chart).getByRole("button", { name: "Wire child tasks" })).toBeTruthy();
    expect(within(chart).getByText("No dates")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Dependencies/ }));
    const dependencyDialog = screen.getByRole("dialog", { name: "Dependencies" });
    expect(within(dependencyDialog).getByRole("combobox", { name: "Do first" })).toBeTruthy();
    expect(within(dependencyDialog).getByRole("combobox", { name: "Then start" })).toBeTruthy();
    fireEvent.click(within(dependencyDialog).getByRole("button", { name: "Dismiss" }));

    fireEvent.click(within(chart).getByRole("button", { name: "Design React shell" }));
    expect(await screen.findByRole("heading", { name: "Design React shell" })).toBeTruthy();
  });

  it("moves a Gantt bar with the keyboard and saves the new dates", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Gantt/ }));
    const chart = await screen.findByRole("figure", { name: "Gantt chart" });
    const bar = within(chart).getByRole("button", { name: /^Design React shell: / });
    fireEvent.keyDown(bar, { key: "ArrowRight" });

    await waitFor(() => {
      const patch = vi
        .mocked(fetch)
        .mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === "PATCH");
      expect(patch).toBeTruthy();
      const body = JSON.parse(String((patch?.[1] as RequestInit | undefined)?.body));
      expect(Object.keys(body)).toEqual(expect.arrayContaining(["startsOn", "dueOn"]));
    });
  });

  it("shows tasks as a board on their own page", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Board/ }));
    expect(await screen.findByRole("region", { name: "Todo" })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull();

    // Dropping a card on another column moves the task there.
    const store = new Map<string, string>();
    const dataTransfer = {
      types: [] as string[],
      setData(type: string, value: string) {
        store.set(type, value);
        this.types.push(type);
      },
      getData: (type: string) => store.get(type) ?? "",
      dropEffect: "",
      effectAllowed: "",
    };
    const card = within(screen.getByRole("region", { name: "In Progress" })).getByRole("article");
    fireEvent.dragStart(card, { dataTransfer });
    fireEvent.dragOver(screen.getByRole("region", { name: "Done" }), { dataTransfer });
    fireEvent.drop(screen.getByRole("region", { name: "Done" }), { dataTransfer });
    await waitFor(() =>
      expect(vi.mocked(fetch)).toHaveBeenCalledWith(
        "/api/tasks/tsk_1",
        expect.objectContaining({ method: "PATCH", body: JSON.stringify({ status: "done", progress: 100 }) }),
      ),
    );
    // The mocked API still returns the old status, so the card goes back once the project reloads.
    await waitFor(() =>
      expect(
        within(screen.getByRole("region", { name: "In Progress" })).getByRole("button", { name: "Design React shell" }),
      ).toBeTruthy(),
    );

    // A task opens in a drawer from the side, keeping the board in place.
    fireEvent.click(
      within(screen.getByRole("region", { name: "In Progress" })).getByRole("button", { name: "Design React shell" }),
    );
    const drawer = await screen.findByRole("dialog", { name: "Design React shell" });
    expect(window.location.pathname).toBe("/projects/mvp/board");
    await waitFor(() => expect(window.location.search).toContain("task=tsk_1"));
    expect(within(drawer).getByRole("region", { name: "Comments" })).toBeTruthy();
    fireEvent.click(within(drawer).getAllByRole("button", { name: "Dismiss" })[0]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("adds a task from a board column with that column's status", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Board/ }));
    const done = await screen.findByRole("region", { name: "Done" });
    fireEvent.click(within(done).getByRole("button", { name: "Add task" }));
    expect(window.location.pathname).toBe("/projects/mvp/tasks/new");
    expect(window.location.search).toBe("?status=done");
    expect(await screen.findByRole("region", { name: "New task" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveProperty("value", "done");
  });

  it("explains the due-soon filter and offers fit and today on the Gantt chart", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Tasks/ }));
    // The status filter's option says what "due soon" means.
    const [dueSoon] = await screen.findAllByRole("option", { name: /^Due soon/ });
    expect(dueSoon?.getAttribute("title")).toBe("Tasks due within 4 days");

    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Gantt/ }));
    const chart = await screen.findByRole("figure", { name: "Gantt chart" });
    expect(within(chart).getAllByTitle("Design React shell").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Go to today" }));
    fireEvent.click(screen.getByRole("button", { name: "Fit all" }));
    expect(screen.getByRole("figure", { name: "Gantt chart" })).toBeTruthy();
  });

  it("offers a bottom tab bar for small screens: my tasks, projects, search and the inbox", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    const bottomBar = screen.getByRole("navigation", { name: "Main menu" });
    // Inside a project, "Projects" is the current tab.
    expect(within(bottomBar).getByRole("button", { name: "Projects" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(within(bottomBar).getByRole("button", { name: "Search" }));
    expect(await screen.findByRole("combobox", { name: "Search or jump to" })).toBeTruthy();
    expect(within(bottomBar).getByRole("button", { name: "Search" }).getAttribute("aria-current")).toBe("page");
    // Going to another page from the tab bar closes the search.
    fireEvent.click(within(bottomBar).getByRole("button", { name: "My tasks" }));
    expect(window.location.pathname).toBe("/my-tasks");
    expect(screen.queryByRole("combobox", { name: "Search or jump to" })).toBeNull();
    fireEvent.click(within(bottomBar).getByRole("button", { name: "Inbox" }));
    expect(window.location.pathname).toBe("/inbox");
  });

  it("lists the projects in the sidebar and their pages as tabs in the header", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    const projects = screen.getByRole("navigation", { name: "Projects" });
    // The current project is open in the sidebar, with its pages under it; the page shown is marked.
    expect(
      within(projects)
        .getByRole("button", { name: "Hide the pages of Cloudflare Native MVP" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    const pages = within(projects).getByRole("group", { name: "Cloudflare Native MVP pages" });
    expect(within(pages).getByRole("button", { name: "Overview" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(within(pages).getByRole("button", { name: "Board" }));
    await waitFor(() => expect(window.location.pathname).toBe("/projects/mvp/board"));
    // Closing it keeps it closed, and marks the project itself as the current one.
    fireEvent.click(within(projects).getByRole("button", { name: "Hide the pages of Cloudflare Native MVP" }));
    expect(within(projects).queryByRole("group", { name: "Cloudflare Native MVP pages" })).toBeNull();
    expect(
      within(projects)
        .getByRole("button", { name: /^Cloudflare Native MVP/ })
        .getAttribute("aria-current"),
    ).toBe("page");
    // Clicking the project opens it again.
    fireEvent.click(within(projects).getByRole("button", { name: /^Cloudflare Native MVP/ }));
    expect(within(projects).getByRole("group", { name: "Cloudflare Native MVP pages" })).toBeTruthy();
    // Search and the pages across projects come first; the project's own pages are tabs in its header.
    expect(
      screen.getByRole("button", { name: /^Search or jump to/ }).compareDocumentPosition(projects) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const tabs = screen.getByRole("navigation", { name: "Primary" });
    expect(
      within(tabs)
        .getByRole("button", { name: /Overview/ })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.getByRole("button", { name: "New project" })).toBeTruthy();
  });

  it("jumps to a task with the command palette (⌘K)", async () => {
    overrides = {
      "/api/workspaces/ws_demo/tasks": () => ({ tasks: responses["/api/projects/prj_1/tasks"], truncated: false }),
    };
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    fireEvent.keyDown(document, { key: "k", metaKey: true });
    const search = await screen.findByRole("combobox", { name: "Search or jump to" });
    const first = (responses["/api/projects/prj_1/tasks"] as { id: string; title: string }[])[0];
    fireEvent.change(search, { target: { value: first?.title ?? "" } });
    expect(await screen.findByRole("option", { name: new RegExp(first?.title ?? "") })).toBeTruthy();
    fireEvent.keyDown(search, { key: "Enter" });
    await waitFor(() => expect(window.location.pathname).toContain(`/tasks/${first?.id}`));
    expect(screen.queryByRole("combobox", { name: "Search or jump to" })).toBeNull();
  });

  it("opens the selected project from /, and lists every project on /projects", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    await waitFor(() => expect(window.location.pathname).toBe("/projects/mvp"));
    // Projects are picked in the sidebar (or on /projects); they are not among the project's pages.
    expect(
      within(screen.getByRole("navigation", { name: "Primary" })).queryByRole("button", { name: /Projects/ }),
    ).toBeNull();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Main menu" })).getByRole("button", { name: "Projects" }),
    );
    expect(window.location.pathname).toBe("/projects");
    expect(await screen.findByRole("heading", { name: "Projects", level: 1 })).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Primary" })).toBeNull();
  });

  it("switches the UI language to Japanese", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    // The language is a personal setting: the signed-in card in the sidebar opens them.
    fireEvent.click(screen.getByRole("button", { name: "Personal settings" }));
    fireEvent.change(await screen.findByRole("combobox", { name: "Language" }), { target: { value: "ja" } });
    expect(within(screen.getByRole("navigation", { name: "Organization" })).getByText("組織設定")).toBeTruthy();
    switchProject("Cloudflare Native MVP");

    expect(within(screen.getByRole("navigation", { name: "Primary" })).getByText("概要")).toBeTruthy();
    expect(within(screen.getByRole("navigation", { name: "Primary" })).getByText("タスク一覧")).toBeTruthy();
    expect(document.documentElement.lang).toBe("ja");
  });

  it("lets people rename themselves in their personal settings", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Personal settings" }));
    expect(window.location.pathname).toBe("/account");
    const form = await screen.findByRole("form", { name: "Profile" });
    // The email comes from Cloudflare Access: shown as text, not as a field that looks editable.
    expect(within(form).queryByRole("textbox", { name: "Email" })).toBeNull();
    expect(within(form).getByText("local@example.com")).toBeTruthy();
    expect(within(form).getByRole("button", { name: "Save" })).toHaveProperty("disabled", true);
    fireEvent.change(within(form).getByRole("textbox", { name: "Display name" }), { target: { value: "  Ada  " } });
    expect(within(form).getByRole("button", { name: "Save" })).toHaveProperty("disabled", false);
    fireEvent.click(within(form).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      const patch = vi
        .mocked(fetch)
        .mock.calls.find(([url, init]) => String(url).endsWith("/api/me") && init?.method === "PATCH");
      expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ name: "  Ada  " });
    });
    // Where they belong, with their role.
    expect(screen.getByRole("list", { name: "Projects" })).toBeTruthy();
  });

  it("supports RTL locales", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    // The language is a personal setting: the signed-in card in the sidebar opens them.
    fireEvent.click(screen.getByRole("button", { name: "Personal settings" }));
    fireEvent.change(await screen.findByRole("combobox", { name: "Language" }), { target: { value: "ar" } });
    switchProject("Cloudflare Native MVP");

    expect(within(screen.getByRole("navigation", { name: "Primary" })).getByText("نظرة عامة")).toBeTruthy();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
  });

  it("shows installed plugins and invokes a plugin route", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP" })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: /Plugins/ }),
    );

    expect(screen.getByText("Plugin Catalog")).toBeTruthy();
    expect((await screen.findAllByText("ProjectFlare Demo Plugin")).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: /Run status/ }));

    expect(await screen.findByText(/projectflare-demo-plugin/)).toBeTruthy();
  });

  it("hides editing from project viewers", async () => {
    overrides = {
      "/api/workspaces": [{ id: "ws_demo", name: "Demo Workspace", my_role: "member" }],
      "/api/workspaces/ws_demo/projects": (responses["/api/workspaces/ws_demo/projects"] as object[]).map(
        (project) => ({
          ...project,
          my_role: "viewer",
        }),
      ),
    };
    window.history.replaceState(null, "", "/projects/prj_1/tasks/tsk_1");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Design React shell" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "New task" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Send comment" })).toBeNull();
    // Status and priority are shown, not edited (editors change them in the comment box).
    expect(screen.queryByRole("combobox", { name: "Status" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit dependencies" })).toBeNull();
    // Integrations hold secrets: project admins only.
    expect(within(screen.getByRole("navigation", { name: "Primary" })).queryByText("Integrations")).toBeNull();
  });

  it("tells people outside every organization to ask for an invitation", async () => {
    overrides = { "/api/workspaces": [] };
    render(<App />);
    expect(await screen.findByRole("heading", { name: "You're not in an organization yet" })).toBeTruthy();
  });

  it("shows only the organization's navigation on pages outside a project", async () => {
    window.history.replaceState(null, "", "/settings");
    render(<App />);

    // The project's pages are not offered: the page clearly belongs to the organization, which is highlighted.
    const organization = within(await screen.findByRole("navigation", { name: "Organization" }));
    expect(organization.getByRole("button", { name: /Organization/ }).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("navigation", { name: "Primary" })).toBeNull();
    expect(screen.queryByRole("button", { name: "New task" })).toBeNull();
    // No project in the list is current, and each leads back into one.
    const projects = await screen.findByRole("navigation", { name: "Projects" });
    expect(within(projects).queryByRole("button", { current: "page" })).toBeNull();
    switchProject("Cloudflare Native MVP");
    expect(window.location.pathname).toBe("/projects/mvp");
    expect(await screen.findByRole("navigation", { name: "Primary" })).toBeTruthy();
  });

  it("offers New task only on task pages", async () => {
    window.history.replaceState(null, "", "/projects/mvp/board");
    render(<App />);

    expect(await screen.findByRole("button", { name: "New task" })).toBeTruthy();
    for (const view of [/Wiki/, /Members/, /Plugins/]) {
      fireEvent.click(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("button", { name: view }));
      expect(screen.queryByRole("button", { name: "New task" })).toBeNull();
    }
  });

  it("shows a wiki page's title once and keeps the slug in the advanced settings", async () => {
    window.history.replaceState(null, "", "/projects/mvp/wiki");
    render(<App />);

    // The body opens with "# Architecture", the same as the title: it is not repeated.
    const heading = await screen.findByRole("heading", { name: "Architecture" });
    expect(heading.tagName).toBe("H2");
    expect(screen.getAllByRole("heading", { name: "Architecture" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "New task" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const slug = (await screen.findByRole("textbox", { name: "slug" })) as HTMLInputElement;
    expect(slug.value).toBe("architecture");
    expect(slug.closest("details")?.open).toBe(false);
    // The editor holds the body without the H1 that repeats the title field.
    await waitFor(() => expect(document.querySelector('input[name="body_markdown"]')).not.toBeNull());
    expect(document.querySelector<HTMLInputElement>('input[name="body_markdown"]')?.value).toBe("");
    expect(screen.queryByRole("heading", { name: "Architecture" })).toBeNull();
  });

  it("shows the MCP endpoint as text and opens the token form on demand", async () => {
    overrides = { "/api/workspaces/ws_demo/api-tokens": [] };
    window.history.replaceState(null, "", "/account");
    render(<App />);

    expect(await screen.findByText(`${window.location.origin}/mcp`)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy: MCP endpoint" })).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Create token" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create token" }));
    const form = screen.getByRole("form", { name: "Create token" });
    const submit = within(form).getByRole("button", { name: "Create token" });
    expect(submit).toHaveProperty("disabled", true);
    fireEvent.change(within(form).getByRole("textbox", { name: "Name" }), { target: { value: "Laptop" } });
    expect(submit).toHaveProperty("disabled", false);
    fireEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form", { name: "Create token" })).toBeNull();
  });

  it("puts the organization settings at the bottom of the sidebar, apart from the project pages", async () => {
    render(<App />);

    const primary = within(await screen.findByRole("navigation", { name: "Primary" }));
    expect(await primary.findByRole("button", { name: /Overview/ })).toBeTruthy();
    expect(primary.queryByRole("button", { name: /Organization/ })).toBeNull();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Organization" })).getByRole("button", { name: /Organization/ }),
    );
    expect(window.location.pathname).toBe("/settings");
  });

  it("names projects by slug in URLs, and moves old links with the id to it", async () => {
    window.history.replaceState(null, "", "/projects/prj_1/board?view=compact");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    await waitFor(() => expect(window.location.pathname).toBe("/projects/mvp/board"));
    expect(window.location.search).toBe("?view=compact");
  });

  it("creates a project on its own page, with its URL and members", async () => {
    const created = {
      ...(responses["/api/workspaces/ws_demo/projects"] as object[])[0],
      id: "prj_2",
      name: "Launch Site",
      slug: "launch-site",
    };
    let list = responses["/api/workspaces/ws_demo/projects"] as object[];
    overrides = {
      ...people,
      "/api/workspaces/ws_demo/projects": () => list,
      "POST /api/workspaces/ws_demo/projects": () => {
        list = [created, ...list];
        return created;
      },
    };
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New project" }));
    expect(window.location.pathname).toBe("/projects/new");
    const form = await screen.findByRole("form", { name: "New project" });
    expect(screen.queryByRole("button", { name: "New task" })).toBeNull();

    // The URL follows the name until it is edited.
    fireEvent.change(within(form).getByRole("textbox", { name: "Project name" }), {
      target: { value: "Launch Site!" },
    });
    expect(within(form).getByRole("textbox", { name: "URL" })).toHaveProperty("value", "launch-site");
    expect(within(form).getByText("Opens at /projects/launch-site.")).toBeTruthy();
    // The creator is the admin; the organization's owners are admins everywhere; others get a role here.
    expect(within(form).queryByRole("listitem", { name: "Local User" })).toBeNull();
    fireEvent.change(await within(form).findByRole("combobox", { name: "Project role: Dev" }), {
      target: { value: "editor" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Create project" }));

    await waitFor(() => expect(window.location.pathname).toBe("/projects/launch-site"));
    const post = vi
      .mocked(fetch)
      .mock.calls.find(
        ([url, init]) => String(url).endsWith("/api/workspaces/ws_demo/projects") && init?.method === "POST",
      );
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
      name: "Launch Site!",
      slug: "launch-site",
      members: [{ userId: "usr_2", role: "editor" }],
    });
    expect(await screen.findByRole("heading", { name: "Launch Site", level: 1 })).toBeTruthy();
  });

  it("manages organization members and invitations", async () => {
    overrides = people;
    window.history.replaceState(null, "", "/settings?tab=members");
    render(<App />);

    const list = await screen.findByRole("list", { name: "Organization members" });
    expect(await within(list).findByRole("listitem", { name: "Dev" })).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Role: Dev" }), { target: { value: "admin" } });
    await waitFor(() =>
      expect(vi.mocked(fetch)).toHaveBeenCalledWith(
        "/api/workspaces/ws_demo/members/usr_2",
        expect.objectContaining({ method: "PATCH", body: JSON.stringify({ role: "admin" }) }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Invitations" }));
    expect(await screen.findByRole("listitem", { name: "new@example.com" })).toBeTruthy();
  });

  it("shows every project on the roadmap, opening one to its tasks", async () => {
    const tasks = (responses["/api/projects/prj_1/tasks"] as Record<string, unknown>[]).map((task, index) => ({
      ...task,
      starts_on: `2026-06-0${index + 1}`,
      due_on: `2026-06-1${index + 1}`,
    }));
    overrides = { "/api/workspaces/ws_demo/tasks": () => ({ tasks, truncated: false }) };
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Workspace" })).getByRole("button", { name: "Roadmap" }),
    );
    expect(window.location.pathname).toBe("/roadmap");
    const chart = await screen.findByRole("figure", { name: "Roadmap" });
    const projectRow = await within(chart).findByRole("button", { name: "Cloudflare Native MVP" });
    expect(projectRow.getAttribute("aria-expanded")).toBe("false");
    const first = tasks[0] as unknown as { title: string };
    expect(within(chart).queryByRole("button", { name: first.title })).toBeNull();

    fireEvent.click(projectRow);
    expect(await within(chart).findByRole("button", { name: first.title })).toBeTruthy();
    expect(projectRow.getAttribute("aria-expanded")).toBe("true");
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("open")).toBe("prj_1"));
  });

  it("lists my tasks across projects by due date, from the top of the sidebar", async () => {
    const mine = (responses["/api/projects/prj_1/tasks"] as Record<string, unknown>[]).map((task) => ({
      ...task,
      status_is_done: 0,
      status_color: "#2563eb",
    }));
    overrides = {
      ...people,
      "/api/workspaces/ws_demo/tasks": () => ({ tasks: mine, truncated: false }),
    };
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Cloudflare Native MVP", level: 1 })).toBeTruthy();
    // Above the projects: it is not about one project.
    const workspaceNav = screen.getByRole("navigation", { name: "Workspace" });
    expect(
      workspaceNav.compareDocumentPosition(screen.getByRole("navigation", { name: "Projects" })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(within(workspaceNav).getByRole("button", { name: /^My tasks/ }));
    expect(window.location.pathname).toBe("/my-tasks");
    expect(await screen.findByRole("heading", { name: "My tasks", level: 1 })).toBeTruthy();
    // Not inside a project: the switcher shows none, and the project's pages are not offered.
    expect(screen.queryByRole("navigation", { name: "Primary" })).toBeNull();
    const first = mine[0] as unknown as { title: string };
    expect(await screen.findByRole("button", { name: new RegExp(`^${first.title}`) })).toBeTruthy();
    expect(screen.getAllByText("Cloudflare Native MVP").length).toBeGreaterThan(0);

    // Anyone's tasks: the request asks for them, and the assignee column appears.
    fireEvent.change(screen.getByRole("combobox", { name: "Assignee" }), { target: { value: "any" } });
    await waitFor(() =>
      expect(
        vi.mocked(fetch).mock.calls.some(([url]) => String(url).includes("/api/workspaces/ws_demo/tasks?assignee=any")),
      ).toBe(true),
    );
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("assignee")).toBe("any"));
  });

  it("opens a member's page from the organization's members, with the projects they are in", async () => {
    overrides = {
      ...people,
      "/api/workspaces/ws_demo/members/usr_2": {
        member: { user_id: "usr_2", email: "dev@example.com", name: "Dev", role: "member", created_at: "2026-06-02" },
        projects: [
          {
            project_id: "prj_1",
            name: "Cloudflare Native MVP",
            slug: "mvp",
            role: "editor",
            via_workspace: false,
            open_task_count: 3,
          },
        ],
      },
    };
    window.history.replaceState(null, "", "/settings?tab=members");
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Dev" }));
    expect(window.location.pathname).toBe("/settings/members/usr_2");
    const projects = await screen.findByRole("list", { name: "Projects" });
    const row = within(projects).getByRole("listitem", { name: "Cloudflare Native MVP" });
    expect(within(row).getByText("Editor")).toBeTruthy();
    expect(within(row).getByText("3 open tasks assigned")).toBeTruthy();
    // The organization stays the current place in the sidebar.
    expect(
      within(screen.getByRole("navigation", { name: "Organization" }))
        .getByRole("button", { name: /Organization/ })
        .getAttribute("aria-current"),
    ).toBe("page");
    // Their open tasks in that project: the task list, filtered.
    fireEvent.click(within(row).getByRole("button", { name: "Show their tasks" }));
    expect(window.location.pathname).toBe("/projects/mvp/tasks");
    expect(new URLSearchParams(window.location.search).get("q")).toBe("Dev");
  });

  it("lists project members with their roles", async () => {
    overrides = people;
    window.history.replaceState(null, "", "/projects/prj_1/members");
    render(<App />);

    const list = await screen.findByRole("list", { name: "Project members" });
    expect(await within(list).findByRole("listitem", { name: "Dev" })).toBeTruthy();
    // The organization owner is an admin through the organization, so their project role is not editable.
    expect(within(list).getByText("Organization Owner")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Project role: Dev" })).toHaveProperty("value", "viewer");
    // A clear, labelled action removes someone from the project.
    expect(screen.getByRole("button", { name: "Remove: Dev" }).getAttribute("title")).toContain("Remove Dev");
    // New people come into the organization from its settings, not from a project.
    expect(screen.queryByRole("button", { name: "Invite member" })).toBeNull();
    // Adding people and the role guide are tabs of their own.
    expect(screen.queryByRole("form", { name: "Add members" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Roles" }));
    await waitFor(() => expect(window.location.search).toBe("?tab=roles"));
    expect(await screen.findByRole("region", { name: "What each role can do" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add members" }));
    expect(await screen.findByRole("region", { name: "Add members" })).toBeTruthy();
    // An organization admin is sent to the organization's invite form, with this project chosen.
    fireEvent.click(screen.getByRole("button", { name: "Invite to the organization" }));
    expect(window.location.pathname).toBe("/settings");
    const form = await screen.findByRole("form", { name: "Invite to the organization" });
    expect(within(form).getByRole("combobox", { name: "Project to join (optional)" })).toHaveProperty("value", "prj_1");
    expect(within(form).getByRole("combobox", { name: "Project role" })).toHaveProperty("value", "editor");
  });
});

describe("System update", () => {
  const overview = (changes: Record<string, unknown> = {}) => ({
    running: { version: "v1.1.0", build: "111111111111", tag: "v1.1.0", commit_sha: "1".repeat(40) },
    latest: {
      tag: "v1.2.0",
      commit_sha: "2".repeat(40),
      name: "v1.2.0",
      notes: "- Faster boards",
      url: "https://github.com/myzkey/projectflare/releases/tag/v1.2.0",
      published_at: "2026-12-20T00:00:00.000Z",
    },
    checked_at: "2026-12-21T00:00:00.000Z",
    check_error: null,
    update_available: true,
    hook_configured: true,
    active: null,
    updates: [],
    deployments: [],
    ...changes,
  });
  let current: ReturnType<typeof overview>;
  let requestedTag: string | null;

  beforeEach(() => {
    localStorage.setItem("projectflare.locale", "en");
    requestedTag = null;
    current = overview();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
        const url = path.split("?")[0];
        if (url === "/api/system/update" && init?.method === "POST") {
          requestedTag = JSON.parse(String(init.body)).tag;
          current = overview({
            active: {
              id: "upd_1",
              tag: "v1.2.0",
              commit_sha: "2".repeat(40),
              status: "requested",
              requested_at: "2026-12-22T00:00:00.000Z",
            },
          });
        }
        const body = url === "/api/system/update" ? current : responses[url as keyof typeof responses];
        if (!body) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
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

  it("updates to the latest release after a confirmation, then shows the progress", async () => {
    window.history.replaceState(null, "", "/settings?tab=system");
    render(<App />);

    expect(await screen.findByText("v1.2.0 is available.")).toBeTruthy();
    expect(screen.getByText("v1.1.0 (111111111111)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Update now" }));
    fireEvent.click(await screen.findByRole("button", { name: "Update" }));

    expect(await screen.findByText("Updating to v1.2.0")).toBeTruthy();
    expect(screen.getByText("Waiting for the build to start")).toBeTruthy();
    expect(requestedTag).toBe("v1.2.0");
    expect(screen.queryByRole("button", { name: "Update now" })).toBeNull();
  });

  it("says when there is no release, and how to set up the deploy hook", async () => {
    current = overview({ latest: null, update_available: false, hook_configured: false });
    window.history.replaceState(null, "", "/settings?tab=system");
    render(<App />);

    expect(await screen.findByText("There is no official release yet.")).toBeTruthy();
    expect(screen.getByText(/DEPLOY_HOOK_URL/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Update now" })).toBeNull();
  });
});
