// Build-time entry: `vite build --ssr`, run by scripts/prerender.mjs.
import { createMemoryHistory } from "@tanstack/react-router";
import { prerender } from "react-dom/static.edge";
import { App } from "./app";
import type { EmojiPathData } from "./lib/emoji-path-data";
import { emojiQueryOptions } from "./lib/emoji-query";
import { emojiToUnicode } from "./lib/emoji-utils";
import { locales } from "./lib/locale";
import { type Page, pagePath } from "./lib/page-meta";
import { translate } from "./lib/translations";
import { getRouter } from "./router";

/** Stands in on the home page until src/early-page.ts draws the visitor's. */
export const PLACEHOLDER_EMOJI = "😀";
export const placeholderId = emojiToUnicode(PLACEHOLDER_EMOJI);

const PAGES: Page[] = ["create", "showcase", "about"];

export const routes = locales.flatMap(({ code, htmlLang }) =>
  PAGES.map((page) => ({
    page,
    path: pagePath(code, page),
    htmlLang,
    failure: translate(code, "Could not load this page."),
    retry: translate(code, "Try again"),
  }))
);

export async function renderRoute(
  { page, path }: (typeof routes)[number],
  placeholder: EmojiPathData
) {
  const search = page === "create" ? `?emoji=${placeholderId}` : "";
  const router = getRouter(
    createMemoryHistory({ initialEntries: [`${path}${search}`] })
  );
  router.options.context.queryClient.setQueryData(
    emojiQueryOptions(PLACEHOLDER_EMOJI).queryKey,
    placeholder
  );
  await router.load();
  const { prelude } = await prerender(<App router={router} />, {
    // Never move large sections behind a script.
    progressiveChunkSize: Number.POSITIVE_INFINITY,
    onError(error) {
      throw error;
    },
  });
  return new Response(prelude).text();
}
