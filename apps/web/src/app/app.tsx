import { QueryClientProvider } from "@tanstack/react-query";
import { enableHistorySync, NuqsAdapter } from "nuqs/adapters/react";
import { type ReactNode, useState } from "react";
import { I18nextProvider } from "react-i18next";
import { createQueryClient } from "@/shared/api";
import { notify } from "@/shared/lib";
import { commonNs, createI18n, registeredNamespaces, useAppTranslation } from "@/shared/i18n";
import { AppRouter } from "./router";
import { ImageViewerLabels } from "@projectflare/ui";

// Lets nuqs notice the path changes made by navigate().
enableHistorySync();

/**
 * Server state is in TanStack Query, translations in i18next (one namespace per slice),
 * and screen state (page, project, task, filters) in the URL so it survives reloads and can be shared.
 */
export function App() {
  const [queryClient] = useState(createQueryClient);
  // Every slice has declared its namespace by now: the router imports them all.
  const [i18n] = useState(() => createI18n(registeredNamespaces()));
  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <NuqsAdapter>
          <ImageViewer>
            <AppRouter />
          </ImageViewer>
        </NuqsAdapter>
      </I18nextProvider>
    </QueryClientProvider>
  );
}

/** The image viewer's words (images in comments, descriptions, wiki pages and attachments open larger). */
function ImageViewer({ children }: { children: ReactNode }) {
  const { t } = useAppTranslation(commonNs);
  return (
    <ImageViewerLabels
      enlarge={t("enlargeImage")}
      close={t("dismiss")}
      openOriginal={t("openOriginal")}
      download={t("downloadImage")}
      copy={t("copyImage")}
      onCopied={(copied) => (copied ? notify.success(t("imageCopied")) : notify.error(t("imageCopyFailed")))}
    >
      {children}
    </ImageViewerLabels>
  );
}
