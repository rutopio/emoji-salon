declare module "virtual:showcase-emoji" {
  /** Path data for every showcase emoji, keyed by asset ID. */
  const data: Record<string, import("@/lib/emoji-path-data").EmojiPathData>;
  export default data;
}
