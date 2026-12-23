import {
  AppShell,
  Avatar,
  AvatarButton,
  Badge,
  BottomNavItem,
  Brand,
  Button,
  NavItem,
  NavMenu,
  NotificationButton,
  PageTransition,
  ProjectHeader,
  SearchButton,
  Skeleton,
  Text,
  UserCard,
} from "@projectflare/ui";
import { Bell, GanttChartSquare, Inbox, List, ListTodo, Plus, Search } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { projectLook, projectNs, useCurrentProject, usePermissions, useSession } from "@/entities/project";
import { useUnreadNotificationCount } from "@/entities/inbox";
import { useAnnouncements } from "@/features/announcements";
import { useWorkspaceTasks } from "@/entities/task";
import { CommandPalette } from "@/features/command-palette";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatLongDate } from "@/shared/lib";
import { type NavigationView, navigate, navigationViews, useRoute } from "@/shared/routing";
import { layoutNs } from "../i18n";
import { useProjectFigures } from "../model/project-figures";
import { AppNotices } from "./app-notices";
import { NavIcon } from "./nav-icon";
import { AccountSheet, ProjectsSheet } from "./phone-sheets";
import { SidebarProjects } from "./sidebar-projects";

/** Task pages that belong under "Tasks" in the navigation. */
const taskViews = new Set<string>(["task", "newTask", "editTask"]);
const projectSettingsViews = new Set<string>(["members", "integrations", "plugins"]);

/** The primary button at the end of the page header. Each page picks its own; most have none. */
export type HeaderAction = "newTask";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** ⌘K / Ctrl+K opens the command palette, from anywhere. */
function usePaletteShortcut(open: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        open();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);
}

/**
 * The frame of every page. The sidebar (a rail of icons on tablets) holds search, the pages across projects (my
 * tasks, roadmap, inbox) and the projects; a project's pages are tabs in its header across the top. On phones there
 * is no sidebar: tabs at the bottom lead to my tasks, the projects, search and the inbox, the page's header is the
 * top bar, and the project's name in it opens the list of projects. `headerAction` is the page's main action.
 */
