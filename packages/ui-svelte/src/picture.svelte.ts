// Avatar and Thumbnail draw a picture over a placeholder, and show it only once it has loaded.

import type { Attachment } from "svelte/attachments";

/**
 * Follows the loading of the picture at `src()`. `loaded()` is undefined while it loads, then
 * true or false. The result is remembered with the address it belongs to, so a new `src` starts
 * over without an effect.
 */
export function createPicture(src: () => string | undefined) {
  let picture = $state.raw<{ src: string; loaded: boolean }>();
  const loaded = $derived(
    picture !== undefined && picture.src === src() ? picture.loaded : undefined,
  );
  return {
    loaded: () => loaded,
    // On a page rendered by a server the picture can finish loading or fail before Svelte listens.
    sync:
      (address: string): Attachment<HTMLImageElement> =>
      (image) => {
        // An image without its `src` yet reports `complete` too.
        if (image.getAttribute("src") === address && image.complete && loaded === undefined) {
          picture = { src: address, loaded: image.naturalWidth > 0 };
        }
      },
    onLoad: (address: string) => (picture = { src: address, loaded: true }),
    onError: (address: string) => (picture = { src: address, loaded: false }),
  };
}
