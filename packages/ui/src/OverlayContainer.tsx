import {
  type OverlayContainerFinder,
  overlayContainerFinder,
  type OverlayContainerTarget,
  pageBody,
} from "@acme/ui-core";
import { createContext, type ReactNode, useContext, useMemo } from "react";

export type { OverlayContainerTarget } from "@acme/ui-core";

export type OverlayContainerProps = {
  /**
   * The element the overlays are drawn at the end of, or a function that gives it as one opens.
   * While it is `null`, as a ref's state is before its element is drawn, they go where they would
   * without this.
   */
  container: OverlayContainerTarget;
  children: ReactNode;
};

const ContainerContext = createContext<OverlayContainerFinder>(pageBody);

/**
 * Draws the overlays of the components inside it (menus, dialogs, tooltips, the lists of fields)
 * in `container` in place of the page's body. An app needs it where the browser shows one element
 * over everything else: one in fullscreen, or a native dialog opened with `showModal()`.
 */
export function OverlayContainer({ container, children }: OverlayContainerProps) {
  const outer = useContext(ContainerContext);
  const finder = useMemo(() => overlayContainerFinder(container, outer), [container, outer]);
  return <ContainerContext value={finder}>{children}</ContainerContext>;
}

/** Where the closest OverlayContainer has overlays drawn, or the body. */
export function useOverlayContainer(): OverlayContainerFinder {
  return useContext(ContainerContext);
}
