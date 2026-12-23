import assert from "node:assert/strict";
import { test } from "node:test";
import { deferred, loadSource } from "./helpers/load-source.mjs";

test("OG requests share initialization, retry rejection, and reuse success", async () => {
  const pending = deferred();
  let calls = 0;
  const { onRequestGet } = await loadSource(
    new URL("../functions/og.ts", import.meta.url),
    {
      globals: {
        caches: {
          open: async () => ({
            match: async () => undefined,
            put: async () => {},
          }),
        },
      },
      imports: {
        "@resvg/resvg-wasm": {
          initWasm: () => (++calls === 1 ? pending.promise : Promise.resolve()),
          Resvg: class {
            render() {
              return { asPng: () => new Uint8Array([1]), free() {} };
            }
            free() {}
          },
        },
        "@resvg/resvg-wasm/index_bg.wasm": { default: {} },
        "../src/lib/render-emoji-svg": { normalizeOverride: () => "" },
        "../src/lib/render-og-image": {
          OG_WIDTH: 1200,
          renderOgSvg: () => "<svg/>",
        },
      },
    }
  );
  const run = () =>
    onRequestGet({
      request: new Request("https://example.com/og?emoji=u1f600"),
      env: {
        ASSETS: { fetch: async () => Response.json({ d: [], f: [], c: [] }) },
      },
      waitUntil() {},
    });
  const results = Promise.allSettled([run(), run()]);
  await new Promise(setImmediate);
  assert.equal(calls, 1);
  pending.reject(new Error("WASM failed"));
  assert.ok((await results).every((result) => result.status === "rejected"));
  assert.equal((await run()).status, 200);
  assert.equal((await run()).status, 200);
  assert.equal(calls, 2);
});
