import { describe, expect, it, vi } from "vitest";
import { localizeNotification } from "@/entities/notification";
import { notificationJa } from "@/entities/notification/i18n/ja";
import { taskEn } from "@/entities/task/i18n/en";
import { taskJa } from "@/entities/task/i18n/ja";
import type { Translate } from "@/shared/i18n";
import { loadPage, type Notification } from "../packages/admin/src";

// A minimal `t` over the Japanese resource, as i18next would interpolate it.
const t = ((key: string, values: Record<string, string> = {}) => {
  const text = key.split(".").reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], notificationJa);
  return String(text).replace(/\{\{(\w+)\}\}/g, (_, name: string) => values[name] ?? "");
}) as Translate<typeof notificationJa>;
const localizeStatus = (english: string) => {
  const id = Object.entries(taskEn.status).find(([, value]) => value === english)?.[0] as keyof typeof taskJa.status;
  return id ? taskJa.status[id] : english;
};
const localize = (item: Notification) => localizeNotification(item, t, localizeStatus);

const notification = (title: string, body: string): Notification =>
  ({
    id: "n1",
    project_id: "p1",
    title,
    body,
    source: "app",
    read_at: null,
    created_at: "2026-12-01 10:00:00",
  }) as Notification;

describe("localizeNotification", () => {
  it("translates the server's English templates", () => {
    expect(localize(notification("Task created", "Ship docs was created."))).toEqual({
      title: "タスクを作成",
      body: "「Ship docs」を作成しました。",
    });
    expect(localize(notification("Task comment added", "Aki commented on Ship docs.")).body).toBe(
      "Aki さんが「Ship docs」にコメントしました。",
    );
    expect(localize(notification("GitHub PR updated linked task", "Ship docs moved to Review.")).body).toBe(
      "「Ship docs」をレビューに移動しました。",
    );
  });

  it("keeps text it does not recognise", () => {
    expect(localize(notification("Custom", "Hello"))).toEqual({
      title: "Custom",
      body: "Hello",
    });
  });
});

describe("loadPage", () => {
  it("asks for one extra item to tell whether more remain", async () => {
    const fetchPage = vi.fn(async (limit: number) =>
      Array.from({ length: limit }, (_, index) => ({ id: `c${index}`, created_at: "2026-12-01" })),
    );
    const page = await loadPage(fetchPage, 20);
    expect(fetchPage).toHaveBeenCalledWith(21, null);
    expect(page.items).toHaveLength(20);
    expect(page.hasMore).toBe(true);
  });

  it("continues after the last item shown", async () => {
    const fetchPage = vi.fn(async () => [{ id: "c9", created_at: "2026-11-30" }]);
    const page = await loadPage(fetchPage, 20, { id: "c8", created_at: "2026-12-01" });
    expect(fetchPage).toHaveBeenCalledWith(21, { createdAt: "2026-12-01", id: "c8" });
    expect(page.hasMore).toBe(false);
  });
});
