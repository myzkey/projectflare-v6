import { describe, expect, it } from "vitest";
import { tasksCsv, wikiFiles } from "../apps/web/src/features/export-project/model/build-project-export";
import { crc32, createZip } from "../apps/web/src/shared/lib/zip";

const text = (value: string) => new TextEncoder().encode(value);

describe("project export files", () => {
  it("computes the ZIP checksum", () => {
    expect(crc32(text("123456789"))).toBe(0xcbf43926);
  });

  it("writes a ZIP whose directory names each file in UTF-8 and points at its stored bytes", async () => {
    const files = [
      { name: "manifest.json", data: text('{"ok":true}') },
      { name: "wiki/設計/画面.md", data: text("# 画面\n") },
    ];
    const bytes = new Uint8Array(await createZip(files).arrayBuffer());
    const view = new DataView(bytes.buffer);
    const decoder = new TextDecoder();
    // The end record: the number of entries and where the directory starts.
    const end = bytes.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    let at = view.getUint32(end + 16, true);
    for (const file of files) {
      expect(view.getUint32(at, true)).toBe(0x02014b50);
      expect(view.getUint16(at + 8, true) & 0x0800).toBe(0x0800);
      expect(view.getUint32(at + 16, true)).toBe(crc32(file.data));
      const nameLength = view.getUint16(at + 28, true);
      expect(decoder.decode(bytes.slice(at + 46, at + 46 + nameLength))).toBe(file.name);
      const local = view.getUint32(at + 42, true);
      expect(view.getUint32(local, true)).toBe(0x04034b50);
      const start = local + 30 + view.getUint16(local + 26, true);
      expect(decoder.decode(bytes.slice(start, start + file.data.length))).toBe(decoder.decode(file.data));
      at += 46 + nameLength;
    }
  });

  it("lists tasks as CSV with names for ids, keys, and quoted cells", () => {
    const csv = tasksCsv({
      project: [{ id: "prj_a", key: "MOB" }],
      statuses: [{ id: "todo", name: "未着手" }],
      members: [{ user_id: "usr_1", name: "Dev" }],
      milestones: [],
      categories: [],
      tasks: [
        {
          id: "tsk_1",
          number: 1,
          title: 'Say "hi", then go',
          status: "todo",
          assignee_user_id: "usr_1",
          tags_json: '["a","b"]',
        },
        { id: "tsk_2", number: 2, title: "Child", status: "todo", parent_task_id: "tsk_1", tags_json: "[]" },
      ],
    });
    const lines = csv
      .replace(/^\uFEFF/, "")
      .trim()
      .split("\r\n");
    expect(lines[0]).toMatch(/^key,title,status,assignee/);
    expect(lines[1]).toMatch(/^MOB-1,"Say ""hi"", then go",未着手,Dev,/);
    expect(lines[1]).toContain('"a, b"');
    expect(lines[2]).toContain(",MOB-1,");
  });

  it("puts wiki pages in folders by their parents, keeping same-named pages apart", () => {
    const files = wikiFiles([
      { id: "w1", title: "設計", slug: "design", body_markdown: "top" },
      { id: "w2", title: "画面/URL", slug: "urls", parent_page_id: "w1", body_markdown: "child" },
      { id: "w3", title: "設計", slug: "design-2", body_markdown: "again" },
    ]);
    expect(files.map((file) => file.name)).toEqual(["wiki/設計.md", "wiki/設計/画面_URL.md", "wiki/設計-w3.md"]);
  });
});
