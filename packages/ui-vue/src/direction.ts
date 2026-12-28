import { pageDirection, watchDirection, type WritingDirection } from "@acme/ui-core";
import { onBeforeUnmount, onMounted, type Ref, shallowRef } from "vue";

/** The direction text runs in around `element`, for Zag, which cannot read it itself. */
export function useDirection(
  element: Readonly<Ref<HTMLElement | null>>,
): Readonly<Ref<WritingDirection>> {
  const direction = shallowRef(pageDirection());
  let stop: (() => void) | undefined;
  onMounted(() => {
    stop = watchDirection(element.value, (next) => {
      direction.value = next;
    });
  });
  onBeforeUnmount(() => stop?.());
  return direction;
}
