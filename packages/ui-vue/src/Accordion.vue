<script setup lang="ts" generic="Value extends string = string">
import { chevronDown } from "@acme/tokens/icons";
// Items whose bodies open and close under their titles, separated by hairlines. The chevron
// turns over when an item is open, so the state does not depend on color. Opening and closing
// animate the height, and do not for people who ask for less motion.
//
// Each title is a heading holding a button that says whether its body is expanded and which
// body it controls. A closed body is hidden, but the browser's find in page still opens it.
import {
  ACCORDION_PARTS,
  type AccordionBaseProps,
  type AccordionItemBase,
  moveRovingFocus,
  toggleAccordionValue,
} from "@acme/ui-core";
import { useId, useTemplateRef } from "vue";
import AccordionPanel from "./AccordionPanel.vue";
import Icon from "./Icon.vue";

export type AccordionItem<Value extends string = string> = AccordionItemBase<Value> & {
  /** The body, shown under the title while the item is open. */
  content: string;
};

export type AccordionProps<Value extends string = string> = AccordionBaseProps<Value> & {
  items: readonly AccordionItem<Value>[];
};

// `v-model:expanded`, written out rather than with defineModel: it takes a list it does not
// change, and hands back a new one, which the owner may change.
const { expanded, items, multiple = false } = defineProps<AccordionProps<Value>>();
const emit = defineEmits<{ "update:expanded": [expanded: Value[]] }>();

const id = useId();
const root = useTemplateRef<HTMLDivElement>("root");
const isOpen = (value: Value) => expanded.includes(value);
const triggerId = (value: Value) => `${id}-trigger-${value}`;
const panelId = (value: Value) => `${id}-panel-${value}`;
const toggle = (value: Value) => {
  emit("update:expanded", toggleAccordionValue(expanded, value, multiple));
};
const onFind = (value: Value) => {
  if (!isOpen(value)) toggle(value);
};
const onTriggerKeyDown = (event: KeyboardEvent) => {
  if (
    event.currentTarget instanceof HTMLElement &&
    moveRovingFocus(root.value, ".acme-accordion__trigger", event.currentTarget, event, {
      orientation: "vertical",
    })
  ) {
    event.preventDefault();
  }
};
</script>

<template>
  <div ref="root" class="acme-accordion">
    <div
      v-for="item in items"
      :key="item.value"
      :data-state="isOpen(item.value) ? 'open' : 'closed'"
      class="acme-accordion__item"
    >
      <h3 :data-state="isOpen(item.value) ? 'open' : 'closed'" class="acme-accordion__heading">
        <button
          :id="triggerId(item.value)"
          type="button"
          :aria-expanded="isOpen(item.value)"
          :aria-controls="panelId(item.value)"
          :data-state="isOpen(item.value) ? 'open' : 'closed'"
          class="acme-accordion__trigger group"
          @click="toggle(item.value)"
          @keydown="onTriggerKeyDown"
        >
          <span :class="ACCORDION_PARTS.text">
            <span :class="ACCORDION_PARTS.title">{{ item.title }}</span>
            <span v-if="item.description" :class="ACCORDION_PARTS.description">
              {{ item.description }}
            </span>
          </span>
          <Icon :icon="chevronDown" size="sm" :class="ACCORDION_PARTS.chevron" />
        </button>
      </h3>
      <AccordionPanel
        :id="panelId(item.value)"
        :labelled-by="triggerId(item.value)"
        :open="isOpen(item.value)"
        @find="onFind(item.value)"
      >
        {{ item.content }}
      </AccordionPanel>
    </div>
  </div>
</template>
