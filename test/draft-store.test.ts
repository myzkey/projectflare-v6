import { describe, expect, it } from "vitest";
import {
  createMemoryDraftStorage,
  discardDraft,
  type Draft,
  draftRecovery,
  loadDraft,
  writeEmergencyDraft,
} from "../apps/web/src/shared/lib/draft-store";
import { diffLines } from "../apps/web/src/shared/lib/line-diff";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, value),
  };
}

const draft = (overrides: Partial<Draft> = {}): Draft => ({
  key: "wiki:p1",
  baseRevision: 3,
  title: "Runbook",
  markdown: "edited",
  updatedAt: 1000,
  ...overrides,
});

describe("drafts", () => {
  it("offers the newer of the IndexedDB draft and the emergency copy", async () => {
    const storage = createMemoryDraftStorage();
    const local = memoryStorage();
    await storage.put(draft({ markdown: "autosaved", updatedAt: 1000 }));
    writeEmergencyDraft(draft({ markdown: "written on pagehide", updatedAt: 2000 }), local);

    expect((await loadDraft(storage, "wiki:p1", local))?.markdown).toBe("written on pagehide");

    writeEmergencyDraft(draft({ markdown: "older", updatedAt: 500 }), local);
    expect((await loadDraft(storage, "wiki:p1", local))?.markdown).toBe("autosaved");
  });

  it("forgets both copies when discarded, and never reads another page's draft", async () => {
    const storage = createMemoryDraftStorage();
    const local = memoryStorage();
    await storage.put(draft());
    writeEmergencyDraft(draft(), local);
    expect(await loadDraft(storage, "wiki:other", local)).toBeNull();

    await discardDraft(storage, "wiki:p1", local);
    expect(await loadDraft(storage, "wiki:p1", local)).toBeNull();
  });

  it("decides what to do with a draft against the page on the server", () => {
    const page = { title: "Runbook", markdown: "saved", revision: 3 };
    expect(draftRecovery(null, page)).toBe("none");
    expect(draftRecovery(draft({ markdown: "saved" }), page)).toBe("discard");
    expect(draftRecovery(draft(), page)).toBe("offer");
    expect(draftRecovery(draft({ baseRevision: 2 }), page)).toBe("conflict");
    expect(draftRecovery(draft({ baseRevision: null }), { ...page, revision: null })).toBe("offer");
  });
});

describe("diffLines", () => {
  it("marks removed and added lines around unchanged ones", () => {
    expect(diffLines("a\nb\nc", "a\nB\nc\nd")).toEqual([
      { kind: "same", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "added", text: "B" },
      { kind: "same", text: "c" },
      { kind: "added", text: "d" },
    ]);
  });

  it("returns only unchanged lines for equal texts", () => {
    expect(diffLines("x\ny", "x\ny").every((line) => line.kind === "same")).toBe(true);
  });
});
