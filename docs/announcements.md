# Announcements

The inbox has two tabs: **Notifications** (tasks assigned to you, comments on your tasks, mentions) and
**Announcements**. The bell at the top of every page counts what is unread in both.

## What Comes In

| Item                           | Who sees it                                              | When                                                                                                           |
| ------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| An announcement                | Everyone in the organization                             | An owner or admin posts it from the tab (**Write an announcement**: a title and, optionally, Markdown)         |
| ProjectFlare was updated to vX | Everyone                                                 | The installation deployed a release (`system_deployments`, see [updates.md](updates.md))                       |
| ProjectFlare vX is out         | Owners and admins of the installation's own organization | The last release check found a newer release than the one running; **Open updates** leads to Settings → System |

Owners and admins can delete an announcement; posting and deleting are recorded in the audit log
(`announcement.create`, `announcement.delete`).

## Read And Unread

Each person reads each item once (`announcement_reads`): with its check mark, or all at once. What was posted or
deployed before someone joined the organization counts as read for them, so a new member does not start with a
pile of old news. The author of an announcement has read it.

## API

| Route                                                      | Who                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `GET /api/workspaces/:id/announcements`                    | Members: `{ items, unreadCount }`, newest first                                      |
| `POST /api/workspaces/:id/announcements/read`              | Members: `{ itemIds }`, or `{}` for all                                              |
| `POST /api/workspaces/:id/announcements`                   | Owners and admins: `{ title, body }` (title up to 120 characters, body up to 10,000) |
| `DELETE /api/workspaces/:id/announcements/:announcementId` | Owners and admins                                                                    |

`migrations/0015_announcements.sql` (PostgreSQL: `0007_announcements.sql`) only adds tables.
