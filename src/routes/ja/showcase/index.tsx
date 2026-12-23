import { createFileRoute } from "@tanstack/react-router";
import { ShowcasePage } from "@/components/pages/showcase-page";
import { pageHead } from "@/lib/page-meta";

export const Route = createFileRoute("/ja/showcase/")({
  component: ShowcasePage,
  head: () => pageHead("ja", "showcase"),
});
