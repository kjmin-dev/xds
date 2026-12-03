// Avatar and Thumbnail draw a picture over a placeholder, and show it only once it has loaded.

import { type Accessor, createSignal } from "solid-js";

/**
 * Follows the loading of the picture at `src()`. `loaded()` is undefined while it loads, then
 * true or false. The result is remembered with the address it belongs to, so a new `src` starts
 * over without an effect.
 */
export function createPicture(src: Accessor<string | undefined>) {
  const [picture, setPicture] = createSignal<{ src: string; loaded: boolean }>();
  const loaded = () => {
    const current = picture();
    return current !== undefined && current.src === src() ? current.loaded : undefined;
  };
  return {
    loaded,
    // On a page rendered by a server the picture can finish loading or fail before Solid listens.
    // The ref runs as Solid makes the element, before it sets `src`, and an image without one
    // reports `complete`; settling it then would also hide the picture while it is drawn. So it
    // looks once the element is made, and only at the picture it was asked for.
    sync: (image: HTMLImageElement, address: string) => {
      queueMicrotask(() => {
        if (image.getAttribute("src") === address && image.complete && loaded() === undefined) {
          setPicture({ src: address, loaded: image.naturalWidth > 0 });
        }
      });
    },
    onLoad: (address: string) => setPicture({ src: address, loaded: true }),
    onError: (address: string) => setPicture({ src: address, loaded: false }),
  };
}
