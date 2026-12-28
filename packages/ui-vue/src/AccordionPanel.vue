<script setup lang="ts">
// An item's body. Its height moves between zero and the height of what it holds, and it is
// hidden only once it has finished closing. Only for Accordion: the index does not export it.
import { useTemplateRef } from "vue";
import { usePanel } from "./panel.ts";

const { id, labelledBy, open } = defineProps<{ id: string; labelledBy: string; open: boolean }>();
const emit = defineEmits<{ find: [] }>();
defineSlots<{ default(): unknown }>();
const panel = useTemplateRef<HTMLDivElement>("panel");
const { hidden } = usePanel(
  () => panel.value,
  () => open,
  () => emit("find"),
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
    :hidden="hidden"
    role="group"
    :aria-labelledby="labelledBy"
    :aria-hidden="open ? undefined : 'true'"
    :data-state="open ? 'open' : 'closed'"
    class="acme-accordion__panel"
  >
    <div class="acme-accordion__body"><slot /></div>
  </div>
</template>
