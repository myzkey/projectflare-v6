import { flushSync } from "react-dom";
import { useSyncExternalStore } from "react";

/** The pages in the navigation. */
export const navigationViews = [
  "overview",
  "tasks",
  "board",
  "plan",
  "wiki",
  /** The project's settings: general, members, roles, integrations, plugins. */
  "projectSettings",
  "settings",
] as const;
export type NavigationView = (typeof navigationViews)[number];

/** A page of the app: the navigation pages, the pages of one task, and the pages outside a project. */
export type View =
  | NavigationView
  | "task"
  | "newTask"
  | "editTask"
  /** (Old) a project's integrations and plugins: tabs of its settings now, where the router sends them. */
  | "integrations"
  | "plugins"
  /** The project's members, now a tab of its settings: old links are sent there. */
  | "members"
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
    | "projectSettings"
    | "members"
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
 * Task ids by key and back: a task's URL carries its key (MOB-4) once it is known, an id otherwise (and an old link
 * with the id still opens it). A key changes with its project's key: a link with the old one then finds nothing.
 */
const taskKeyIndex = { byId: new Map<string, string>(), byKey: new Map<string, string>(), version: 0 };

/** Tells routing the keys of some tasks (a project's, or those across projects); pages read the path again. */
export function registerTaskKeys(tasks: readonly { id: string; task_key?: string | null }[]) {
  let changed = false;
  for (const task of tasks) {
    if (!task.task_key || taskKeyIndex.byId.get(task.id) === task.task_key) continue;
    const before = taskKeyIndex.byId.get(task.id);
    if (before) taskKeyIndex.byKey.delete(before);
    taskKeyIndex.byId.set(task.id, task.task_key);
    taskKeyIndex.byKey.set(task.task_key, task.id);
    changed = true;
  }
  if (!changed) return;
  taskKeyIndex.version += 1;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(changeEvent));
}

/** A task's id from its URL segment: its key (any case) once known, else the segment itself (an id, or a key yet
 * to be learned). */
function taskIdFromSegment(segment: string) {
  return taskKeyIndex.byKey.get(segment.toUpperCase()) ?? segment;
}

/**
 * /projects                              → the list of projects (the "Projects" tab on phones)
 * /projects/new                          → new project
 * /projects/:slug                        → overview
 * /projects/:slug/tasks                  → task list (also board, gantt, wiki, integrations, plugins)
 * /projects/:slug/tasks/new              → new task
 * /projects/:slug/tasks/:key             → task detail (:key is MOB-4; a task id works too)
 * /projects/:slug/tasks/:key/edit        → edit task
 * /projects/:slug/settings               → the project's settings: general, members (?tab=)
 * /projects/:slug/members, /integrations, /plugins → (old) sent to those tabs of the settings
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
  if (segment === "settings" && !taskId) return { view: "projectSettings", projectId, taskId: null };
  if (segment === "members" && !taskId) return { view: "members", projectId, taskId: null };
  if (segment === "tasks" && taskId === "new") return { view: "newTask", projectId, taskId: null };
  if (segment === "tasks" && taskId && action === "edit")
    return { view: "editTask", projectId, taskId: taskIdFromSegment(taskId) };
  if (segment === "tasks" && taskId) return { view: "task", projectId, taskId: taskIdFromSegment(taskId) };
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
  if (route.view === "projectSettings") return `${base}/settings`;
  if (route.view === "members") return `${base}/members`;
  if (route.view === "newTask") return `${base}/tasks/new`;
  if (route.view === "task" || route.view === "editTask") {
    if (!route.taskId) return `${base}/tasks`;
    const task = `${base}/tasks/${encodeURIComponent(taskKeyIndex.byId.get(route.taskId) ?? route.taskId)}`;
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
  // The slugs' and task keys' versions are part of the snapshot, so the path is read again once they are known.
  const snapshot = useSyncExternalStore(
    subscribe,
    () => `${projectSlugs.version}.${taskKeyIndex.version}:${window.location.pathname}`,
  );
  return parseRoute(snapshot.slice(snapshot.indexOf(":") + 1));
}

/**
 * Goes to a page. The query string (filters, search, page number) belongs to the page it was set on,
 * so it is dropped unless `search` gives the new one.
 */
export function navigate(route: Route, options: { replace?: boolean; search?: string } = {}) {
  const url = `${routePath(route)}${options.search ?? ""}`;
  if (url === `${window.location.pathname}${window.location.search}`) return;
  const go = () => {
    if (options.replace) window.history.replaceState(window.history.state, "", url);
    else {
      window.history.pushState(null, "", url);
      window.scrollTo({ top: 0 });
    }
    window.dispatchEvent(new Event(changeEvent));
  };
  // Another page (not the same page with other filters): the old one fades as the new one rises into place.
  if (!options.replace && routePath(route) !== window.location.pathname) pageTransition(go);
  else go();
}

/**
 * Runs `change` as a view transition of the page's content, where the browser can and motion is welcome; the new
 * page is rendered at once inside it, so the browser has both to blend. Elsewhere `change` simply runs.
 */
function pageTransition(change: () => void) {
  const root = document.documentElement;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (typeof document.startViewTransition !== "function" || reduced) return change();
  // Named only while it moves, so the content is not a layer of its own (with its own stacking) the rest of the time.
  root.dataset.pageTransition = "";
  const transition = document.startViewTransition(() => flushSync(change));
  void transition.finished.finally(() => delete root.dataset.pageTransition);
}

/** The project in the current path. */
export function useProjectId() {
  return useRoute().projectId;
}
