// Avatar and Thumbnail draw a picture over a placeholder, and show it only once it has loaded.

import { useState } from "react";

/**
 * Follows the loading of the picture at `src`. `loaded` is undefined while it loads, then true
 * or false. The result is remembered with the address it belongs to, so a new `src` starts
 * over without an effect. Spread `image` on the `<img>`.
 */
export function usePicture(src: string | undefined) {
  const [picture, setPicture] = useState<{ src: string; loaded: boolean }>();
  const loaded = picture !== undefined && picture.src === src ? picture.loaded : undefined;
  return {
    loaded,
    // Apart from `loaded`, which a component reads as it renders: React Compiler takes what is
    // handed to an element's `ref` for a ref object, and everything read off the same object
    // with it.
    image: {
      // On a page rendered by a server the picture can finish loading or fail before React listens.
      ref: (image: HTMLImageElement | null) => {
        if (src && image?.complete && loaded === undefined) {
          setPicture({ src, loaded: image.naturalWidth > 0 });
        }
      },
      onLoad: () => {
        if (src) setPicture({ src, loaded: true });
      },
      onError: () => {
        if (src) setPicture({ src, loaded: false });
      },
    },
  };
}
