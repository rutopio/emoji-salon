// Self-host the emoji names and search tags shown by the picker (Frimousse).
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

// Also update PICKER_DATA_URL in src/lib/constants.ts, then remove the
// previous version's folder one release later: open tabs may still use it.
const VERSION = "18.0.0";
const LOCALES = ["en", "zh-hant", "ja"];
const SOURCE = `https://cdn.jsdelivr.net/npm/emojibase-data@${VERSION}`;
const OUT_DIR = resolve(import.meta.dirname, `../public/emojibase/${VERSION}`);

async function download(path) {
  const response = await fetch(`${SOURCE}/${path}`);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response;
}

/** Frimousse reads these fields only; the rest would be dead weight. */
function pickFields({ emoji, label, tags, group, subgroup, version, skins }) {
  return {
    emoji,
    label,
    tags,
    group,
    subgroup,
    version,
    skins: skins?.map(({ emoji, tone }) => ({ emoji, tone })),
  };
}

for (const locale of LOCALES) {
  const [emojis, messages] = await Promise.all(
    ["data", "messages"].map(async (name) =>
      (await download(`${locale}/${name}.json`)).json()
    )
  );
  const dir = join(OUT_DIR, locale);
  mkdirSync(dir, { recursive: true });
  // Ungrouped entries (regional indicators) never appear in the picker.
  const used = emojis.filter((emoji) => "group" in emoji).map(pickFields);
  writeFileSync(join(dir, "data.json"), JSON.stringify(used));
  writeFileSync(join(dir, "messages.json"), JSON.stringify(messages));
  console.log(`${locale}: ${used.length} emoji`);
}
writeFileSync(
  join(OUT_DIR, "LICENSE"),
  await (await download("LICENSE")).text()
);
