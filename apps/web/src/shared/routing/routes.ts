import { useSyncExternalStore } from "react";

/** The pages in the navigation. */
export const navigationViews = [
  "overview",
  "tasks",
  "board",
  "plan",
  "wiki",
  "integrations",
  "plugins",
  "members",
  "settings",
] as const;
export type NavigationView = (typeof navigationViews)[number];

/** A page of the app: the navigation pages, the pages of one task, and the pages outside a project. */
export type View =
  | NavigationView
  | "task"
  | "newTask"
  | "editTask"
  | "newProject"
  | "invite"
  | "account"
  | "member"
  | "myTasks"
  | "roadmap"
  | "inbox"
  | "projects";

export type Route = {
  view: View;
  /**
   * The project's id. The path carries its slug, read back once the projects have loaded (until then, and for
   * an old link with the id, the segment itself). Null on "/" (which opens the selected project) and on the
   * pages outside a project.
   */
  projectId: string | null;
  taskId: string | null;
  /** The invitation token on /invite/:token. */
  token?: string;
  /** The person on /settings/members/:userId. */
  userId?: string;
};

const segments: Record<
  Exclude<
    View,
    | "overview"
    | "task"
    | "newTask"
    | "editTask"
    | "newProject"
    | "settings"
    | "invite"
    | "account"
    | "member"
    | "myTasks"
    | "roadmap"
    | "inbox"
    | "projects"
  >,
  string
> = {
  tasks: "tasks",
  board: "board",
  plan: "gantt",
  wiki: "wiki",
  integrations: "integrations",
  plugins: "plugins",
  members: "members",
};
const viewBySegment = new Map(Object.entries(segments).map(([view, segment]) => [segment, view as View]));

const changeEvent = "projectflare:navigate";

/** Project ids by slug and back: URLs carry the slug, the app works with the id. */
const projectSlugs = { byId: new Map<string, string>(), bySlug: new Map<string, string>(), version: 0 };

/** Tells routing the projects' slugs; pages read the path again when they change. */
export function registerProjectSlugs(projects: readonly { id: string; slug: string }[]) {
  const changed =
    projects.length !== projectSlugs.byId.size ||
    projects.some((project) => projectSlugs.byId.get(project.id) !== project.slug);
  if (!changed) return;
  projectSlugs.byId = new Map(projects.map((project) => [project.id, project.slug]));
  projectSlugs.bySlug = new Map(projects.map((project) => [project.slug, project.id]));
  projectSlugs.version += 1;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(changeEvent));
}

/**
 * /projects                              → the list of projects (the "Projects" tab on phones)
 * /projects/new                          → new project
 * /projects/:slug                        → overview
 * /projects/:slug/tasks                  → task list (also board, gantt, wiki, integrations, plugins)
 * /projects/:slug/tasks/new              → new task
 * /projects/:slug/tasks/:taskId          → task detail
 * /projects/:slug/tasks/:taskId/edit     → edit task
 * /projects/:slug/members                → project members
 * /my-tasks                              → tasks across the projects (the signed-in person's by default)
 * /roadmap                               → every project on one timeline
 * /inbox                                 → the signed-in person's notifications
 * /settings                              → organization settings
 * /settings/members/:userId              → one person of the organization
 * /account                               → the signed-in person's own settings
 * /invite/:token                         → accept an invitation
 */
export function parseRoute(pathname: string): Route {
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (parts[0] === "settings" && parts[1] === "members" && parts[2])
    return { view: "member", projectId: null, taskId: null, userId: parts[2] };
  if (parts[0] === "settings") return { view: "settings", projectId: null, taskId: null };
  if (parts[0] === "account") return { view: "account", projectId: null, taskId: null };
  if (parts[0] === "my-tasks") return { view: "myTasks", projectId: null, taskId: null };
  if (parts[0] === "roadmap") return { view: "roadmap", projectId: null, taskId: null };
  if (parts[0] === "inbox") return { view: "inbox", projectId: null, taskId: null };
  if (parts[0] === "invite" && parts[1]) return { view: "invite", projectId: null, taskId: null, token: parts[1] };
  if (parts[0] !== "projects") return { view: "overview", projectId: null, taskId: null };
  const [, slug = null, segment, taskId = null, action] = parts;
  if (!slug) return { view: "projects", projectId: null, taskId: null };
  if (slug === "new" && !segment) return { view: "newProject", projectId: null, taskId: null };
  const projectId = projectSlugs.bySlug.get(slug) ?? slug;
  if (!segment) return { view: "overview", projectId, taskId: null };
  if (segment === "tasks" && taskId === "new") return { view: "newTask", projectId, taskId: null };
  if (segment === "tasks" && taskId && action === "edit") return { view: "editTask", projectId, taskId };
  if (segment === "tasks" && taskId) return { view: "task", projectId, taskId };
  return { view: viewBySegment.get(segment) ?? "overview", projectId, taskId: null };
}

export function routePath(route: Route) {
  if (route.view === "settings") return "/settings";
  if (route.view === "member") return `/settings/members/${encodeURIComponent(route.userId ?? "")}`;
  if (route.view === "account") return "/account";
  if (route.view === "myTasks") return "/my-tasks";
  if (route.view === "roadmap") return "/roadmap";
  if (route.view === "inbox") return "/inbox";
  if (route.view === "newProject") return "/projects/new";
  if (route.view === "projects") return "/projects";
  if (route.view === "invite") return `/invite/${encodeURIComponent(route.token ?? "")}`;
  if (!route.projectId) return "/";
  const base = `/projects/${encodeURIComponent(projectSlugs.byId.get(route.projectId) ?? route.projectId)}`;
  if (route.view === "overview") return base;
  if (route.view === "newTask") return `${base}/tasks/new`;
  if (route.view === "task" || route.view === "editTask") {
    if (!route.taskId) return `${base}/tasks`;
    const task = `${base}/tasks/${encodeURIComponent(route.taskId)}`;
    return route.view === "editTask" ? `${task}/edit` : task;
  }
  return `${base}/${segments[route.view]}`;
}

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

export function useRoute() {
  // The slugs' version is part of the snapshot, so the path is read again once they are known.
  const snapshot = useSyncExternalStore(subscribe, () => `${projectSlugs.version}:${window.location.pathname}`);
  return parseRoute(snapshot.slice(snapshot.indexOf(":") + 1));
}

/**
 * Goes to a page. The query string (filters, search, page number) belongs to the page it was set on,
 * so it is dropped unless `search` gives the new one.
 */
export function navigate(route: Route, options: { replace?: boolean; search?: string } = {}) {
  const url = `${routePath(route)}${options.search ?? ""}`;
  if (url === `${window.location.pathname}${window.location.search}`) return;
  if (options.replace) window.history.replaceState(window.history.state, "", url);
  else {
    window.history.pushState(null, "", url);
    window.scrollTo({ top: 0 });
  }
  window.dispatchEvent(new Event(changeEvent));
}

/** The project in the current path. */
export function useProjectId() {
  return useRoute().projectId;
}