export function AppLayout({ headerAction, children }: { headerAction?: HeaderAction; children: ReactNode }) {
  const { t, locale } = useAppTranslation(layoutNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { t: projectT } = useAppTranslation(projectNs);
  const route = useRoute();
  const { me, workspace } = useSession();
  const project = useCurrentProject();
  // The search and the sheets remember the page they were opened on: going to another (e.g. from the tab bar while
  // searching) closes them.
  const location = `${route.view}:${route.projectId ?? ""}:${route.taskId ?? ""}`;
  const [palette, setPalette] = useState<string | null>(null);
  const [openSheet, setOpenSheet] = useState<{ kind: "projects" | "account"; on: string } | null>(null);
  const paletteOpen = palette === location;
  const setPaletteOpen = (open: boolean) => setPalette(open ? location : null);
  const sheet = openSheet?.on === location ? openSheet.kind : null;
  const setSheet = (kind: "projects" | "account") => setOpenSheet({ kind, on: location });
  // Stable, as the sheet keeps the focus while its onClose stays the same.
  const closeSheet = useCallback(() => setOpenSheet(null), []);
  usePaletteShortcut(() => setPaletteOpen(true));
  const projectId = project?.id ?? route.projectId;
  const permissions = usePermissions(projectId);
  // Open tasks across the projects: counts in the sidebar, and whether a project is behind.
  const workspaceId = workspace?.id ?? null;
  const { figures, isPending: figuresPending } = useProjectFigures();
  const { tasks: myOpenTasks } = useWorkspaceTasks(workspaceId, { assignee: "me", status: "open" });
  // The bell counts both tabs of the inbox: notifications and announcements.
  const unread = useUnreadNotificationCount(workspaceId) + useAnnouncements(workspaceId).unreadCount;
  // The organization settings are not about the project: they sit at the bottom, next to the signed-in person.
  const projectViews = navigationViews.filter((view) => view !== "settings");
  const isActive = (view: NavigationView) =>
    route.view === view ||
    (taskViews.has(route.view) && view === "tasks") ||
    // Integrations and plugins are tabs of the project's settings.
    (projectSettingsViews.has(route.view) && view === "projectSettings");
  // Pages outside a project (organization, personal settings, a new project, the pages across projects): no
  // project is current, and its header and tabs are not shown.
  const organizationPage = route.view === "settings" || route.view === "member";
  const pageOutsideProject =
    organizationPage ||
    route.view === "myTasks" ||
    route.view === "roadmap" ||
    route.view === "inbox" ||
    route.view === "account" ||
    route.view === "newProject" ||
    route.view === "projects";
  const go = (view: NavigationView) => navigate({ view, projectId, taskId: null });
  const goTo = (view: "myTasks" | "roadmap" | "inbox" | "projects" | "account" | "settings" | "newProject") =>
    navigate({ view, projectId, taskId: null });
  // Unknown until the figures load: a grey pill in its place, never "on track" before anything is counted.
  const behind = project ? (figures.get(project.id)?.overdue ?? 0) > 0 : false;

  const newTaskButton = headerAction === "newTask" && permissions.canEdit && (
    // Phones: only the icon, so the project's name keeps the top bar.
    <Button
      icon={<Plus />}
      compactLabel={true}
      aria-label={t("newTask")}
      disabled={!project}
      onClick={() => navigate({ view: "newTask", projectId, taskId: null })}
    >
      {t("newTask")}
    </Button>
  );

  // Every page's header ends with the bell (not on phones, whose tab bar has it).
  const bell = (
    <NotificationButton
      icon={<Bell />}
      label={t("nav.inbox")}
      count={unread}
      countLabel={t("unreadCount", { count: unread })}
      active={route.view === "inbox"}
      onClick={() => goTo("inbox")}
    />
  );

  // The title of a page outside the projects; the organization's pages are titled with its name.
  const pageTitles: Partial<Record<string, string>> = {
    account: t("account"),
    myTasks: t("nav.myTasks"),
    roadmap: t("nav.roadmap"),
    inbox: t("nav.inbox"),
    projects: t("nav.projects"),
    newProject: projectT("new"),
  };
  const pageTitle = pageTitles[route.view] ?? workspace?.name ?? t("nav.settings");
  const openCount = (id: string) => figures.get(id)?.open;

  return (
    <>
      <AppShell
        collapseLabel={t("collapseSidebar")}
        expandLabel={t("expandSidebar")}
        bottomNavLabel={t("mainNav")}
        bottomNav={
          <>
            <BottomNavItem
              icon={<ListTodo />}
              label={t("nav.myTasks")}
              active={!paletteOpen && route.view === "myTasks"}
              onClick={() => goTo("myTasks")}
            />
            <BottomNavItem
              icon={<List />}
              label={t("nav.projects")}
              active={!paletteOpen && (route.view === "projects" || route.view === "roadmap" || !pageOutsideProject)}
              onClick={() => goTo("projects")}
            />
            <BottomNavItem
              icon={<Search />}
              label={t("nav.search")}
              active={paletteOpen}
              onClick={() => setPaletteOpen(true)}
            />
            <BottomNavItem
              icon={<Bell />}
              label={t("nav.inbox")}
              badge={unread}
              badgeLabel={t("unreadCount", { count: unread })}
              active={!paletteOpen && route.view === "inbox"}
              onClick={() => goTo("inbox")}
            />
          </>
        }
        brand={
          <Brand
            name="ProjectFlare"
            tagline={workspace?.name ?? t("noWorkspace")}
            label={t("nav.myTasks")}
            onClick={() => goTo("myTasks")}
          />
        }
        switcher={
          <SearchButton label={t("search")} shortcut={isMac ? "⌘K" : "Ctrl K"} onClick={() => setPaletteOpen(true)} />
        }
        nav={
          <NavMenu label="Workspace">
            <NavItem
              icon={<ListTodo />}
              label={t("nav.myTasks")}
              count={myOpenTasks.length}
              active={route.view === "myTasks"}
              onClick={() => goTo("myTasks")}
            />
            <NavItem
              icon={<GanttChartSquare />}
              label={t("nav.roadmap")}
              active={route.view === "roadmap"}
              onClick={() => goTo("roadmap")}
            />
            <NavItem
              icon={<Inbox />}
              label={t("nav.inbox")}
              count={unread || undefined}
              alert={true}
              active={route.view === "inbox"}
              onClick={() => goTo("inbox")}
            />
          </NavMenu>
        }
        sections={
          <SidebarProjects
            currentId={pageOutsideProject ? null : (project?.id ?? null)}
            isActive={isActive}
            openCount={openCount}
            canCreate={permissions.isWorkspaceAdmin}
          />
        }
        footer={
          <>
            <NavMenu label="Organization">
              <NavItem
                icon={<NavIcon view="settings" />}
                label={t("nav.settings")}
                active={organizationPage}
                onClick={() => go("settings")}
              />
            </NavMenu>
            <UserCard
              caption={t("signedIn")}
              name={me?.name}
              detail={me?.email}
              label={t("account")}
              active={route.view === "account"}
              onClick={() => goTo("account")}
            />
          </>
        }
        header={
          pageOutsideProject ? (
            // Pages outside the projects have the same bar, with only their title; on phones it starts with the
            // account's avatar, as the projects' starts with a way back.
            <ProjectHeader
              title={pageTitle}
              leading={organizationPage && workspace ? <Avatar name={workspace.name} /> : undefined}
              start={
                <AvatarButton
                  name={me?.name || me?.email || "?"}
                  label={t("accountMenu")}
                  expanded={sheet === "account"}
                  onClick={() => setSheet("account")}
                />
              }
              badge={
                route.view === "myTasks" ? (
                  <Text size="sm" tone="subtle">
                    {formatLongDate(today(), locale)}
                  </Text>
                ) : undefined
              }
              actions={bell}
            />
          ) : (
            <ProjectHeader
              title={project?.name ?? t("noProject")}
              color={project ? projectLook(project).color : undefined}
              icon={project ? projectLook(project).icon : undefined}
              badge={
                project &&
                (figuresPending ? (
                  <Skeleton shape="pill" width="sm" />
                ) : behind ? (
                  <Badge tone="danger">{t("behind")}</Badge>
                ) : (
                  <Badge tone="success">{t("onTrack")}</Badge>
                ))
              }
              actions={
                <>
                  {bell}
                  {newTaskButton}
                </>
              }
              back={{ label: t("backToProjects"), onClick: () => goTo("projects") }}
              switcher={{ label: t("switchProject"), onClick: () => setSheet("projects") }}
              tabsLabel="Primary"
              moreTabsLabel={t("moreTabs")}
              allTabsLabel={t("allTabs")}
              closeLabel={commonT("dismiss")}
              tabs={projectViews.map((view) => ({
                id: view,
                icon: <NavIcon view={view} />,
                label: t(`nav.${view}`),
                active: isActive(view),
                onClick: () => go(view),
              }))}
            />
          )
        }
      >
        {/* Messages about the whole app float at the bottom, over the page, which does not move. */}
        <AppNotices />

        {/* Each page fades in as it opens. */}
        <PageTransition pageKey={`${route.view}:${route.projectId ?? ""}:${route.taskId ?? ""}`}>
          {children}
        </PageTransition>
      </AppShell>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <ProjectsSheet
        open={sheet === "projects"}
        onClose={closeSheet}
        currentId={project?.id ?? null}
        openCount={(id) => openCount(id) ?? 0}
        canCreate={permissions.isWorkspaceAdmin}
      />
      <AccountSheet open={sheet === "account"} onClose={closeSheet} />
    </>
  );
}
