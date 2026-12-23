import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { showcaseEmojiPlugin } from "./scripts/showcase-emoji-plugin.ts";
import type { EmojiPathData } from "./src/lib/emoji-path-data";
import { renderOgSvg } from "./src/lib/render-og-image.ts";

const EMOJI_ID_RE = /^u[0-9a-f_]+$/;

// Vite does not run Pages Functions; preview the shared OG renderer as SVG here.
function ogImagePlugin(): Plugin {
  const emojiDir = path.resolve(import.meta.dirname, "public/data/emoji");
  return {
    name: "og-image-dev",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? "", "http://localhost");
        if (url.pathname !== "/og") return next();

        const emoji = url.searchParams.get("emoji");
        const override = url.searchParams.get("palette") ?? undefined;
        const file = emoji ? path.join(emojiDir, `${emoji}.json`) : "";
        if (!emoji || !EMOJI_ID_RE.test(emoji) || !existsSync(file)) {
          res.statusCode = 400;
          res.end("Unknown emoji");
          return;
        }
        const data = JSON.parse(readFileSync(file, "utf8")) as EmojiPathData;
        res.setHeader("content-type", "image/svg+xml;charset=utf-8");
        res.end(renderOgSvg({ data, override }));
      });
    },
  };
}

const PUBLIC_PRELOAD_FONTS = [
  "/fonts/inter-normal-core.woff2",
  "/fonts/PaperMono%5Bwght%5D.woff2?v=fb6978c5",
];

function fontPreloadPlugin(): Plugin {
  return {
    name: "font-preload",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const tags = PUBLIC_PRELOAD_FONTS.map(
          (href) =>
            `    <link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`
        ).join("\n");
        return html.replace("</head>", `${tags}\n  </head>`);
      },
    },
  };
}

const FONT_FACE_RE = /@font-face\s*\{[^}]*\}/g;

// CJK packages declare hundreds of unicode-range faces that would block the
// first paint. Serve them as a separate stylesheet that loads after the app.
// It precedes the main one so the site's own subsets keep taking priority.
function cjkFontFacesPlugin(): Plugin {
  return {
    name: "cjk-font-faces",
    enforce: "post",
    generateBundle(_options, bundle) {
      const html = bundle["index.html"];
      const css = Object.values(bundle).find(
        (file) => file.type === "asset" && file.fileName.endsWith(".css")
      );
      if (html?.type !== "asset" || css?.type !== "asset") return;
      const moved: string[] = [];
      css.source = css.source.toString().replace(FONT_FACE_RE, (face) => {
        // Only package fonts are bundled; the site's own are under /fonts/.
        if (!face.includes("/assets/")) return face;
        moved.push(face);
        return "";
      });
      const id = this.emitFile({
        type: "asset",
        name: "cjk.css",
        source: moved.join(""),
      });
      const href = `/${this.getFileName(id)}`;
      html.source = html.source
        .toString()
        .replace(
          '<link rel="stylesheet"',
          `<link rel="stylesheet" data-href="${href}"><script>addEventListener("load",()=>{const l=document.querySelector("link[data-href]");l.href=l.dataset.href})</script><noscript><link rel="stylesheet" href="${href}"></noscript>$&`
        );
    },
  };
}

export default defineConfig({
  // scripts/prerender.mjs reads the manifest, then deletes it.
  build: { manifest: true },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  plugins: [
    ogImagePlugin(),
    fontPreloadPlugin(),
    showcaseEmojiPlugin(),
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    cjkFontFacesPlugin(),
  ],
});
