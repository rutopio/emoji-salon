import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/pages/about-page";
import { pageHead } from "@/lib/page-meta";

export const Route = createFileRoute("/ja/about/")({
  component: AboutPage,
  head: () => pageHead("ja", "about"),
});
