<script setup lang="ts">
// An item's body. Its height moves between zero and the height of what it holds, and it is
// hidden only once it has finished closing. Only for Accordion: the index does not export it.
import { setPanelOpen } from "@acme/ui-core";
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from "vue";

const { id, labelledBy, open } = defineProps<{ id: string; labelledBy: string; open: boolean }>();
const emit = defineEmits<{ find: [] }>();
defineSlots<{ default(): unknown }>();
const panel = useTemplateRef<HTMLDivElement>("panel");
// A page rendered on the server shows the panel before onMounted can run, so a closed one starts
// hidden. Read once so setPanelOpen owns `hidden` from then on.
const closedAtFirst = !open;
const onBeforeMatch = () => emit("find");

// Set before the browser paints, so a closed panel never shows for a frame. Only a change
// animates.
onMounted(() => {
  if (!panel.value) return;
  setPanelOpen(panel.value, open, false);
  panel.value.addEventListener("beforematch", onBeforeMatch);
});
onBeforeUnmount(() => {
  panel.value?.removeEventListener("beforematch", onBeforeMatch);
});
watch(
  () => open,
  (isOpen, _, onCleanup) => {
    // The next toggle takes over from this one.
    if (panel.value) onCleanup(setPanelOpen(panel.value, isOpen, true));
  },
  { flush: "post" },
);
</script>

<template>
  <!-- A group: a region is a landmark, and a page of accordions would fill the list of
       landmarks. A closed one is left out of the accessibility tree as soon as it starts
       closing; `hidden="until-found"` alone leaves the empty group in it. A group, not a
       fieldset: it is the body of a disclosure, not a set of form fields. -->
  <div
    :id="id"
    ref="panel"
    :hidden="closedAtFirst || undefined"
    role="group"
    :aria-labelledby="labelledBy"
    :aria-hidden="open ? undefined : 'true'"
    :data-state="open ? 'open' : 'closed'"
    class="acme-accordion__panel"
  >
    <div class="acme-accordion__body"><slot /></div>
  </div>
</template>
