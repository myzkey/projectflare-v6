/**
 * Unsaved edits survive reloads and crashes: drafts go to IndexedDB as you type, and to localStorage
 * synchronously when the page is hidden or closed (IndexedDB writes may not finish while a page unloads).
 * On open, the newer of the two is offered back.
 */
export type Draft = {
  /** e.g. "wiki:<pageId>" or "wiki:new:<projectId>". */
  key: string;
  /** The server revision the edit started from (null for something new). */
  baseRevision: number | null;
  title: string;
  markdown: string;
  updatedAt: number;
};

export type DraftStorage = {
  get(key: string): Promise<Draft | null>;
  put(draft: Draft): Promise<void>;
  delete(key: string): Promise<void>;
};

const databaseName = "projectflare-drafts";
const storeName = "drafts";
const emergencyPrefix = "projectflare:draft:";

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** IndexedDB, or memory where it is unavailable (private modes, tests). */
export function createDraftStorage(): DraftStorage {
  if (typeof indexedDB === "undefined") return createMemoryDraftStorage();
  let database: Promise<IDBDatabase> | null = null;
  const db = () => {
    database ??= new Promise((resolve, reject) => {
      const open = indexedDB.open(databaseName, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(storeName, { keyPath: "key" });
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    return database;
  };
  const store = async (mode: IDBTransactionMode) => (await db()).transaction(storeName, mode).objectStore(storeName);
  return {
    get: async (key) => ((await request((await store("readonly")).get(key))) as Draft | undefined) ?? null,
    put: async (draft) => void (await request((await store("readwrite")).put(draft))),
    delete: async (key) => void (await request((await store("readwrite")).delete(key))),
  };
}

export function createMemoryDraftStorage(): DraftStorage {
  const drafts = new Map<string, Draft>();
  return {
    get: async (key) => drafts.get(key) ?? null,
    put: async (draft) => void drafts.set(draft.key, draft),
    delete: async (key) => void drafts.delete(key),
  };
}

/** Synchronous copy for pagehide: small, last-resort, one per key. */
export function writeEmergencyDraft(draft: Draft, storage: Storage | undefined = globalThis.localStorage) {
  try {
    storage?.setItem(emergencyPrefix + draft.key, JSON.stringify(draft));
  } catch {
    // Quota exceeded or storage disabled: IndexedDB still has the last autosave.
  }
}

export function readEmergencyDraft(key: string, storage: Storage | undefined = globalThis.localStorage): Draft | null {
  try {
    const value = storage?.getItem(emergencyPrefix + key);
    const draft = value ? (JSON.parse(value) as Draft) : null;
    return draft && draft.key === key && typeof draft.markdown === "string" ? draft : null;
  } catch {
    return null;
  }
}

export function clearEmergencyDraft(key: string, storage: Storage | undefined = globalThis.localStorage) {
  try {
    storage?.removeItem(emergencyPrefix + key);
  } catch {
    // Nothing to clear.
  }
}

/** The newer of the IndexedDB draft and the emergency copy. */
export async function loadDraft(storage: DraftStorage, key: string, local?: Storage): Promise<Draft | null> {
  const [saved, emergency] = [await storage.get(key).catch(() => null), readEmergencyDraft(key, local)];
  if (!saved) return emergency;
  if (!emergency) return saved;
  return emergency.updatedAt > saved.updatedAt ? emergency : saved;
}

export async function discardDraft(storage: DraftStorage, key: string, local?: Storage) {
  clearEmergencyDraft(key, local);
  await storage.delete(key).catch(() => undefined);
}

/**
 * What to do with a draft found when opening a page:
 * - "discard": it holds nothing the server does not already have
 * - "offer": it has unsaved changes on top of the current revision
 * - "conflict": it has unsaved changes, and the page changed on the server since the draft started
 */
export function draftRecovery(
  draft: Draft | null,
  current: { title: string; markdown: string; revision: number | null },
): "none" | "discard" | "offer" | "conflict" {
  if (!draft) return "none";
  if (draft.title === current.title && draft.markdown === current.markdown) return "discard";
  if (draft.baseRevision !== null && current.revision !== null && draft.baseRevision < current.revision) {
    return "conflict";
  }
  return "offer";
}
