// Where an OverlayContainer has the overlays of the components inside it drawn, which reaches them
// through provide and inject.

import {
  type OverlayContainerFinder,
  overlayContainerFinder,
  type OverlayContainerTarget,
  pageBody,
} from "@acme/ui-core";
import { type InjectionKey, inject, provide } from "vue";

const CONTAINER: InjectionKey<OverlayContainerFinder> = Symbol("overlay container");

/** Gives the components under the caller `container`. Only for OverlayContainer. */
export function provideOverlayContainer(container: () => OverlayContainerTarget): void {
  // Inject reads the providers above the caller, not what the caller provides itself.
  const outer = useOverlayContainer();
  // Reads the prop as an overlay opens, so that a container that comes later is found.
  provide(CONTAINER, () => overlayContainerFinder(container(), outer)());
}

/** Where the closest OverlayContainer has overlays drawn, or the body. */
export function useOverlayContainer(): OverlayContainerFinder {
  // Not a factory: the default is a function itself.
  return inject(CONTAINER, pageBody, false);
}
