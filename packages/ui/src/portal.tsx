import { syncThemeScope } from "@acme/ui-core";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useOverlayContainer } from "./OverlayContainer.tsx";

// Nothing changes once the page is in the browser, so there is nothing to subscribe to.
const subscribe = () => () => {};
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Renders `children` at the end of the body, where an overlay is above the page, or of the
 * closest OverlayContainer's element, while mirroring
 * any subtree `[data-theme]` and `[data-acme-theme]` attributes from where the portal sits so
 * scoped themes reach portaled overlays. A page rendered by a server has no body to render into,
 * and the render that hydrates it must match the server's, so there the overlay comes in the
 * render after.
 */
export function Portal({ children }: { children: ReactNode }) {
  const anchorRef = useRef<HTMLSpanElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const container = useOverlayContainer();
  const client = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  useIsomorphicLayoutEffect(() => {
    if (!client) return;
    return syncThemeScope(anchorRef.current, hostRef.current);
  }, [client]);
  return (
    <>
      <span ref={anchorRef} hidden style={{ display: "none" }} />
      {client
        ? createPortal(
            <div ref={hostRef} style={{ display: "contents" }}>
              {children}
            </div>,
            container(),
          )
        : null}
    </>
  );
}
