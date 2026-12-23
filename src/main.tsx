import "@/styles/globals.css";
import { createRoot } from "react-dom/client";
import { loadEmojiPicker } from "@/components/create/lazy-emoji-picker";
import { isDesktop } from "@/hooks/use-is-desktop";
import { replayEarlyInput, whenInputSettles } from "@/lib/early-input";
import { localeForPath, locales, stripLocale } from "@/lib/locale";
import { App } from "./app";
import { getRouter } from "./router";

const router = getRouter();

// Track the initial load and SPA navigations; gtag config disables automatic page views.
function syncDocumentLanguage(pathname: string) {
  const code = localeForPath(pathname);
  document.documentElement.lang =
    locales.find((locale) => locale.code === code)?.htmlLang ?? "en";
}
syncDocumentLanguage(window.location.pathname);
router.subscribe("onResolved", ({ fromLocation, toLocation }) => {
  syncDocumentLanguage(toLocation.pathname);
  window.gtag?.("event", "page_view", {
    page_path: toLocation.pathname,
    page_location: window.location.href,
    page_referrer: fromLocation
      ? new URL(fromLocation.href, window.location.origin).href
      : document.referrer,
  });
});

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element #root not found");

// The prerendered page stays visible until React can draw all of it at once.
const loading: Promise<unknown>[] = [router.load()];
if (isDesktop() && stripLocale(window.location.pathname) === "/")
  loading.push(loadEmojiPicker());
try {
  await Promise.all(loading);
} catch (error) {
  window.__earlyInput?.showError();
  throw error;
}
await whenInputSettles();

// The server keeps these tags for crawlers. TanStack Router owns their client
// versions, so remove the static copies before HeadContent mounts.
for (const node of document.querySelectorAll("[data-static-meta]")) {
  node.remove();
}
createRoot(rootElement).render(
  <App router={router} onReady={replayEarlyInput} />
);
