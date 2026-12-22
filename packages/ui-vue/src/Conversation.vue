<script setup lang="ts">
import { arrowDown } from "@acme/tokens/icons";
import {
  CONVERSATION_PARTS,
  type ConversationBaseProps,
  isScrolledToBottom,
  rootPart,
} from "@acme/ui-core";
import { computed, nextTick, ref, useSlots, watch } from "vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type ConversationProps = ConversationBaseProps;

const props = withDefaults(defineProps<ConversationProps>(), {
  empty: undefined,
  streaming: false,
  atBottom: undefined,
  jumpToLatestLabel: undefined,
});
const emit = defineEmits<{
  jumpToLatest: [];
}>();
defineSlots<{ default?(): unknown }>();

const slots = useSlots();
const labels = useLabels();
const uncontrolledAtBottom = ref(true);
const isAtBottom = computed(() =>
  props.atBottom !== undefined ? props.atBottom : uncontrolledAtBottom.value,
);
const feedRef = ref<HTMLDivElement | null>(null);

watch(
  () => [props.streaming, isAtBottom.value],
  async ([streaming, bottom]) => {
    if (!streaming || !bottom) return;
    await nextTick();
    if (feedRef.value) feedRef.value.scrollTop = feedRef.value.scrollHeight;
  },
);

const handleScroll = () => {
  if (props.atBottom !== undefined || !feedRef.value) return;
  uncontrolledAtBottom.value = isScrolledToBottom(
    feedRef.value.scrollTop,
    feedRef.value.clientHeight,
    feedRef.value.scrollHeight,
  );
};

const handleJump = () => {
  if (feedRef.value) feedRef.value.scrollTop = feedRef.value.scrollHeight;
  if (props.atBottom === undefined) uncontrolledAtBottom.value = true;
  emit("jumpToLatest");
};
</script>

<template>
  <div
    :class="rootPart('Conversation')"
    :data-streaming="streaming ? 'true' : 'false'"
    :data-at-bottom="isAtBottom ? 'true' : 'false'"
  >
    <div
      ref="feedRef"
      role="log"
      aria-live="polite"
      :aria-label="label"
      :aria-busy="streaming || undefined"
      :class="CONVERSATION_PARTS.feed"
      @scroll="handleScroll"
    >
      <slot v-if="slots.default" />
      <div v-else-if="empty" :class="CONVERSATION_PARTS.empty">{{ empty }}</div>
    </div>
    <button v-if="!isAtBottom" type="button" :class="CONVERSATION_PARTS.jump" @click="handleJump">
      <Icon :icon="arrowDown" size="sm" />
      <span>{{ jumpToLatestLabel ?? labels.jumpToLatest }}</span>
    </button>
  </div>
</template>
