import { getRandomEmoji, unicodeToEmoji } from "./emoji-utils";

export interface EmojiSearchParams {
  emoji?: string;
  palette?: string;
}

/** The URL wins, then the last visit, then a random emoji. */
export function selectInitialEmoji(search: EmojiSearchParams): {
  emoji: string;
  palette?: string;
} {
  const fromURL = search.emoji && unicodeToEmoji(search.emoji);
  if (fromURL) return { emoji: fromURL, palette: search.palette };
  try {
    const stored = localStorage.getItem("emojisalon:emoji");
    const emoji = stored && unicodeToEmoji(stored);
    if (emoji)
      return {
        emoji,
        palette: localStorage.getItem("emojisalon:palette") || undefined,
      };
  } catch {
    // A random selection also works when storage is unavailable.
  }
  return { emoji: getRandomEmoji() };
}
