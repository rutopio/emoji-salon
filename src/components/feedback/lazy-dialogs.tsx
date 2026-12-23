import { useMountEffect } from "@rutopio/ui/use-mount-effect";
import {
  type ComponentProps,
  lazy,
  type ReactNode,
  Suspense,
  useState,
} from "react";

const DownloadContent = lazy(() => import("./download-dialog"));
const ShareContent = lazy(() => import("./share-dialog"));

interface FirstOpeningProps {
  open: boolean;
  children: (open: boolean) => ReactNode;
}

/** Mounts a dialog closed, then opens it, so its first opening animates too. */
function FirstOpening({ open, children }: FirstOpeningProps) {
  const [mounted, setMounted] = useState(false);
  useMountEffect(() => setMounted(true));
  return children(open && mounted);
}

/** Nothing downloads or mounts until the dialog is first opened. */
function OnFirstOpen({ open, children }: FirstOpeningProps) {
  const [requested, setRequested] = useState(open);
  if (open && !requested) setRequested(true);
  if (!requested) return null;
  return (
    <Suspense>
      <FirstOpening open={open}>{children}</FirstOpening>
    </Suspense>
  );
}

export function DownloadDialog(props: ComponentProps<typeof DownloadContent>) {
  return (
    <OnFirstOpen open={props.open}>
      {(open) => <DownloadContent {...props} open={open} />}
    </OnFirstOpen>
  );
}

export function ShareDialog(props: ComponentProps<typeof ShareContent>) {
  return (
    <OnFirstOpen open={props.open}>
      {(open) => <ShareContent {...props} open={open} />}
    </OnFirstOpen>
  );
}
