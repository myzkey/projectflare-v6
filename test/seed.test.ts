import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { stableId as workerStableId } from "../packages/cloudflare/src/infrastructure/cloudflare/ids";
import { buildSeedSql, seedPeople, stableId, userId } from "../scripts/seed/build-seed-sql";

const migrations = new URL("../migrations/", import.meta.url);

/** A fresh SQLite database with every migration applied, as D1 does. */
function migratedDatabase() {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(migrations)
    .filter((name) => name.endsWith(".sql"))
    .sort()) {
    // D1 runs each migration in a transaction (deferred foreign keys rely on it).
    db.exec(`BEGIN; ${readFileSync(new URL(file, migrations), "utf8")} COMMIT;`);
  }
  db.exec("PRAGMA foreign_keys = ON;");
  return db;
}

const count = (db: DatabaseSync, sql: string) => (db.prepare(sql).get() as { count: number }).count;

describe("demo seed", () => {
  it("loads on top of the migrations without breaking a constraint", () => {
    const db = migratedDatabase();
    db.exec(buildSeedSql(new Date("2026-12-08T00:00:00Z")));

    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(count(db, "SELECT COUNT(*) AS count FROM projects")).toBe(3);
    expect(count(db, "SELECT COUNT(*) AS count FROM workspace_members WHERE workspace_id = 'ws_demo'")).toBe(
      seedPeople.length,
    );
    expect(count(db, "SELECT COUNT(*) AS count FROM tasks WHERE source = 'seed'")).toBeGreaterThan(15);
    // Every project role is used, and every project member is in the organization.
    expect(db.prepare("SELECT DISTINCT role FROM project_members ORDER BY role").all()).toEqual([
      { role: "admin" },
      { role: "editor" },
      { role: "viewer" },
    ]);
    expect(
      count(
        db,
        `SELECT COUNT(*) AS count FROM project_members pm
         LEFT JOIN workspace_members wm ON wm.user_id = pm.user_id WHERE wm.user_id IS NULL`,
      ),
    ).toBe(0);
  });

  it("gives every task a history that flow metrics can read", () => {
    // The first migration's sample tasks are kept as they are, without history.
    const firstMigrationTasks = "'tsk_schema', 'tsk_ui', 'tsk_webhooks', 'tsk_mcp'";
    const db = migratedDatabase();
    db.exec(buildSeedSql(new Date("2026-12-08T00:00:00Z")));

    expect(
      count(
        db,
        `SELECT COUNT(*) AS count FROM tasks t WHERE t.source = 'seed' AND t.id NOT IN (${firstMigrationTasks}) AND NOT EXISTS (SELECT 1 FROM task_events e WHERE e.task_id = t.id AND e.field = 'created')`,
      ),
    ).toBe(0);
    // Done tasks were completed, at the time of their last status change.
    expect(
      count(
        db,
        `SELECT COUNT(*) AS count FROM tasks t WHERE t.source = 'seed' AND t.status = 'done' AND (t.completed_at IS NULL
           OR t.completed_at <> (SELECT MAX(occurred_at) FROM task_events e WHERE e.task_id = t.id AND e.field = 'status'))`,
      ),
    ).toBe(0);
    // A task's status history ends at its status, and never goes back in time.
    const tasks = db
      .prepare(`SELECT id, status FROM tasks WHERE source = 'seed' AND id NOT IN (${firstMigrationTasks})`)
      .all() as {
      id: string;
      status: string;
    }[];
    for (const task of tasks) {
      const steps = db
        .prepare(
          "SELECT new_value_json, occurred_at FROM task_events WHERE task_id = ? AND field = 'status' ORDER BY rowid",
        )
        .all(task.id) as { new_value_json: string; occurred_at: string }[];
      expect(steps.at(-1) ? JSON.parse(steps.at(-1)!.new_value_json) : "todo").toBe(task.status);
      expect(steps.map((step) => step.occurred_at)).toEqual(steps.map((step) => step.occurred_at).sort());
    }
  });

  it("numbers every task in its project, gives every project its key and fills a few inboxes", () => {
    const db = migratedDatabase();
    db.exec(buildSeedSql(new Date("2026-12-08T00:00:00Z")));
    expect(db.prepare("SELECT id, key FROM projects ORDER BY id").all()).toEqual([
      { id: "prj_launch", key: "CNM" },
      { id: "prj_mobile", key: "MOB" },
      { id: "prj_website", key: "WEB" },
    ]);
    expect(count(db, "SELECT COUNT(*) AS count FROM tasks WHERE number IS NULL")).toBe(0);
    // Numbers run from 1 without gaps, and the counter is at the last one.
    expect(
      count(
        db,
        `SELECT COUNT(*) AS count FROM projects p WHERE p.last_task_number <> (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id)
           OR p.last_task_number <> (SELECT MAX(number) FROM tasks t WHERE t.project_id = p.id)`,
      ),
    ).toBe(0);
    expect(
      count(db, `SELECT COUNT(*) AS count FROM inbox_notifications WHERE user_id = '${userId("local@example.com")}'`),
    ).toBeGreaterThan(0);
  });

  it("can run twice without changing anything", () => {
    const db = migratedDatabase();
    const seed = buildSeedSql(new Date("2026-12-08T00:00:00Z"));
    db.exec(seed);
    const before =
      count(db, "SELECT COUNT(*) AS count FROM tasks") + count(db, "SELECT COUNT(*) AS count FROM task_comments");
    db.exec(seed);
    expect(
      count(db, "SELECT COUNT(*) AS count FROM tasks") + count(db, "SELECT COUNT(*) AS count FROM task_comments"),
    ).toBe(before);
  });

  it("gives people the ids the Worker gives them when they sign in", () => {
    expect(stableId("usr", "sato@example.com")).toBe(workerStableId("usr", "sato@example.com"));
    expect(userId("local@example.com")).toBe(workerStableId("usr", "local@example.com"));
  });
});
