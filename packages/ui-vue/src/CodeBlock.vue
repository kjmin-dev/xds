<script setup lang="ts">
import {
  CODE_BLOCK_PARTS,
  type CodeBlockBaseProps,
  codeLines,
  codeTokenClass,
  codeTokens,
  rootPart,
} from "@acme/ui-core";
import { computed } from "vue";
import CopyButton from "./CopyButton.vue";

export type CodeBlockProps = CodeBlockBaseProps;

const props = withDefaults(defineProps<CodeBlockProps>(), {
  showLineNumbers: false,
  copyable: true,
});
const emit = defineEmits<{
  copy: [value: string];
}>();

const lines = computed(() => (props.showLineNumbers ? codeLines(props.code, props.language) : []));
const tokens = computed(() =>
  props.showLineNumbers ? [] : codeTokens(props.code, props.language),
);
const showHeader = computed(() => Boolean(props.title || props.language || props.copyable));
</script>

<template>
  <div :class="rootPart('CodeBlock')">
    <div v-if="showHeader" :class="CODE_BLOCK_PARTS.header">
      <div :class="CODE_BLOCK_PARTS.meta">
        <span v-if="title" :class="CODE_BLOCK_PARTS.title">{{ title }}</span>
        <span v-if="language" :class="CODE_BLOCK_PARTS.language">{{ language }}</span>
      </div>
      <CopyButton
        v-if="copyable"
        :value="code"
        :label="copyLabel"
        :copied-label="copiedLabel"
        variant="ghost"
        size="sm"
        @copy="emit('copy', $event)"
      />
    </div>
    <pre
      :class="CODE_BLOCK_PARTS.pre"
      tabindex="0"
    ><code :class="CODE_BLOCK_PARTS.code"><template v-if="showLineNumbers"><span v-for="(line, index) in lines" :key="index" :class="CODE_BLOCK_PARTS.line"><span :class="CODE_BLOCK_PARTS.lineNumber" :data-line="index + 1" /><span :class="CODE_BLOCK_PARTS.lineContent"><template v-for="(token, at) in line" :key="at"><span v-if="token.kind" :class="codeTokenClass(token)">{{ token.text }}</span><template v-else>{{ token.text }}</template></template><template v-if="line.length === 0">{{ ' ' }}</template></span></span></template><template v-else><template v-for="(token, at) in tokens" :key="at"><span v-if="token.kind" :class="codeTokenClass(token)">{{ token.text }}</span><template v-else>{{ token.text }}</template></template></template></code></pre>
  </div>
</template>
