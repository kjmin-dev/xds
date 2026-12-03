// Avatar and Thumbnail draw a picture over a placeholder, and show it only once it has loaded.

import { computed, ref } from "vue";

/**
 * Follows the loading of the picture at `src()`. `loaded` is undefined while it loads, then true
 * or false. The result is remembered with the address it belongs to, so a new `src` starts over
 * without a watcher.
 */
export function usePicture(src: () => string | undefined) {
  const picture = ref<{ src: string; loaded: boolean }>();
  const loaded = computed(() =>
    picture.value !== undefined && picture.value.src === src() ? picture.value.loaded : undefined,
  );
  return {
    loaded,
    // On a page rendered by a server the picture can finish loading or fail before Vue listens.
    sync: (image: unknown, address: string) => {
      if (
        image instanceof HTMLImageElement &&
        image.getAttribute("src") === address &&
        image.complete &&
        loaded.value === undefined
      ) {
        picture.value = { src: address, loaded: image.naturalWidth > 0 };
      }
    },
    onLoad: (address: string) => (picture.value = { src: address, loaded: true }),
    onError: (address: string) => (picture.value = { src: address, loaded: false }),
  };
}
