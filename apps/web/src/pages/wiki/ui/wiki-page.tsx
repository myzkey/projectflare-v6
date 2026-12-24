import {
  Avatar,
  Breadcrumbs,
  Button,
  DocumentLayout,
  DocumentOutline,
  DocumentPanel,
  DocumentSkeleton,
  EmptyState,
  IconButton,
  type MarkdownHeading,
  MarkdownView,
  Section,
  Text,
  type TreeDropTarget,
  TreeNav,
  type TreeNavItem,
} from "@projectflare/ui";
import { History, Link2, Plus } from "lucide-react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { AttachmentGrid, attachmentNs, useAttachments } from "@/entities/attachment";
import { usePermissions } from "@/entities/project";
import {
  pageAncestors,
  pageAndDescendants,
  pageTree,
  stripLeadingTitle,
  useMoveWikiPage,
  useWikiPages,
  useWikiRevisions,
  wikiNs,
} from "@/entities/wiki-page";
import { WikiPageForm } from "@/features/edit-wiki-page";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { formatDate, notify } from "@/shared/lib";
import { RevisionHistoryDialog } from "./revision-history-dialog";

const modes = ["view", "edit", "new"] as const;

/**
 * The project's wiki: the pages as a tree, the open page (?wiki=) to read with its outline, and the editor
 * (?mode=edit|new) in place of the page.
 */
