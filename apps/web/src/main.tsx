import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/app";
import { registerProjectFlareServiceWorker } from "@/shared/lib/pwa";
import "@projectflare/ui/styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("ProjectFlare root element is missing");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerProjectFlareServiceWorker();
