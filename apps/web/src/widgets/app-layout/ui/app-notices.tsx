import { Toast, ToastRegion } from "@projectflare/ui";
import { useEffect, useState } from "react";
import { commonNs, useAppTranslation } from "@/shared/i18n";
import { notify, useNotice } from "@/shared/lib";
import { applyServiceWorkerUpdate, type ServiceWorkerUpdateEvent } from "@/shared/lib/pwa";
import { layoutNs } from "../i18n";

/** Whether the browser is offline, and a waiting update of the app (from the service worker). */
function useConnectivity() {
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  const [update, setUpdate] = useState<ServiceWorkerRegistration | null>(null);
  useEffect(() => {
    const online = () => setOffline(false);
    const offlineHandler = () => setOffline(true);
    const updateHandler = (event: ServiceWorkerUpdateEvent) => setUpdate(event.detail);
    window.addEventListener("online", online);
    window.addEventListener("offline", offlineHandler);
    window.addEventListener("projectflare:sw-update", updateHandler);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offlineHandler);
      window.removeEventListener("projectflare:sw-update", updateHandler);
    };
  }, []);
  return { offline, update };
}

/** Messages about the whole app (offline, an update, the last notice), floating at the bottom over the page. */
export function AppNotices() {
  const { t } = useAppTranslation(layoutNs);
  const { t: commonT } = useAppTranslation(commonNs);
  const notice = useNotice();
  const { offline, update } = useConnectivity();
  return (
    <ToastRegion>
      {offline && (
        <Toast tone="warning" live={true} floating={true}>
          {t("pwa.offline")}
        </Toast>
      )}
      {update && (
        <Toast
          live={true}
          floating={true}
          action={{ label: t("pwa.updateNow"), onClick: () => applyServiceWorkerUpdate(update) }}
        >
          {t("pwa.updateAvailable")}
        </Toast>
      )}
      {notice && (
        <Toast
          key={notice.id}
          tone={notice.tone}
          live={true}
          floating={true}
          action={{ label: commonT("dismiss"), onClick: () => notify.clear() }}
        >
          {notice.text || commonT("unknown")}
        </Toast>
      )}
    </ToastRegion>
  );
}
