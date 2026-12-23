import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { loadSource } from "./helpers/load-source.mjs";

test("the hosted picker data exists for every site language", async () => {
  const { PICKER_DATA_URL } = await loadSource(
    new URL("../src/lib/constants.ts", import.meta.url)
  );
  for (const locale of ["en", "zh-hant", "ja"]) {
    const read = async (name) =>
      JSON.parse(
        await readFile(
          new URL(
            `../public${PICKER_DATA_URL}/${locale}/${name}.json`,
            import.meta.url
          ),
          "utf8"
        )
      );
    const [emojis, messages] = await Promise.all([
      read("data"),
      read("messages"),
    ]);
    const groups = new Set(messages.groups.map(({ order }) => order));
    assert.ok(emojis.length > 1900);
    assert.ok(
      emojis.every(
        ({ emoji, label, group }) => emoji && label && groups.has(group)
      )
    );
  }
});
