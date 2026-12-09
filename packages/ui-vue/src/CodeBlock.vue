<script setup lang="ts">
import { CODE_BLOCK_PARTS, type CodeBlockBaseProps, rootPart, splitCodeLines } from "@acme/ui-core";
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

const lines = computed(() => splitCodeLines(props.code));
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
    ><code :class="CODE_BLOCK_PARTS.code"><template v-if="showLineNumbers"><span v-for="(line, index) in lines" :key="index" :class="CODE_BLOCK_PARTS.line"><span :class="CODE_BLOCK_PARTS.lineNumber" aria-hidden="true">{{ index + 1 }}</span><span :class="CODE_BLOCK_PARTS.lineContent">{{ line || ' ' }}</span></span></template><template v-else>{{ code }}</template></code></pre>
  </div>
</template>
