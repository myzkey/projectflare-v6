import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";

const migrations = new URL("../migrations/", import.meta.url);
const files = readdirSync(migrations)
  .filter((name) => name.endsWith(".sql"))
  .sort();
const run = (db: DatabaseSync, file: string) => db.exec(readFileSync(new URL(file, migrations), "utf8"));
const count = (db: DatabaseSync, table: string) =>
  (db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number }).count;

describe("migrations", () => {
  it("drops the organization URL name without deleting what belongs to the organization", () => {
    // D1 enforces foreign keys, so a careless rebuild of workspaces would cascade into every project.
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    const index = files.indexOf("0004_drop_workspace_slug.sql");
    // D1 runs each migration in a transaction, which the deferred foreign keys rely on.
    for (const file of files.slice(0, index)) {
      db.exec("BEGIN;");
      run(db, file);
      db.exec("COMMIT;");
    }
    db.exec(`
      INSERT INTO workspaces (id, name, slug) VALUES ('ws_1', 'Acme', 'acme');
      INSERT INTO users (id, email, name) VALUES ('usr_1', 'a@example.com', 'A');
      INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ('ws_1', 'usr_1', 'owner');
      INSERT INTO projects (id, workspace_id, name) VALUES ('prj_1', 'ws_1', 'One');
    `);

    db.exec("BEGIN;");
    run(db, files[index] ?? "");
    db.exec("COMMIT;");

    expect(db.prepare("SELECT * FROM workspaces WHERE id = 'ws_1'").get()).toEqual(
      expect.objectContaining({ id: "ws_1", name: "Acme" }),
    );
    expect(db.prepare("PRAGMA table_info(workspaces)").all()).not.toContainEqual(
      expect.objectContaining({ name: "slug" }),
    );
    expect(count(db, "workspace_members WHERE workspace_id = 'ws_1'")).toBe(1);
    expect(count(db, "projects WHERE workspace_id = 'ws_1'")).toBe(1);
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("gives existing projects a slug from their id, unique in the organization", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys = ON;");
    for (const file of files) {
      db.exec("BEGIN;");
      run(db, file);
      db.exec("COMMIT;");
    }
    // The first migration's demo project.
    expect(db.prepare("SELECT slug FROM projects WHERE id = 'prj_launch'").get()).toEqual({ slug: "prj-launch" });
    expect(() =>
      db.exec("INSERT INTO projects (id, workspace_id, name, slug) VALUES ('prj_2', 'ws_demo', 'Two', 'prj-launch')"),
    ).toThrow(/UNIQUE/);
  });
});
