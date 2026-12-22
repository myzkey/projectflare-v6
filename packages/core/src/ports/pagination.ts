/** Keyset cursor for lists ordered newest first: return only items older than this one. */
export type Cursor = {
  createdAt: string;
  id: string;
};
