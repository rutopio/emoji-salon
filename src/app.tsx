import { useMountEffect } from "@rutopio/ui/use-mount-effect";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import type { getRouter } from "./router";

type AppRouter = ReturnType<typeof getRouter>;

declare module "@tanstack/react-router" {
  interface Register {
    router: AppRouter;
  }
}

function Ready({ onReady }: { onReady: () => Promise<void> }) {
  useMountEffect(() => {
    void onReady();
  });
  return null;
}

interface AppProps {
  router: AppRouter;
  onReady?: () => Promise<void>;
}

/** Shared by the browser entry and the build-time prerender. */
export function App({ router, onReady }: AppProps) {
  return (
    <StrictMode>
      <QueryClientProvider client={router.options.context.queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
      {onReady && <Ready onReady={onReady} />}
    </StrictMode>
  );
}
