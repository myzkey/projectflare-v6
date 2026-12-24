// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/app/app";
import { doneToggle } from "@/features/change-task-status";
import { groupRows, matchesAssignee, matchesQuery, sortTasks } from "@/features/filter-tasks";
import type { Task, TaskStatusDefinition } from "@/shared/api";

const status = (id: string, name: string, position: number, isDone = 0) => ({
  id,
  project_id: "prj_1",
  name,
  color: "#64748b",
  position,
  is_done: isDone,
  is_archived: 0,
  created_at: "2026-06-12T00:00:00.000Z",
  updated_at: "2026-06-12T00:00:00.000Z",
});

const statuses = [status("todo", "Todo", 1), status("in_progress", "In Progress", 2), status("done", "Done", 3, 1)];

const baseTask = {
  project_id: "prj_1",
  description: null,
  priority: "medium",
  assignee_user_id: null,
  assignee_name: null,
  parent_task_id: null,
  category_id: null,
  category_name: null,
  milestone_id: null,
  milestone_name: null,
  tags: [],
  starts_on: null,
  due_on: null,
  progress: 0,
  source: "app",
  github_issue_url: null,
};

const tasks = [
  {
    ...baseTask,
    id: "tsk_1",
    title: "Design React shell",
    task_key: "PF-1",
    status: "in_progress",
    priority: "high",
    assignee_user_id: "usr_1",
    assignee_name: "Local User",
    milestone_name: "MVP",
    tags: ["react"],
    github_issue_url: "https://github.com/acme/flare/pull/214",
  },
  { ...baseTask, id: "tsk_2", title: "Wire child tasks", status: "todo", parent_task_id: "tsk_1" },
  { ...baseTask, id: "tsk_3", title: "Ship it", status: "done", parent_task_id: "tsk_1", progress: 100 },
  { ...baseTask, id: "tsk_4", title: "Write docs", status: "todo", assignee_user_id: "usr_2", assignee_name: "Dev" },
];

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
      description: "",
      status: "active",
      starts_on: null,
      due_on: null,
      github_repository_url: null,
    },
  ],
  "/api/projects/prj_1/statuses": statuses,
  "/api/projects/prj_1/categories": [
    { id: "cat_build", project_id: "prj_1", name: "Build", color: "#2563eb", task_count: 0 },
    { id: "cat_docs", project_id: "prj_1", name: "Docs", color: "#16a34a", task_count: 0 },
  ],
  "/api/projects/prj_1/tasks": tasks,
  "/api/projects/prj_1/dependencies": [],
  "/api/projects/prj_1/members": [],
  "/api/tasks/tsk_1/history": [],
  "/api/tasks/tsk_1/comments": [
    { id: "cmt_1", task_id: "tsk_1", author_name: "Dev", body: "Looks good", created_at: "2026-06-12T10:00:00.000Z" },
  ],
  // Comments and changes together, newest first.
  "/api/tasks/tsk_1/timeline": [
    {
      kind: "comment",
      at: "2026-06-12T10:00:00.000Z",
      comment: {
        id: "cmt_1",
        task_id: "tsk_1",
        author_user_id: "usr_2",
        author_name: "Dev",
        body: "Looks good",
        created_at: "2026-06-12 10:00:00",
        updated_at: "2026-06-12 10:00:00",
      },
    },
    {
      kind: "event",
      at: "2026-06-12T09:59:00.000Z",
      event: {
        id: "evt_1",
        task_id: "tsk_1",
        project_id: "prj_1",
        field: "status",
        old_value: "todo",
        new_value: "done",
        actor_user_id: "usr_1",
        actor_name: "Dev",
        actor_type: "user",
        source: "ui",
        operation_id: "op_1",
        automation_depth: 0,
        occurred_at: "2026-06-12T09:59:00.000Z",
      },
    },
  ],
};

let overrides: Record<string, unknown> = {};

function requests(method: string, path: string) {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([url, init]) => String(url).split("?")[0] === path && (init?.method ?? "GET") === method)
    .map(([, init]) => JSON.parse(String(init?.body ?? "{}")));
}

