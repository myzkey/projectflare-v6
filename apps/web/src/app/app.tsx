import { QueryClientProvider } from "@tanstack/react-query";
import { enableHistorySync, NuqsAdapter } from "nuqs/adapters/react";
import { useState } from "react";
import { I18nextProvider } from "react-i18next";
import { createQueryClient } from "@/shared/api";
import { createI18n, registeredNamespaces } from "@/shared/i18n";
import { AppRouter } from "./router";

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
          <AppRouter />
        </NuqsAdapter>
      </I18nextProvider>
    </QueryClientProvider>
  );
}
