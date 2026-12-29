<script setup lang="ts">
import {
  chevronLeft,
  chevronRight,
  copy,
  rotateCcw,
  thumbsDown,
  thumbsUp,
} from "@acme/tokens/icons";
import {
  MESSAGE_PARTS,
  type MessageBaseProps,
  type MessageFeedback,
  clampBranchIndex,
  createMarkdownReader,
  messageAuthorLabel,
  messageBranchLabel,
  rootPart,
} from "@acme/ui-core";
import { computed, useSlots } from "vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import MessageMarkdown from "./MessageMarkdown.vue";

export type { MessageFeedback, MessageRole } from "@acme/ui-core";

export type MessageProps = MessageBaseProps & {
  /**
   * Opens a link of a message in Markdown. Without it the browser does, in a tab of its own.
   */
  onLinkPress?: (href: string) => void;
  onCopy?: () => void;
  onRegenerate?: () => void;
  onFeedback?: (value: MessageFeedback) => void;
};

const props = withDefaults(defineProps<MessageProps>(), {
  author: undefined,
  timestamp: undefined,
  streaming: false,
  markdown: false,
  branchIndex: 0,
  branchCount: undefined,
  feedback: undefined,
  onLinkPress: undefined,
  onCopy: undefined,
  onRegenerate: undefined,
  onFeedback: undefined,
});
const emit = defineEmits<{
  branchChange: [index: number];
}>();
defineSlots<{ default?(): unknown }>();

const slots = useSlots();
const read = createMarkdownReader();
const blocks = computed(() => (props.markdown ? read(props.content) : []));
const labels = useLabels();
const resolvedAuthor = computed(() => messageAuthorLabel(props.role, props.author, labels.value));
const hasBranches = computed(() => props.branchCount !== undefined && props.branchCount > 1);
const clampedBranch = computed(() =>
  hasBranches.value ? clampBranchIndex(props.branchIndex, props.branchCount ?? 0) : 0,
);
const firstBranch = computed(() => clampedBranch.value <= 0);
const lastBranch = computed(() => clampedBranch.value >= (props.branchCount ?? 1) - 1);
const hasActions = computed(() => Boolean(props.onCopy || props.onRegenerate || props.onFeedback));
</script>

<template>
  <article
    :aria-busy="streaming || undefined"
    :class="rootPart('Message')"
    :data-role="role"
    :data-streaming="streaming ? 'true' : 'false'"
  >
    <div :class="MESSAGE_PARTS.header">
      <span :class="MESSAGE_PARTS.author">{{ resolvedAuthor }}</span>
      <span v-if="timestamp" :class="MESSAGE_PARTS.timestamp">{{ timestamp }}</span>
    </div>
    <div :class="MESSAGE_PARTS.body">
      <div v-if="markdown" :class="MESSAGE_PARTS.markdown">
        <MessageMarkdown :blocks="blocks" :streaming="streaming" :on-link-press="onLinkPress" />
      </div>
      <p v-else :class="MESSAGE_PARTS.content">
        {{ content }}<span v-if="streaming" :class="MESSAGE_PARTS.cursor" aria-hidden="true" />
      </p>
      <div v-if="slots.default" :class="MESSAGE_PARTS.extra">
        <slot />
      </div>
    </div>
    <div v-if="hasBranches || hasActions" :class="MESSAGE_PARTS.footer">
      <div v-if="hasBranches" :class="MESSAGE_PARTS.branches">
        <!-- At an end it only says that it is disabled: the native attribute would drop the focus of
          the person who has just pressed it. -->
        <button
          type="button"
          :class="MESSAGE_PARTS.action"
          :aria-label="labels.previousBranch"
          :aria-disabled="firstBranch || undefined"
          @click="!firstBranch && emit('branchChange', clampedBranch - 1)"
        >
          <Icon :icon="chevronLeft" size="sm" />
        </button>
        <span :class="MESSAGE_PARTS.branchLabel">
          <span aria-hidden="true">{{ clampedBranch + 1 }} / {{ branchCount }}</span>
          <span class="sr-only">
            {{ messageBranchLabel(labels.stepProgress, clampedBranch, branchCount ?? 0) }}
          </span>
        </span>
        <button
          type="button"
          :class="MESSAGE_PARTS.action"
          :aria-label="labels.nextBranch"
          :aria-disabled="lastBranch || undefined"
          @click="!lastBranch && emit('branchChange', clampedBranch + 1)"
        >
          <Icon :icon="chevronRight" size="sm" />
        </button>
      </div>
      <div v-if="hasActions" :class="MESSAGE_PARTS.actions">
        <button
          v-if="onCopy"
          type="button"
          :class="MESSAGE_PARTS.action"
          :aria-label="labels.copy"
          @click="onCopy()"
        >
          <Icon :icon="copy" size="sm" />
        </button>
        <button
          v-if="onRegenerate"
          type="button"
          :class="MESSAGE_PARTS.action"
          :aria-label="labels.regenerate"
          @click="onRegenerate()"
        >
          <Icon :icon="rotateCcw" size="sm" />
        </button>
        <template v-if="onFeedback">
          <button
            type="button"
            :class="MESSAGE_PARTS.action"
            :aria-label="labels.helpful"
            :aria-pressed="feedback === 'up'"
            @click="onFeedback('up')"
          >
            <Icon :icon="thumbsUp" size="sm" />
          </button>
          <button
            type="button"
            :class="MESSAGE_PARTS.action"
            :aria-label="labels.notHelpful"
            :aria-pressed="feedback === 'down'"
            @click="onFeedback('down')"
          >
            <Icon :icon="thumbsDown" size="sm" />
          </button>
        </template>
      </div>
    </div>
  </article>
</template>
