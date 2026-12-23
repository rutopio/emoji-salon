import { createFileRoute } from "@tanstack/react-router";
import { EmojiSalonPage } from "@/components/pages/create-page";
import { pageHead } from "@/lib/page-meta";
import { prepareEmojiRoute } from "@/lib/prepare-emoji-route";

export const Route = createFileRoute("/ja/")({
  component: EmojiSalonPage,
  beforeLoad: prepareEmojiRoute,
  head: () => pageHead("ja", "create"),
  validateSearch: (search: Record<string, unknown>) => ({
    emoji: typeof search.emoji === "string" ? search.emoji : undefined,
    palette: typeof search.palette === "string" ? search.palette : undefined,
  }),
});