export function WikiPage({ projectId }: { projectId: string | null }) {
  const { t, locale } = useAppTranslation(wikiNs);
  const { t: attachmentT } = useAppTranslation(attachmentNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const { pages, isPending } = useWikiPages(projectId);
  const [selectedId, setSelectedId] = useQueryState("wiki");
  // Reading is the default; editing and creating are modes in the URL so they survive a reload.
  const [mode, setMode] = useQueryState("mode", parseAsStringLiteral(modes).withDefault("view"));
  // A new page's place: the page whose "+" was pressed.
  const [newParent, setNewParent] = useQueryState("parent", parseAsString);
  const movePage = useMoveWikiPage(projectId);
  const { canEdit } = usePermissions(projectId);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  // The open page's headings, reported by the rendered Markdown, for the outline.
  const [outline, setOutline] = useState<{ pageId: string; headings: MarkdownHeading[] } | null>(null);
  const page = pages.find((item) => item.id === selectedId) ?? pages[0] ?? null;
  const revisions = useWikiRevisions(page?.id ?? null);
  const attachments = useAttachments({ kind: "wiki", id: page?.id ?? null });
  // Until the pages load, nothing is known about them: no form for a first page, no "no pages yet".
  const showForm = canEdit && (mode === "new" || (mode === "edit" && page) || (!isPending && !pages.length));
  const editingId = showForm && mode !== "new" ? page?.id : null;
  const latest = [...revisions].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? null;
  // The title is shown once, as the page's heading; a body that opens with the same H1 does not repeat it.
  const body = page ? stripLeadingTitle(page.body_markdown ?? "", page.title) : "";

  const open = (id: string) => {
    void setSelectedId(id);
    void setMode(null);
    void setNewParent(null);
  };
  // A drop on a page: under it (at the end), or beside it, before it or before the page after it.
  const placeFor = (target: TreeDropTarget | null): { parentPageId: string | null; beforePageId: string | null } => {
    if (!target) return { parentPageId: null, beforePageId: null };
    if (target.place === "inside") return { parentPageId: target.id, beforePageId: null };
    const page = pages.find((item) => item.id === target.id);
    const parentPageId = page?.parent_page_id ?? null;
    if (target.place === "before") return { parentPageId, beforePageId: target.id };
    const siblings = pages.filter((item) => (item.parent_page_id ?? null) === parentPageId);
    const next = siblings[siblings.findIndex((item) => item.id === target.id) + 1];
    return { parentPageId, beforePageId: next?.id ?? null };
  };
  const expand = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });

  const needle = query.trim().toLowerCase();
  const items: TreeNavItem[] = needle
    ? pages
        .filter((item) => item.title.toLowerCase().includes(needle))
        .map((item) => ({ id: item.id, title: item.title, depth: 0, active: mode !== "new" && item.id === page?.id }))
    : pageTree(pages, collapsed).map((row) => ({
        id: row.page.id,
        title: row.page.title,
        depth: row.depth,
        active: mode !== "new" && row.page.id === page?.id,
        expanded: row.hasChildren ? !collapsed.has(row.page.id) : undefined,
        note: row.page.id === editingId ? t("editing") : undefined,
      }));

  const nav = (
    <TreeNav
      label={t("pages")}
      items={items}
      onSelect={open}
      onToggle={(id) =>
        setCollapsed((current) => {
          const next = new Set(current);
          if (!next.delete(id)) next.add(id);
          return next;
        })
      }
      toggleLabel={(title) => t("pagesUnder", { title })}
      action={
        canEdit && (
          <IconButton
            variant="ghost"
            size="sm"
            label={t("newPage")}
            icon={<Plus />}
            onClick={() => {
              void setNewParent(null);
              void setMode("new");
            }}
          />
        )
      }
      search={pages.length > 0 ? { label: t("filterPages"), value: query, onChange: setQuery } : undefined}
      empty={needle ? t("noMatches") : undefined}
      // Editors arrange the tree (not a filtered list): drag a page onto another to put it under it.
      move={
        canEdit && !needle
          ? {
              onMove: (id, target) => {
                const place = placeFor(target);
                movePage.mutate({ pageId: id, ...place });
                if (place.parentPageId) expand(place.parentPageId);
              },
              canMove: (id, target) => {
                if (target.id === id) return false;
                const { parentPageId } = placeFor(target);
                return !parentPageId || !pageAndDescendants(pages, id).has(parentPageId);
              },
              topLabel: t("moveToTop"),
            }
          : undefined
      }
      addChild={
        canEdit && !needle
          ? {
              label: (title) => t("addPageUnder", { title }),
              onAdd: (id) => {
                void setNewParent(id);
                void setMode("new");
                expand(id);
              },
            }
          : undefined
      }
    />
  );

  // Phones and tablets: the page list opens from a bar that shows where the open page is.
  const trail =
    mode === "new" || !page
      ? t("newPage")
      : [...pageAncestors(pages, page), page].map((item) => item.title).join(" / ");
  const small = {
    navLabel: t("pages"),
    trail: pages.length ? trail : undefined,
    asideLabel: t("onThisPage"),
    closeLabel: commonT("dismiss"),
    navKey: `${page?.id ?? ""}:${mode}`,
  };

  if (isPending && mode !== "new") {
    return (
      <DocumentLayout nav={nav} {...small} trail={undefined}>
        <DocumentSkeleton label={commonT("loadingContent")} />
      </DocumentLayout>
    );
  }

  if (showForm) {
    return (
      <DocumentLayout nav={nav} {...small}>
        <WikiPageForm
          key={mode === "new" ? `new:${newParent ?? ""}` : page?.id}
          projectId={projectId}
          page={mode === "new" ? null : page}
          attachTo={page}
          parentOptions={(() => {
            // A page being edited cannot go under itself, nor under a page below it.
            const excluded = mode === "new" || !page ? new Set<string>() : pageAndDescendants(pages, page.id);
            return pageTree(pages)
              .filter((row) => !excluded.has(row.page.id))
              .map((row) => ({ id: row.page.id, title: row.page.title, depth: row.depth }));
          })()}
          initialParentId={mode === "new" ? newParent : null}
          onSaved={(saved) => open(saved.id)}
          onCancel={
            pages.length > 0
              ? () => {
                  void setMode(null);
                  void setNewParent(null);
                }
              : undefined
          }
        />
      </DocumentLayout>
    );
  }

  if (!page) {
    return (
      <DocumentLayout nav={nav} padded={true} {...small}>
        <EmptyState mascot={true} title={t("noPagesTitle")}>
          {t("noPages")}
        </EmptyState>
      </DocumentLayout>
    );
  }

  const author = latest?.author_name || commonT("unknown");
  const headings = outline?.pageId === page.id && body.trim() ? outline.headings : [];

  return (
    <DocumentLayout
      nav={nav}
      {...small}
      aside={headings.length > 0 ? <DocumentOutline label={t("onThisPage")} items={headings} /> : undefined}
    >
      <DocumentPanel
        title={page.title}
        breadcrumb={
          // Only for pages under another: a lone crumb would repeat the title.
          page.parent_page_id &&
          pageAncestors(pages, page).length > 0 && (
            <Breadcrumbs
              label={t("breadcrumb")}
              items={[...pageAncestors(pages, page), page].map((item) => ({
                id: item.id,
                label: item.title,
                onSelect: () => open(item.id),
              }))}
            />
          )
        }
        meta={
          latest && (
            <>
              <Avatar name={author} size="sm" />
              <Text size="xs" tone="subtle" truncate={true}>
                {t("lastEdited", { author, date: formatDate(latest.created_at, locale) })}
              </Text>
            </>
          )
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<Link2 />}
              compactLabel={true}
              onClick={() => {
                const url = new URL(window.location.href);
                url.searchParams.set("wiki", page.id);
                url.searchParams.delete("mode");
                url.hash = "";
                void navigator.clipboard
                  ?.writeText(url.toString())
                  .then(() => notify.success(t("linkCopied")), notify.error);
              }}
            >
              {t("copyLink")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={<History />}
              compactLabel={true}
              onClick={() => setHistoryOpen(true)}
            >
              {`${t("history")} ${revisions.length}`}
            </Button>
            {canEdit && (
              <Button variant="secondary" size="sm" onClick={() => void setMode("edit")}>
                {commonT("edit")}
              </Button>
            )}
          </>
        }
      >
        {body.trim() ? (
          <MarkdownView
            key={page.id}
            markdown={body}
            size="md"
            onHeadings={(found) => setOutline({ pageId: page.id, headings: found })}
          />
        ) : (
          <EmptyState>{t("emptyPage")}</EmptyState>
        )}
        {attachments.length > 0 && (
          <Section title={attachmentT("title")} meta={String(attachments.length)}>
            <AttachmentGrid attachments={attachments} copyable={true} />
          </Section>
        )}
      </DocumentPanel>
      <RevisionHistoryDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        page={page}
        projectId={projectId}
        canRestore={canEdit}
        revisions={revisions}
      />
    </DocumentLayout>
  );
}
