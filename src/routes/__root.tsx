/// <reference types="vite/client" />

import { BreakpointIndicator } from "@rutopio/ui/breakpoint-indicator";
import { PageTransition } from "@rutopio/ui/page-transition";
import { Toaster } from "@rutopio/ui/sonner";
import type { QueryClient } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  useLocation,
} from "@tanstack/react-router";
import { lazy, type ReactNode, Suspense, useState } from "react";
import { NotFound } from "@/components/layout/not-found";
import { ThemeProvider } from "@/providers/theme-provider";

const TanStackDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-devtools").then((m) => ({
        default: m.TanStackDevtools,
      }))
    )
  : () => null;

const ReactQueryDevtoolsPanel = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((m) => ({
        default: m.ReactQueryDevtoolsPanel,
      }))
    )
  : () => null;

const TanStackRouterDevtoolsPanel = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-router-devtools").then((m) => ({
        default: m.TanStackRouterDevtoolsPanel,
      }))
    )
  : () => null;

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  component: RootComponent,
  notFoundComponent: NotFound,
});

function RootComponent() {
  return (
    <>
      <HeadContent />
      <ThemeProvider>
        <AnimatedOutlet />
        <Toaster position="top-center" />
        {import.meta.env.DEV && <BreakpointIndicator />}
        <Suspense>
          <TanStackDevtools
            plugins={[
              {
                name: "TanStack Query",
                render: <ReactQueryDevtoolsPanel />,
              },
              {
                name: "TanStack Router",
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        </Suspense>
      </ThemeProvider>
    </>
  );
}

// The first page replaces identical prerendered markup, so it must not fade in.
// Classes match PageTransition.
function StaticPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full w-full min-w-0 flex-auto flex-col">
      {children}
    </div>
  );
}

function AnimatedOutlet() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const [entryPath, setEntryPath] = useState<string | null>(pathname);
  if (entryPath !== null && entryPath !== pathname) setEntryPath(null);
  const Page = entryPath === pathname ? StaticPage : PageTransition;
  return (
    <Page key={pathname}>
      <Outlet />
    </Page>
  );
}
