import { Button, Dialog, DiffView, EmptyState, Feed, FeedGroup, FeedItem, Inline } from "@projectflare/ui";
import { PencilLine } from "lucide-react";
import { useState } from "react";
import { useRestoreWikiRevision, wikiNs } from "@/entities/wiki-page";
import type { WikiPage, WikiRevision } from "@/shared/api";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { diffLines, formatTime, groupByDay, notify } from "@/shared/lib";

/** The page's versions, newest first: what each changed, and putting an earlier one back (as a new version). */
export function RevisionHistoryDialog(props: {
  open: boolean;
  onClose(): void;
  page: WikiPage;
  projectId: string | null;
  /** Editors may put an earlier version back. */
  canRestore: boolean;
  revisions: WikiRevision[];
}) {
  const { t, locale } = useAppTranslation(wikiNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const restore = useRestoreWikiRevision(props.projectId);
  const [comparing, setComparing] = useState<string | null>(null);
  const previousOf = (index: number) => props.revisions[index + 1];

  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={`${t("revisions")} · ${props.page.title}`}
      closeLabel={commonT("dismiss")}
      size="lg"
    >
      {props.revisions.length ? (
        <Feed label={t("revisions")}>
          {groupByDay(props.revisions, { today: commonT("today"), yesterday: commonT("yesterday") }, locale).map(
            (group) => (
              <FeedGroup key={group.key} label={group.label}>
                {group.items.map((revision) => {
                  const index = props.revisions.indexOf(revision);
                  const latest = index === 0;
                  return (
                    <FeedItem
                      key={revision.id}
                      icon={<PencilLine />}
                      title={`${revision.revision_number ? `${t("revisionNumber", { number: revision.revision_number })} · ` : ""}${revision.author_name || commonT("unknown")}`}
                      meta={formatTime(revision.created_at, locale)}
                    >
                      <Inline gap="sm">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setComparing(comparing === revision.id ? null : revision.id)}
                        >
                          {t("compare")}
                        </Button>
                        {!latest && props.canRestore && props.page.revision !== undefined && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={restore.isPending}
                            onClick={() => {
                              if (!window.confirm(t("restoreConfirm"))) return;
                              restore.mutate(
                                {
                                  pageId: props.page.id,
                                  revisionId: revision.id,
                                  expectedRevision: props.page.revision ?? 1,
                                },
                                {
                                  onSuccess: () => notify.success(t("restored")),
                                  onError: (error) => notify.error(error),
                                },
                              );
                            }}
                          >
                            {t("restoreRevision")}
                          </Button>
                        )}
                      </Inline>
                      {comparing === revision.id && (
                        <DiffView
                          label={t("diffWithPrevious")}
                          lines={diffLines(previousOf(index)?.body_markdown ?? "", revision.body_markdown ?? "")}
                        />
                      )}
                    </FeedItem>
                  );
                })}
              </FeedGroup>
            ),
          )}
        </Feed>
      ) : (
        <EmptyState>{t("noRevisions")}</EmptyState>
      )}
    </Dialog>
  );
}
