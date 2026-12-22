import { describe, expect, it } from "vitest";
import {
  draftProblem,
  emptyDraft,
  normalizeDraft,
  operatorsFor,
} from "../apps/web/src/features/manage-automations/model/automation-draft";
import { type SummaryContext, summarizeRule } from "../apps/web/src/features/manage-automations/model/rule-summary";
import { manageAutomationsJa } from "../apps/web/src/features/manage-automations/i18n/ja";
import { dailyThroughput, durationParts } from "../apps/web/src/widgets/flow-metrics/model/flow-metrics";

/** Fills the Japanese templates like i18next would. */
const context: SummaryContext = {
  text: (key, vars = {}) =>
    manageAutomationsJa.summary[key].replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(vars[name] ?? "")),
  statusName: (id) => ({ done: "完了", in_progress: "進行中" })[id] ?? id,
  memberName: (id) => ({ usr_1: "山田" })[id] ?? id,
  priorityName: (priority) => ({ high: "高" })[priority] ?? priority,
  fieldName: (field) => manageAutomationsJa.field[field as keyof typeof manageAutomationsJa.field] ?? field,
};

describe("automation rule summary", () => {
  it("reads a rule as when / if / then", () => {
    expect(
      summarizeRule(
        {
          trigger: { type: "task.status_changed", from: "in_progress", to: "done" },
          conditions: [
            { field: "priority", op: "eq", value: "high" },
            { field: "tags", op: "contains", value: ["bug", "ui"] },
            { field: "due_on", op: "empty", value: null },
          ],
          actions: [
            { type: "assign", user_id: "usr_1" },
            { type: "set_due", in_days: 3 },
            { type: "notify", title: "{{task.title}}", body: "" },
            { type: "webhook", url: "https://hooks.example.com/secret/path" },
          ],
        },
        context,
      ),
    ).toEqual({
      when: "ステータスが「進行中」から「完了」になったとき",
      conditions: ["優先度が「高」", "タグに「bug, ui」を含む", "期限日が未設定"],
      actions: [
        "担当者を 山田 にする",
        "期限を 3 日後にする",
        "通知「{{task.title}}」を送る",
        "hooks.example.com に Webhook を送る",
      ],
    });
  });

  it("describes each trigger", () => {
    const when = (trigger: Parameters<typeof summarizeRule>[0]["trigger"]) =>
      summarizeRule({ trigger, conditions: [], actions: [{ type: "assign", user_id: null }] }, context);
    expect(when({ type: "task.created" }).when).toBe("タスクが作成されたとき");
    expect(when({ type: "task.status_changed" }).when).toBe("ステータスが変わったとき");
    expect(when({ type: "task.status_changed", to: "done" }).when).toBe("ステータスが「完了」になったとき");
    expect(when({ type: "task.field_changed", field: "assignee_user_id" }).when).toBe("担当者が変わったとき");
    expect(when({ type: "task.overdue" }).actions).toEqual(["担当者を外す"]);
  });
});

describe("automation draft", () => {
  it("says what to fix before sending", () => {
    const draft = emptyDraft();
    expect(draftProblem(draft)).toBe("name");
    expect(draftProblem({ ...draft, name: "x" })).toBe("actions");
    expect(draftProblem({ ...draft, name: "x", actions: [{ type: "webhook", url: "http://a.example" }] })).toBe(
      "webhookUrl",
    );
    expect(draftProblem({ ...draft, name: "x", actions: [{ type: "set_status", status: "done" }] })).toBeNull();
  });

  it("drops empty status filters and values of empty checks", () => {
    const body = normalizeDraft({
      ...emptyDraft(),
      name: "  Rule ",
      trigger: { type: "task.status_changed", from: "", to: "done" },
      conditions: [{ field: "due_on", op: "empty", value: "" }],
    });
    expect(body.name).toBe("Rule");
    expect(body.trigger).toEqual({ type: "task.status_changed", to: "done" });
    expect(body.conditions).toEqual([{ field: "due_on", op: "empty", value: null }]);
    expect(operatorsFor("tags")).toContain("contains");
  });
});

describe("flow metrics helpers", () => {
  it("shows durations in the unit people would use", () => {
    expect(durationParts(0.25)).toEqual({ value: 15, unit: "minutes" });
    expect(durationParts(0.001)).toEqual({ value: 1, unit: "minutes" });
    expect(durationParts(5)).toEqual({ value: 5, unit: "hours" });
    expect(durationParts(3.26)).toEqual({ value: 3.3, unit: "hours" });
    expect(durationParts(76.8)).toEqual({ value: 3.2, unit: "days" });
    expect(durationParts(24 * 15.4)).toEqual({ value: 15, unit: "days" });
  });

  it("fills days without completions", () => {
    expect(
      dailyThroughput([{ date: "2026-06-02", completed: 2 }], "2026-05-31T09:00:00.000Z", "2026-06-03T01:00:00.000Z"),
    ).toEqual([
      { date: "2026-05-31", completed: 0 },
      { date: "2026-06-01", completed: 0 },
      { date: "2026-06-02", completed: 2 },
      { date: "2026-06-03", completed: 0 },
    ]);
  });
});
