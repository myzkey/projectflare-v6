import { Button, CheckboxField, Inline, Panel, Stack, Text } from "@projectflare/ui";
import { Download } from "lucide-react";
import { useState } from "react";
import { useAppTranslation } from "@/shared/i18n";
import { notify } from "@/shared/lib";
import { exportProjectNs } from "../i18n";
import { buildProjectExport, type ExportProgress } from "../model/build-project-export";

/** Downloads the project as a ZIP, made in the browser from the API a page at a time (project admins). */
export function ExportProjectPanel({ projectId }: { projectId: string }) {
  const { t } = useAppTranslation(exportProjectNs);
  const [withFiles, setWithFiles] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [working, setWorking] = useState(false);

  const run = async () => {
    setWorking(true);
    try {
      const { blob, fileName } = await buildProjectExport({ projectId, withFiles, onProgress: setProgress });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      notify.success(t("done", { name: fileName }));
    } catch {
      notify.error(t("failed"));
    } finally {
      setWorking(false);
      setProgress(null);
    }
  };

  return (
    <Panel icon={<Download />} title={t("title")}>
      <Stack gap="sm">
        <Text size="sm" tone="muted">
          {t("description")}
        </Text>
        <CheckboxField
          label={t("withFiles")}
          checked={withFiles}
          disabled={working}
          onChange={(event) => setWithFiles(event.currentTarget.checked)}
        />
        <Inline>
          <Button icon={<Download />} variant="secondary" disabled={working} onClick={() => void run()}>
            {working ? t("working") : t("download")}
          </Button>
        </Inline>
        {progress && (
          <Text size="sm" tone="muted" aria-live="polite">
            {t("progress", progress)}
          </Text>
        )}
      </Stack>
    </Panel>
  );
}