describe("task list, board and detail panel", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("projectflare.locale", "en");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const path = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
        const url = (path.startsWith("http") ? new URL(path).pathname : path).split("?")[0];
        // An upload: the stored file, with its Markdown.
        if (init?.body instanceof FormData) {
          const file = init.body.get("file") as File;
          return new Response(
            JSON.stringify({ id: "att_1", file_name: file.name, markdown: `![${file.name}](/files/att_1)` }),
            { headers: { "content-type": "application/json" } },
          );
        }
        if (init?.method === "PATCH" || init?.method === "POST") {
          const body = JSON.parse(String(init.body ?? "{}"));
          return new Response(JSON.stringify({ id: url.split("/").pop(), ...body }), {
            headers: { "content-type": "application/json" },
          });
        }
        const body = overrides[url] ?? responses[url];
        if (!body) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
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

  it("lets the author edit their own comment in place, and marks an edited one", async () => {
    overrides = {
      "/api/tasks/tsk_1/timeline": [
        {
          kind: "comment",
          at: "2026-06-12T10:00:00.000Z",
          comment: {
            id: "cmt_mine",
            task_id: "tsk_1",
            author_user_id: "usr_1",
            author_name: "Local User",
            body: "Mine",
            created_at: "2026-06-12 10:00:00",
            updated_at: "2026-06-12T10:05:00.000Z",
          },
        },
        {
          kind: "comment",
          at: "2026-06-12T09:00:00.000Z",
          comment: {
            id: "cmt_theirs",
            task_id: "tsk_1",
            author_user_id: "usr_2",
            author_name: "Dev",
            body: "Theirs",
            created_at: "2026-06-12 09:00:00",
            updated_at: "2026-06-12 09:00:00",
          },
        },
      ],
    };
    window.history.replaceState(null, "", "/projects/mvp/tasks/PF-1");
    render(<App />);

    const activity = await screen.findByRole("region", { name: "Activity" });
    await within(activity).findByText("Mine");
    // Oldest first: theirs, then mine.
    const [theirs, mine] = within(activity).getAllByRole("article") as [HTMLElement, HTMLElement];
    // Only their own comment has the edit button; an edited one says so.
    expect(within(mine).getByText(/edited/)).toBeTruthy();
    expect(within(theirs).queryByRole("button", { name: "Edit comment" })).toBeNull();
    expect(within(theirs).queryByText(/edited/)).toBeNull();

    const editForm = () => within(mine).queryByRole("form", { name: "Edit comment" });
    fireEvent.click(within(mine).getByRole("button", { name: "Edit comment" }));
    // Saving the text unchanged sends nothing and shows the comment again.
    fireEvent.click(within(editForm() as HTMLElement).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(editForm()).toBeNull());
    expect(requests("PATCH", "/api/tasks/tsk_1/comments/cmt_mine")).toEqual([]);

    fireEvent.click(within(mine).getByRole("button", { name: "Edit comment" }));
    // The editor loads on demand; its text is in a hidden field of the form.
    const field = await waitFor(() => {
      const input = editForm()?.querySelector<HTMLInputElement>('input[name="comment-cmt_mine"]');
      if (!input) throw new Error("editor not loaded");
      return input;
    });
    field.value = "Mine, corrected";
    fireEvent.submit(editForm() as HTMLElement);
    await waitFor(() =>
      expect(requests("PATCH", "/api/tasks/tsk_1/comments/cmt_mine")).toEqual([{ body: "Mine, corrected" }]),
    );
    await waitFor(() => expect(editForm()).toBeNull());
  });

  it("opens an image of a comment larger over the page, and closes it again", async () => {
    overrides = {
      "/api/tasks/tsk_1/timeline": [
        {
          kind: "comment",
          at: "2026-06-12T10:00:00.000Z",
          comment: {
            id: "cmt_2",
            task_id: "tsk_1",
            author_name: "Dev",
            body: "Here:\n\n![screen.png](/api/attachments/att_9/content)",
            created_at: "2026-06-12T10:00:00.000Z",
          },
        },
      ],
    };
    window.history.replaceState(null, "", "/projects/mvp/tasks/PF-1");
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Enlarge image: screen.png" }));
    const viewer = screen.getByRole("dialog", { name: "screen.png" });
    expect(within(viewer).getByRole("img", { name: "screen.png" }).getAttribute("src")).toBe(
      "/api/attachments/att_9/content",
    );
    expect(within(viewer).getByRole("link", { name: "Open the original in a new tab" }).getAttribute("target")).toBe(
      "_blank",
    );
    // It downloads under its name, and copies to the clipboard as PNG.
    const download = within(viewer).getByRole("link", { name: "Download image" });
    expect(download.getAttribute("href")).toBe("/api/attachments/att_9/content");
    expect(download.getAttribute("download")).toBe("screen.png");
    const write = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { write }, configurable: true });
    vi.stubGlobal(
      "ClipboardItem",
      class {
        constructor(readonly items: Record<string, Blob>) {}
      },
    );
    const api = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      String(input) === "/api/attachments/att_9/content"
        ? new Response("png", { headers: { "content-type": "image/png" } })
        : (api as typeof fetch)(input, init),
    );
    fireEvent.click(within(viewer).getByRole("button", { name: "Copy image" }));
    expect(await screen.findByText("Image copied")).toBeTruthy();
    expect(write).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "screen.png" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Enlarge image: screen.png" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "screen.png" })).getAllByRole("button", { name: "Dismiss" })[0],
    );
    expect(screen.queryByRole("dialog", { name: "screen.png" })).toBeNull();
  });

  it("takes an image dropped anywhere on the task's page into its comment box", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks/PF-1");
    render(<App />);

    const title = await screen.findByRole("heading", { name: "Design React shell" });
    const image = new File(["png"], "shot.png", { type: "image/png" });
    const text = new File(["x"], "notes.txt", { type: "text/plain" });
    const dataTransfer = { types: ["Files"], files: [image, text] };
    fireEvent.dragEnter(title, { dataTransfer });
    expect(screen.getByText("Drop to attach to a comment")).toBeTruthy();
    fireEvent.drop(title, { dataTransfer });
    expect(screen.queryByText("Drop to attach to a comment")).toBeNull();
    // Only the image is uploaded, to the task.
    await waitFor(() =>
      expect(
        vi
          .mocked(fetch)
          .mock.calls.filter(([, init]) => init?.body instanceof FormData)
          .map(([url]) => String(url)),
      ).toEqual(["/api/tasks/tsk_1/attachments"]),
    );
  });

  it("groups the list by status and shows keys and subtask counts", async () => {
    // A plain list of the tasks not done by default; grouping by status and every task are chosen.
    window.history.replaceState(null, "", "/projects/mvp/tasks?group=status&filter=all");
    render(<App />);

    expect(await screen.findByRole("button", { name: /^In Progress/, expanded: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Todo/, expanded: true })).toBeTruthy();
    expect(screen.getByText("PF-1")).toBeTruthy();
    // One of the two children is done.
    expect(screen.getByRole("button", { name: "Show 2 subtasks" }).textContent).toContain("1/2");
  });

  it("starts the list on the tasks not done, and the board on every task", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks");
    const { unmount } = render(<App />);
    expect(await screen.findByText("Design React shell")).toBeTruthy();
    // Its done child is left out until "all" is picked.
    fireEvent.click(screen.getByRole("button", { name: /^Show \d subtasks?$/ }));
    expect(await screen.findByText("Wire child tasks")).toBeTruthy();
    expect(screen.queryByText("Ship it")).toBeNull();
    unmount();

    window.history.replaceState(null, "", "/projects/mvp/board");
    render(<App />);
    expect(await screen.findByText("Ship it")).toBeTruthy();
  });

  it("picks tasks with their checkboxes and changes them at once from the bar", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks");
    render(<App />);

    fireEvent.click(await screen.findByRole("checkbox", { name: "Select “Design React shell”" }));
    // Picking a task does not open it.
    expect(screen.queryByRole("dialog", { name: "Design React shell" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select “Write docs”" }));
    const bar = screen.getByRole("region", { name: "Change the selected tasks" });
    expect(within(bar).getByText("2 selected")).toBeTruthy();

    fireEvent.change(within(bar).getByRole("combobox", { name: "Priority" }), { target: { value: "urgent" } });
    // One request for all of them, not one per task.
    await waitFor(() =>
      expect(requests("PATCH", "/api/projects/prj_1/tasks")).toContainEqual({
        taskIds: expect.arrayContaining(["tsk_1", "tsk_4"]),
        patch: { priority: "urgent" },
      }),
    );
    expect(requests("PATCH", "/api/tasks/tsk_1")).toEqual([]);
    fireEvent.change(within(bar).getByLabelText("Due date"), { target: { value: "2027-01-15" } });
    await waitFor(() =>
      expect(requests("PATCH", "/api/projects/prj_1/tasks")).toContainEqual({
        taskIds: expect.arrayContaining(["tsk_1", "tsk_4"]),
        patch: { dueOn: "2027-01-15" },
      }),
    );

    fireEvent.click(within(bar).getByRole("button", { name: "Clear the selection" }));
    expect(screen.queryByRole("region", { name: "Change the selected tasks" })).toBeNull();

    // The heading's checkbox picks every task shown.
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all tasks shown" }));
    expect(screen.getByText("2 selected")).toBeTruthy();
  });

  it("sorts by a column from its heading, then the other way, then back", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks");
    render(<App />);

    const titles = () =>
      screen.getAllByRole("link", { name: /^(Design React shell|Write docs)$/ }).map((link) => link.textContent);
    await screen.findByRole("link", { name: "Write docs" });
    const sortTitle = screen.getByRole("button", { name: "Sort by Title" });
    fireEvent.click(sortTitle);
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("sort")).toBe("title"));
    expect(titles()).toEqual(["Design React shell", "Write docs"]);
    expect(sortTitle.closest("th")?.getAttribute("aria-sort")).toBe("ascending");

    fireEvent.click(screen.getByRole("button", { name: "Sort by Title" }));
    await waitFor(() => expect(titles()).toEqual(["Write docs", "Design React shell"]));
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("dir")).toBe("desc"));

    fireEvent.click(screen.getByRole("button", { name: "Sort by Title" }));
    await waitFor(() => {
      expect(new URLSearchParams(window.location.search).get("sort")).toBeNull();
      expect(new URLSearchParams(window.location.search).get("dir")).toBeNull();
    });
  });

  it("filters by assignee and keeps the choice and grouping in the URL", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks");
    render(<App />);

    expect(await screen.findByText("Write docs")).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox", { name: "Assignee" }), { target: { value: "me" } });
    await waitFor(() => expect(screen.queryByText("Write docs")).toBeNull());
    expect(screen.getByText("Design React shell")).toBeTruthy();
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("assignee")).toBe("me"));

    // A plain list by default: no status sections until the list is grouped.
    expect(screen.queryByRole("button", { name: /^In Progress/, expanded: true })).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Group" }), { target: { value: "status" } });
    expect(await screen.findByRole("button", { name: /^In Progress/, expanded: true })).toBeTruthy();
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("group")).toBe("status"));
  });

  it("opens a task with a click anywhere on its row, but not from its controls, and closes it with another", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks");
    render(<App />);

    const row = (await screen.findByRole("link", { name: "Write docs" })).closest("tr") as HTMLElement;
    const lastCell = () => row.querySelectorAll("td")[row.querySelectorAll("td").length - 1] as HTMLElement;
    // The row's selects change the task in place.
    fireEvent.click(within(row).getAllByRole("combobox")[0] as HTMLElement);
    expect(screen.queryByRole("dialog", { name: "Write docs" })).toBeNull();

    fireEvent.click(lastCell());
    expect(await screen.findByRole("dialog", { name: "Write docs" })).toBeTruthy();
    await waitFor(() => expect(window.location.search).toContain("task=tsk_4"));
    // A second click on the same task closes it.
    fireEvent.click(lastCell());
    await waitFor(() => expect(window.location.search).not.toContain("task="));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Write docs" })).toBeNull());

    // The title is a link to the task's own page.
    const title = screen.getByRole("link", { name: "Write docs" });
    expect(title.getAttribute("href")).toBe("/projects/mvp/tasks/tsk_4");
    fireEvent.click(title);
    await waitFor(() => expect(window.location.pathname).toBe("/projects/mvp/tasks/tsk_4"));
  });

  it("opens a task in a panel beside the list with its properties, subtasks, link and comments", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks");
    render(<App />);

    const row = (await screen.findByRole("link", { name: "Design React shell" })).closest("tr") as HTMLElement;
    fireEvent.click(row.querySelectorAll("td")[1] as HTMLElement);
    const panel = await screen.findByRole("dialog", { name: "Design React shell" });
    await waitFor(() => expect(window.location.search).toContain("task=tsk_1"));
    expect(within(panel).getByRole("heading", { name: "Design React shell", level: 2 })).toBeTruthy();
    expect(within(panel).getByRole("region", { name: "Details" })).toBeTruthy();
    expect(
      within(panel)
        .getByRole("link", { name: /acme\/flare#214/ })
        .getAttribute("href"),
    ).toBe("https://github.com/acme/flare/pull/214");
    expect(await within(panel).findByText("Looks good")).toBeTruthy();
    // Comments and changes share one timeline, oldest first: the change, then the comment written about it.
    const activity = within(panel).getByRole("list", { name: "Activity" });
    const entries = within(activity).getAllByRole("listitem");
    expect(entries.map((entry) => entry.textContent)).toEqual([
      expect.stringMatching(/Status.*→/),
      expect.stringContaining("Looks good"),
    ]);

    // Subtasks are a checklist: ticking one moves it into the done status, unticking back to the first open one
    // (reopened, its progress goes back to 0).
    const subtasks = within(panel).getByRole("region", { name: "Subtasks" });
    fireEvent.click(within(subtasks).getByRole("checkbox", { name: "Wire child tasks" }));
    fireEvent.click(within(subtasks).getByRole("checkbox", { name: "Ship it" }));
    await waitFor(() => {
      expect(requests("PATCH", "/api/tasks/tsk_2")).toContainEqual({ status: "done", progress: 100 });
      expect(requests("PATCH", "/api/tasks/tsk_3")).toContainEqual({ status: "todo", progress: 0 });
    });

    // A subtask is added by typing its title.
    fireEvent.click(within(subtasks).getByRole("button", { name: "Add subtask" }));
    const title = within(subtasks).getByRole("textbox", { name: "Subtask title" });
    fireEvent.change(title, { target: { value: "Write tests" } });
    fireEvent.keyDown(title, { key: "Enter" });
    await waitFor(() =>
      expect(requests("POST", "/api/projects/prj_1/tasks")).toContainEqual(
        expect.objectContaining({ title: "Write tests", parentTaskId: "tsk_1", status: "todo" }),
      ),
    );

    // The status is changed in the properties; a done status completes the task, as on the board.
    fireEvent.change(within(panel).getByRole("combobox", { name: "Status" }), { target: { value: "done" } });
    await waitFor(() =>
      expect(requests("PATCH", "/api/tasks/tsk_1")).toContainEqual({ status: "done", progress: 100 }),
    );

    // Escape closes the panel and the list stays.
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // nuqs writes the URL after the render.
    await waitFor(() => expect(window.location.search).not.toContain("task="));
  });

  it("opens the panel from the board and goes on to the task's own page", async () => {
    window.history.replaceState(null, "", "/projects/mvp/board?task=tsk_1");
    render(<App />);

    const panel = await screen.findByRole("dialog", { name: "Design React shell" });
    expect(within(panel).getByRole("region", { name: "Activity" })).toBeTruthy();
    fireEvent.click(within(panel).getByRole("button", { name: "Open page" }));
    // The task's own page, named by its key.
    await waitFor(() => expect(window.location.pathname).toBe("/projects/mvp/tasks/PF-1"));
    expect(await screen.findByRole("button", { name: "Back to tasks" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Subtasks" })).toBeTruthy();
    // The key sits in the line above the surface; the ⋯ menu copies it alone.
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Copy PF-1" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("PF-1"));
    // A link with the key, in any case, opens the task once its key is known; one with the id moves to the key.
    cleanup();
    window.history.replaceState(null, "", "/projects/mvp/tasks/pf-1");
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Design React shell" })).toBeTruthy();
    cleanup();
    window.history.replaceState(null, "", "/projects/mvp/tasks/tsk_1");
    render(<App />);
    await waitFor(() => expect(window.location.pathname).toBe("/projects/mvp/tasks/PF-1"));
  });

  it("offers the list's search, filters, sort and grouping in sheets on phones", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks");
    render(<App />);

    expect(await screen.findByText("Write docs")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Filter" }));
    let sheet = screen.getByRole("dialog", { name: "Filter" });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Me" }));
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("assignee")).toBe("me"));
    await waitFor(() => expect(screen.queryByText("Write docs")).toBeNull());
    // The toolbar counts the filters that are on, and the sheet resets them.
    expect(screen.getByRole("button", { name: "Filter (1)" })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("assignee")).toBeNull());
    fireEvent.click(within(sheet).getByRole("button", { name: /^Show \d+ tasks$/ }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Filter" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Sort: Default" }));
    sheet = screen.getByRole("dialog", { name: "Sort" });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Due date" }));
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("sort")).toBe("due"));
    fireEvent.keyDown(document, { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Group: None" }));
    sheet = screen.getByRole("dialog", { name: "Group" });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Status" }));
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("group")).toBe("status"));
    fireEvent.keyDown(document, { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Search tasks" }));
    sheet = screen.getByRole("dialog", { name: "Search tasks" });
    fireEvent.change(within(sheet).getByRole("searchbox", { name: "Search tasks" }), { target: { value: "docs" } });
    await waitFor(() => expect(new URLSearchParams(window.location.search).get("q")).toBe("docs"));
  });

  it("moves a card to another status from its menu, for touch screens, and shows one column per tab", async () => {
    window.history.replaceState(null, "", "/projects/mvp/board");
    render(<App />);

    const todoTab = await screen.findByRole("button", { name: "Todo 2" });
    expect(todoTab.getAttribute("aria-current")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Done 1" }));
    expect(screen.getByRole("button", { name: "Done 1" }).getAttribute("aria-current")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Move Design React shell" }));
    const sheet = screen.getByRole("dialog", { name: "Move Design React shell" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    await waitFor(() =>
      expect(requests("PATCH", "/api/tasks/tsk_1")).toContainEqual({ status: "done", progress: 100 }),
    );
    expect(screen.queryByRole("dialog", { name: "Move Design React shell" })).toBeNull();
  });

  it("keeps the less used properties behind “Other properties”, summed up in a line and remembered when opened", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks?task=tsk_1");
    render(<App />);

    const panel = await screen.findByRole("dialog", { name: "Design React shell" });
    // Status, assignee, due date and priority are tiles; the rest wait behind one row that lists their values.
    const details = within(panel).getByRole("region", { name: "Details" });
    expect(within(details).getByRole("combobox", { name: "Status" })).toBeTruthy();
    expect(within(details).getByRole("button", { name: "Due" })).toBeTruthy();
    const more = within(panel).getByRole("button", { name: /^Other properties/ });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(more.textContent).toContain("MVP");
    expect(more.textContent).toContain("react");
    expect(within(panel).queryByText("Milestone")).toBeNull();

    fireEvent.click(more);
    expect(within(panel).getByText("Milestone")).toBeTruthy();
    expect(localStorage.getItem("projectflare.taskDetail.moreProperties")).toBe("true");
  });

  it("picks the category from the project's categories", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks?task=tsk_1");
    render(<App />);

    const panel = await screen.findByRole("dialog", { name: "Design React shell" });
    fireEvent.click(within(panel).getByRole("button", { name: /^Other properties/ }));
    const category = within(panel).getByRole("combobox", { name: "Category" }) as unknown as HTMLSelectElement;
    await waitFor(() =>
      expect([...category.options].map((option) => option.text)).toEqual(["No category", "Build", "Docs"]),
    );
    fireEvent.change(category, { target: { value: "cat_docs" } });
    await waitFor(() =>
      expect(requests("PATCH", "/api/tasks/tsk_1")).toContainEqual(expect.objectContaining({ categoryId: "cat_docs" })),
    );
  });

  it("sets a due date from the calendar: a quick pick, a typed day, or none", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks?task=tsk_1");
    render(<App />);

    const panel = await screen.findByRole("dialog", { name: "Design React shell" });
    fireEvent.click(within(panel).getByRole("button", { name: "Due" }));
    const calendar = screen.getByRole("dialog", { name: "Due" });
    const typed = within(calendar).getByRole("textbox");
    fireEvent.change(typed, { target: { value: "2026-12-25" } });
    fireEvent.keyDown(typed, { key: "Enter" });
    await waitFor(() => expect(requests("PATCH", "/api/tasks/tsk_1")).toContainEqual({ dueOn: "2026-12-25" }));
    // Escape closes the calendar, not the panel.
    fireEvent.click(within(panel).getByRole("button", { name: "Due" }));
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Due" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Due" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Design React shell" })).toBeTruthy();
  });

  it("puts the empty sections in one line of buttons that open them", async () => {
    window.history.replaceState(null, "", "/projects/mvp/tasks?task=tsk_4");
    render(<App />);

    const panel = await screen.findByRole("dialog", { name: "Write docs" });
    // No subtasks, dependencies or description: no sections saying so, a button for each instead.
    expect(within(panel).queryByRole("region", { name: "Subtasks" })).toBeNull();
    expect(within(panel).queryByText("No description")).toBeNull();
    fireEvent.click(within(panel).getByRole("button", { name: "Subtask" }));
    const subtasks = within(panel).getByRole("region", { name: "Subtasks" });
    expect(within(subtasks).getByRole("textbox", { name: "Subtask title" })).toBeTruthy();
  });

  it("shows viewers the task without controls that change it", async () => {
    overrides = {
      "/api/workspaces": [{ id: "ws_demo", name: "Demo Workspace", my_role: "member" }],
      "/api/workspaces/ws_demo/projects": (responses["/api/workspaces/ws_demo/projects"] as object[]).map(
        (project) => ({ ...project, my_role: "viewer" }),
      ),
    };
    window.history.replaceState(null, "", "/projects/mvp/tasks?task=tsk_1");
    render(<App />);

    const panel = await screen.findByRole("dialog", { name: "Design React shell" });
    expect(within(panel).queryByRole("combobox", { name: "Status" })).toBeNull();
    expect(within(panel).queryByRole("button", { name: "Add subtask" })).toBeNull();
    expect(within(panel).queryByRole("button", { name: "Edit" })).toBeNull();
    expect(within(panel).queryByRole("button", { name: "Send comment" })).toBeNull();
    expect((within(panel).getByRole("checkbox", { name: "Wire child tasks" }) as HTMLInputElement).disabled).toBe(true);
  });

  it("does not offer viewers the board's move menu", async () => {
    overrides = {
      "/api/workspaces": [{ id: "ws_demo", name: "Demo Workspace", my_role: "member" }],
      "/api/workspaces/ws_demo/projects": (responses["/api/workspaces/ws_demo/projects"] as object[]).map(
        (project) => ({ ...project, my_role: "viewer" }),
      ),
    };
    window.history.replaceState(null, "", "/projects/mvp/board");
    render(<App />);

    expect(await screen.findByRole("button", { name: "Design React shell" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Move Design React shell" })).toBeNull();
  });
});

describe("task view helpers", () => {
  const task = (patch: Partial<Task>) => ({ ...baseTask, id: "t", title: "t", status: "todo", ...patch }) as Task;

  it("ticks a task into the first done status and back into the first open one", () => {
    const defs = statuses as unknown as TaskStatusDefinition[];
    expect(doneToggle(task({ status: "in_progress" }), defs, true)).toEqual({ status: "done", progress: 100 });
    expect(doneToggle(task({ status: "done" }), defs, false)).toEqual({ status: "todo" });
    expect(doneToggle(task({ status: "done" }), defs, true)).toBeNull();
  });

  it("matches a search when every word is somewhere in the task", () => {
    const item = task({ title: "Write docs", task_key: "PF-4", assignee_name: "Dev", tags: ["react"] });
    expect(matchesQuery(item, "")).toBe(true);
    expect(matchesQuery(item, "docs pf-4")).toBe(true);
    expect(matchesQuery(item, "DEV React")).toBe(true);
    expect(matchesQuery(item, "docs vue")).toBe(false);
  });

  it("groups rows by status in the project's order, keeping children with their parent", () => {
    const defs = statuses as unknown as TaskStatusDefinition[];
    const rows = [
      { task: task({ id: "a", status: "done" }), depth: 0 },
      { task: task({ id: "a1", status: "todo" }), depth: 1 },
      { task: task({ id: "b", status: "todo" }), depth: 0 },
    ];
    const labels = { status: (status: TaskStatusDefinition) => status.name, notSet: "None", unassigned: "Nobody" };
    const groups = groupRows(rows, "status", defs, labels);
    expect(groups.map((group) => group.key)).toEqual(["todo", "done"]);
    // The child stays under its done parent, whatever its own status.
    expect(groups[1]?.rows.map((row) => row.task.id)).toEqual(["a", "a1"]);
    const byMilestone = groupRows(rows, "milestone", defs, labels);
    expect(byMilestone.map((group) => group.title)).toEqual(["None"]);
  });

  it("sorts either way with tasks that lack the value last, and statuses in the project's order", () => {
    const list = [
      task({ id: "a", due_on: null, status: "done", assignee_name: null }),
      task({ id: "b", due_on: "2026-12-24", status: "todo", assignee_name: "Bo" }),
      task({ id: "c", due_on: "2026-12-22", status: "in_progress", assignee_name: "Al" }),
    ];
    const ids = (sorted: Task[]) => sorted.map((item) => item.id);
    expect(ids(sortTasks(list, "due", "en", { descending: true }))).toEqual(["b", "c", "a"]);
    expect(ids(sortTasks(list, "assignee"))).toEqual(["c", "b", "a"]);
    expect(ids(sortTasks(list, "assignee", "en", { descending: true }))).toEqual(["b", "c", "a"]);
    const statusOrder = ["todo", "in_progress", "done"];
    expect(ids(sortTasks(list, "status", "en", { statusOrder }))).toEqual(["b", "c", "a"]);
    expect(ids(sortTasks(list, "status", "en", { statusOrder, descending: true }))).toEqual(["a", "c", "b"]);
  });

  it("sorts by number, start date, creation and last change", () => {
    const list = [
      task({
        id: "a",
        number: 3,
        starts_on: null,
        created_at: "2026-06-01 00:00:00",
        updated_at: "2026-06-09 00:00:00",
      }),
      task({
        id: "b",
        number: 1,
        starts_on: "2026-06-05",
        created_at: "2026-06-03 00:00:00",
        updated_at: "2026-06-04 00:00:00",
      }),
      task({
        id: "c",
        number: 2,
        starts_on: "2026-06-02",
        created_at: "2026-06-02 00:00:00",
        updated_at: "2026-06-05 00:00:00",
      }),
    ];
    const ids = (sorted: Task[]) => sorted.map((item) => item.id);
    expect(ids(sortTasks(list, "key"))).toEqual(["b", "c", "a"]);
    expect(ids(sortTasks(list, "starts"))).toEqual(["c", "b", "a"]);
    expect(ids(sortTasks(list, "created", "en", { descending: true }))).toEqual(["b", "c", "a"]);
    expect(ids(sortTasks(list, "updated", "en", { descending: true }))).toEqual(["a", "c", "b"]);
  });

  it("sorts by due date with undated tasks last, and matches assignees", () => {
    const sorted = sortTasks(
      [
        task({ id: "a", due_on: null }),
        task({ id: "b", due_on: "2026-12-24" }),
        task({ id: "c", due_on: "2026-12-22" }),
      ],
      "due",
    );
    expect(sorted.map((item) => item.id)).toEqual(["c", "b", "a"]);
    expect(matchesAssignee(task({ assignee_user_id: "u1" }), "me", "u1")).toBe(true);
    expect(matchesAssignee(task({ assignee_user_id: null }), "none", "u1")).toBe(true);
    expect(matchesAssignee(task({ assignee_user_id: "u2" }), "me", "u1")).toBe(false);
  });
});
