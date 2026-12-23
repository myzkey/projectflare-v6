// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/app/app";

const status = (id: string, name: string, position: number, done = 0) => ({
  id,
  project_id: "prj_1",
  name,
  color: "#64748b",
  position,
  is_done: done,
  is_archived: 0,
  created_at: "2026-06-01T00:00:00.000Z",
  updated_at: "2026-06-01T00:00:00.000Z",
});

const responses: Record<string, unknown> = {
  "/api/me": { id: "usr_1", name: "Local User", email: "local@example.com", group: null },
  "/api/workspaces": [{ id: "ws_demo", name: "Demo", my_role: "owner" }],
  "/api/workspaces/ws_demo/projects": [
    { id: "prj_1", workspace_id: "ws_demo", my_role: "admin", name: "P", slug: "p" },
  ],
  "/api/projects/prj_1/statuses": [
    status("todo", "未着手", 1),
    status("doing", "進行中", 2),
    status("done", "完了", 3, 1),
  ],
  "/api/projects/prj_1/members": [{ user_id: "usr_1", email: "a@example.com", name: "山田", role: "admin" }],
  "/api/projects/prj_1/automations": [
    {
      id: "rule_1",
      project_id: "prj_1",
      name: "完了したら担当を外す",
      enabled: true,
      trigger: { type: "task.status_changed", to: "done" },
      conditions: [],
      actions: [{ type: "assign", user_id: null }],
      cascade: false,
    },
  ],
  "/api/projects/prj_1/automation-runs": [
    {
      id: "run_1",
      rule_id: "rule_1",
      rule_name: "完了したら担当を外す",
      task_id: "tsk_1",
      trigger_key: "k",
      status: "failed",
      attempts: 2,
      error: "boom",
      started_at: "2026-06-02T00:00:00.000Z",
      finished_at: null,
    },
  ],
  "/api/projects/prj_1/metrics": {
    days: 30,
    since: "2026-06-01T00:00:00.000Z",
    completed_count: 4,
    median_lead_time_hours: 76.8,
    median_cycle_time_hours: 5,
    rework_count: 1,
    hours_in_status: { todo: 30, doing: 12, done: 500 },
    throughput: [{ date: "2026-06-02", completed: 3 }],
  },
};

/** Opens the app in Japanese at `path`. */
function openApp(path: string) {
  localStorage.setItem("projectflare.locale", "ja");
  window.history.replaceState(null, "", path);
  return render(<App />);
}

describe("automation and flow metrics UI", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input).split("?")[0] ?? "";
        if (url === "/api/projects/prj_1/tasks") return new Response(JSON.stringify([]));
        if (init?.method === "POST") {
          return new Response(JSON.stringify({ id: "rule_2", project_id: "prj_1", ...JSON.parse(String(init.body)) }));
        }
        const body = responses[url];
        return body
          ? new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } })
          : new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
      }),
    );
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
  });

  it("lists rules in words and creates one", async () => {
    openApp("/projects/p/integrations?section=automations");
    const rules = await screen.findByRole("list", { name: "オートメーション" });
    const row = within(rules).getByRole("listitem", { name: "完了したら担当を外す" });
    await waitFor(() => expect(row.textContent).toContain("ステータスが「完了」になったとき"));
    expect(row.textContent).toContain("担当者を外す");
    expect(await screen.findByText("boom")).toBeTruthy();
    expect(within(row).getByRole("switch", { name: "有効" }).getAttribute("aria-checked")).toBe("true");

    fireEvent.click(await screen.findByRole("button", { name: "ルールを追加" }));
    const dialog = screen.getByRole("dialog", { name: "ルールを追加" });
    fireEvent.change(within(dialog).getByLabelText("ルール名"), { target: { value: "期限切れを通知" } });
    fireEvent.change(within(dialog).getByLabelText("きっかけ"), { target: { value: "task.overdue" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "アクションを追加" }));
    fireEvent.change(within(dialog).getByLabelText("アクション"), { target: { value: "notify" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "保存" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const post = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
      name: "期限切れを通知",
      trigger: { type: "task.overdue" },
      actions: [{ type: "notify", title: "{{task.title}}" }],
    });
  });

  it("shows flow metrics with readable durations", async () => {
    // Hidden at first: someone who chose to show them.
    localStorage.setItem("projectflare.overview-layout", JSON.stringify({ hidden: [] }));
    openApp("/projects/p");
    expect(await screen.findByText("3.2日")).toBeTruthy();
    expect(screen.getByText("5時間")).toBeTruthy();
    const bars = await screen.findByRole("list", { name: "ステータスごとの滞在時間（合計）" });
    await waitFor(() =>
      expect(
        within(bars)
          .getAllByRole("listitem")
          .map((item) => item.getAttribute("aria-label")),
      ).toEqual(["未着手: 1.3日", "進行中: 12時間"]),
    );
    expect(screen.getByRole("list", { name: "日ごとの完了数" })).toBeTruthy();
  });
});
