import { createFileRoute } from "@tanstack/react-router";
import { EmojiSalonPage } from "@/components/pages/create-page";
import { pageHead } from "@/lib/page-meta";
import { prepareEmojiRoute } from "@/lib/prepare-emoji-route";

interface EmojiSearchParams {
  emoji?: string;
  palette?: string;
}

export const Route = createFileRoute("/(index)/")({
  component: EmojiSalonPage,
  beforeLoad: prepareEmojiRoute,
  validateSearch: (search: Record<string, unknown>): EmojiSearchParams => {
    return {
      emoji: typeof search.emoji === "string" ? search.emoji : undefined,
      palette: typeof search.palette === "string" ? search.palette : undefined,
    };
  },
  head: () => pageHead("en", "create"),
});
