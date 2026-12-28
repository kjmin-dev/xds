// Where an OverlayContainer has the overlays of the components inside it drawn, which reaches them
// through context.

import {
  type OverlayContainerFinder,
  overlayContainerFinder,
  type OverlayContainerTarget,
  pageBody,
} from "@acme/ui-core";
import { createContext } from "svelte";

const [getContainer, setContainer, hasContainer] = createContext<OverlayContainerFinder>();

/** For OverlayContainer: gives the components inside it `own`. Call it while it is set up. */
export function provideOverlayContainer(own: () => OverlayContainerTarget): void {
  const outer = useOverlayContainer();
  // Reads the prop as an overlay opens, so that a container that comes later is found.
  setContainer(() => overlayContainerFinder(own(), outer)());
}

/**
 * Where the closest OverlayContainer has overlays drawn, or the body. Call it while the component
 * is set up.
 */
export function useOverlayContainer(): OverlayContainerFinder {
  return hasContainer() ? getContainer() : pageBody;
}
