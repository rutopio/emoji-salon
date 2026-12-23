import { readFileSync } from "node:fs";
import type { Plugin } from "vite";

const ID = "virtual:showcase-emoji";
const read = (path: string) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

/** Bundle the showcase's emoji with its page instead of one request each. */
export function showcaseEmojiPlugin(): Plugin {
  return {
    name: "showcase-emoji",
    resolveId(id) {
      if (id === ID) return `\0${ID}`;
    },
    load(id) {
      if (id !== `\0${ID}`) return;
      const { sections } = read("src/data/showcase/showcase-data.json") as {
        sections: { emoji: string }[];
      };
      const data = Object.fromEntries(
        sections.map(({ emoji }) => [
          emoji,
          read(`public/data/emoji/${emoji}.json`),
        ])
      );
      // JSON.parse is faster than a large object literal.
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(data))});`;
    },
  };
}
