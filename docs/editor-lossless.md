# Wiki Editing: No Lost Work

## Conflicts

Every wiki page has a `revision` number. The editor sends the revision it started from as `expectedRevision`:

- the same as the server's: saved as revision + 1;
- older: `409 wiki_revision_conflict` with `currentRevision` and the current title and body. Nothing is written.

The server checks twice: in the use case, and again in the guarded `UPDATE … WHERE revision = ?` that writes the page and its revision row in one transaction, so a save landing in between also conflicts. Saving without a change makes no revision. Clients that send no `expectedRevision` keep the old behaviour (the edit applies to the current revision).

On a conflict the editor keeps your edit as a draft and shows the differences from the latest version, with three choices: overwrite with yours, load the latest version, or keep editing.

Restoring an earlier version (`POST /api/wiki/:id/revisions/:revisionId/restore`) saves it as a new revision; history is never rewritten.

## Drafts

While you type, the edit is saved to IndexedDB (`projectflare-drafts`). When the tab is hidden or closed it is also written synchronously to `localStorage`, because IndexedDB writes may not finish while a page unloads. When the page is opened again, the newer copy is offered back:

| Draft compared with the server        | What happens                                      |
| ------------------------------------- | ------------------------------------------------- |
| Same title and body                   | Deleted silently.                                 |
| Different, same base revision         | "You have an unsaved draft" — restore or discard. |
| Different, and the page changed since | Offered too; saving it shows the differences.     |

Drafts are deleted once saved.

## Markdown Round Trips

`test/markdown-lossless.test.ts` loads each fixture into the editor and exports it again: the Markdown must come back byte for byte, and stay stable on a second pass. Known differences are listed in the test with their exact output, so a fix or a new loss shows up there. Today: a `<` in text is exported as `&#60;` (the rendered page is the same).

Add a fixture whenever the editor gains a node or a Markdown transformer.
