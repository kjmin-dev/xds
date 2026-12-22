<script setup lang="ts">
import { arrowDown } from "@acme/tokens/icons";
import { CONVERSATION_PARTS, type ConversationBaseProps, rootPart } from "@acme/ui-core";
import { computed, useTemplateRef } from "vue";
import { useConversationFeed } from "./conversation-feed.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type ConversationProps = ConversationBaseProps;

// A feed of messages that stays at the newest one while the reader is there. A scroll up lets go
// of it, and a control then offers the way back. A short feed takes its messages in the default
// slot, and a long one `count` and the `renderItem` slot: it draws the messages near the ones in
// view. Give either a height, or a parent that has one.
const props = withDefaults(defineProps<ConversationProps>(), {
  empty: undefined,
  streaming: false,
  atBottom: undefined,
  jumpToLatestLabel: undefined,
  count: undefined,
  itemKey: undefined,
});
const emit = defineEmits<{
  /** After the jump control scrolled the feed to its end. */
  jumpToLatest: [];
  /** The scroll reached the feed's end, or left it. `update:atBottom` is the same, for `v-model`. */
  atBottomChange: [atBottom: boolean];
  "update:atBottom": [atBottom: boolean];
}>();
const slots = defineSlots<{
  /** The messages of a short feed, all drawn. */
  default?(): unknown;
  /** The message at a place of a long feed, counted from the oldest. */
  renderItem?(scope: { index: number }): unknown;
}>();

const labels = useLabels();
const scroller = useTemplateRef<HTMLDivElement>("scroller");
const messages = useTemplateRef<HTMLDivElement>("messages");
const { atBottom, live, layout, style, jump } = useConversationFeed({
  count: () => (slots.renderItem ? (props.count ?? 0) : undefined),
  itemKey: () => props.itemKey,
  atBottom: () => props.atBottom,
  onAtBottomChange: (next) => {
    emit("update:atBottom", next);
    emit("atBottomChange", next);
  },
  scroller: () => scroller.value,
  messages: () => messages.value,
});
const rows = computed(() => {
  const { value } = layout;
  if (!value) return [];
  return value.keys
    .slice(value.start, value.end)
    .map((key, place) => ({ key, index: value.start + place }));
});
const isEmpty = computed(() => (layout.value ? rows.value.length === 0 : !slots.default));

const handleJump = () => {
  jump();
  emit("jumpToLatest");
};
</script>

<template>
  <div
    :class="rootPart('Conversation')"
    :data-streaming="streaming ? 'true' : 'false'"
    :data-at-bottom="atBottom ? 'true' : 'false'"
    :data-windowed="layout ? '' : undefined"
  >
    <div
      ref="scroller"
      role="log"
      :aria-live="live ? 'polite' : 'off'"
      :aria-label="label"
      :aria-busy="streaming || undefined"
      tabindex="0"
      :class="CONVERSATION_PARTS.feed"
    >
      <div ref="messages" :class="CONVERSATION_PARTS.messages" :style="style">
        <template v-if="layout">
          <div
            v-for="{ key, index } in rows"
            :key="key"
            :data-index="index"
            :class="CONVERSATION_PARTS.row"
          >
            <slot name="renderItem" :index="index" />
          </div>
        </template>
        <slot v-else />
        <div v-if="isEmpty && empty" :class="CONVERSATION_PARTS.empty">{{ empty }}</div>
      </div>
    </div>
    <button v-if="!atBottom" type="button" :class="CONVERSATION_PARTS.jump" @click="handleJump">
      <Icon :icon="arrowDown" size="sm" />
      <span>{{ jumpToLatestLabel ?? labels.jumpToLatest }}</span>
    </button>
  </div>
</template>
