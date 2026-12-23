import { createFileRoute } from "@tanstack/react-router";
import { ShowcasePage } from "@/components/pages/showcase-page";
import { pageHead } from "@/lib/page-meta";

export const Route = createFileRoute("/zh_tw/showcase/")({
  component: ShowcasePage,
  head: () => pageHead("zh-TW", "showcase"),
});
