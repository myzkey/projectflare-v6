# Onboarding

What a new installation and a new member see the first time, and where it is kept.

## The First Owner: A Walk-Through

On a fresh installation the first person to sign in becomes the owner of its organization (see
[setup-browser.md](setup-browser.md)). Before anything else they go through a few steps, each on its own screen:

1. **The language, the organization and you.** The language comes first (for this browser, as in Personal settings);
   then the organization's name (the starting names "ProjectFlare Demo" and "ProjectFlare"
   are not offered as one) and their own display name.
2. **The sample project** (D1 installations only, which start with "Cloudflare Native MVP"): keep it to try things
   out, or remove it with its tasks, wiki pages and files and start empty.
3. **A first project.** A name is enough; it can be skipped.
4. **Invitations.** The usual invitation form; it can be skipped.

Finishing records `workspaces.onboarded_at` and an audit entry (`workspace.onboarding.complete`), then opens the new
project (or the kept sample, or the project list). Until then every owner or admin of that organization who signs in
gets the walk-through; a member does not, and the app never waits on it: when the state cannot be loaded, the app
opens as if the organization were set up.

## Getting Started

After the walk-through, the overview of every project shows its owners and admins a **Getting started** list of
what is left. Each step is ticked off by what the organization shows, not by a click:

| Step                      | Done when                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------ |
| Create your first project | The organization has a project other than the sample                                             |
| Invite your team          | It has a second member, or an invitation was ever sent                                           |
| Get ready for updates     | `DEPLOY_HOOK_URL` is set ([updates.md](updates.md)); only in the installation's own organization |
| Remove the sample project | The sample is gone (removing it asks first, and cannot be undone)                                |

The list goes away once every step is done, or for everyone when an admin hides it (`workspaces.checklist_dismissed_at`).

## Members: A Welcome

Someone who joins an organization that is already set up (through an invitation) sees a short welcome once: where
their tasks, mentions and personal settings are. Closing it in any way records `workspace_members.welcomed_at`, so it
does not come back on another device.

## Existing Installations

`migrations/0014_onboarding.sql` (and `migrations-postgres/0006_onboarding.sql`) only add columns. An organization
that already has members is marked as set up, and its members as welcomed, so nobody already using an installation
gets the walk-through or the welcome; the Getting started list still shows its admins what is left.

## API

| Route                                          | Who                                                                                                              |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GET /api/workspaces/:id/onboarding`           | Members: the state, the steps and the sample project's id                                                        |
| `POST /api/workspaces/:id/onboarding/welcome`  | Members: the welcome was seen                                                                                    |
| `POST /api/workspaces/:id/onboarding/complete` | Owners and admins: the walk-through is done                                                                      |
| `POST /api/workspaces/:id/onboarding/dismiss`  | Owners and admins: hide Getting started                                                                          |
| `DELETE /api/workspaces/:id/sample-project`    | Owners and admins: remove the sample project (`project.sample.remove`); no other project can be removed this way |
