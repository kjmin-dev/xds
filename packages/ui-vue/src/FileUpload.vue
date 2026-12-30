<script setup lang="ts">
import { check, fileText, upload, x } from "@acme/tokens/icons";
// Lets a person drag and drop files or open the system file picker, inspect chosen files with
// their sizes, and remove them.
import {
  addedUploadFiles,
  FILE_UPLOAD_PARTS as PARTS,
  type FileUploadBaseProps,
  fileRemoveLabel,
  fileUploadMachineProps,
  formatFileSize,
  mergeUploadedFiles,
  onFormReset,
  removeUploadedFile,
  sameUploadedFiles,
  syncFileUploadInput,
  type UploadFile,
} from "@acme/ui-core";
import * as fileUpload from "@zag-js/file-upload";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from "vue";
import { useControllable } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import ProgressBar from "./ProgressBar.vue";

export type { UploadFile, UploadStatus } from "@acme/ui-core";
export type FileUploadProps = FileUploadBaseProps;

const props = defineProps<FileUploadProps & { id?: string }>();
const emit = defineEmits<{
  "update:files": [files: UploadFile[]];
  filesChange: [files: UploadFile[]];
}>();
const labels = useLabels();
const {
  value: files,
  controlled,
  set: setFiles,
  reset,
} = useControllable<readonly UploadFile[]>(
  "files",
  () => props.files ?? [],
  () => props.defaultFiles ?? [],
  (next) => {
    emit("update:files", [...next]);
    emit("filesChange", [...next]);
  },
);
const root = useTemplateRef<HTMLDivElement>("root");
let stopReset: (() => void) | undefined;
onMounted(() => {
  syncFileUploadInput(root.value, files.value);
  stopReset = onFormReset(root.value, () => {
    if (!controlled()) {
      reset();
    } else {
      syncFileUploadInput(root.value, files.value);
    }
  });
});
onBeforeUnmount(() => stopReset?.());
watch(files, (current) => {
  syncFileUploadInput(root.value, current);
});
const nativeFiles = computed(() =>
  files.value.flatMap((entry) => (entry.file ? [entry.file] : [])),
);

const machineId = useId();
const descriptionId = `${machineId}-description`;
const errorId = `${machineId}-error`;
const invalid = computed(() => props.error !== undefined);
const service = useMachine(
  fileUpload.machine,
  computed(() => ({
    id: machineId,
    ...fileUploadMachineProps(
      {
        accept: props.accept,
        multiple: props.multiple ?? false,
        maxFiles: props.maxFiles,
        maxFileSize: props.maxFileSize,
        disabled: props.disabled ?? false,
        invalid: invalid.value,
        name: props.name,
        dropLabel: props.dropLabel,
        removeLabel: props.removeLabel,
      },
      labels.value,
    ),
    acceptedFiles: nativeFiles.value,
    onFileAccept: (details: fileUpload.FileAcceptDetails) => {
      const incoming = addedUploadFiles(details);
      if (incoming.length === 0) return;
      const next = mergeUploadedFiles(files.value, incoming, {
        multiple: props.multiple ?? false,
        maxFiles: props.maxFiles,
        maxFileSize: props.maxFileSize,
        accept: props.accept,
      });
      if (!sameUploadedFiles(files.value, next)) {
        setFiles(next);
      } else {
        syncFileUploadInput(root.value, next);
      }
    },
    onFileReject: () => {
      syncFileUploadInput(root.value, files.value);
    },
  })),
);
const api = computed(() => fileUpload.connect(service, normalizeProps));
// Strip interactive attributes from the dropzone so the button trigger is the sole focusable
// control inside it.
const dropzoneProps = computed(() => {
  const {
    role: _dropRole,
    tabindex: _dropTabIndex,
    "aria-label": _dropAriaLabel,
    ...rest
  } = api.value.getDropzoneProps();
  return rest;
});
const describedBy = computed(() =>
  invalid.value ? errorId : props.description ? descriptionId : undefined,
);
</script>

<template>
  <div
    ref="root"
    v-bind="api.getRootProps()"
    :id="props.id"
    role="group"
    :aria-labelledby="api.getLabelProps().id"
    class="acme-file-upload"
  >
    <label v-bind="api.getLabelProps()" :class="PARTS.label">{{ label }}</label>
    <div v-bind="dropzoneProps" :class="PARTS.dropzone">
      <Icon :icon="upload" size="lg" :class="PARTS.dropIcon" />
      <span :class="PARTS.dropText">{{ dropLabel ?? labels.dropFiles }}</span>
      <button v-bind="api.getTriggerProps()" :aria-describedby="describedBy" :class="PARTS.trigger">
        {{ browseLabel ?? labels.browseFiles }}
      </button>
      <input v-bind="api.getHiddenInputProps()" />
    </div>
    <ul v-if="files.length > 0" :class="PARTS.list">
      <li
        v-for="(file, index) in files"
        :key="`${file.name}-${file.size ?? 'na'}-${index}`"
        :class="PARTS.item"
        :data-status="file.status"
      >
        <Icon :icon="fileText" size="sm" :class="PARTS.itemIcon" />
        <div :class="PARTS.itemBody">
          <div :class="PARTS.itemInfo">
            <span :class="PARTS.itemName">{{ file.name }}</span>
            <span v-if="file.size !== undefined" :class="PARTS.itemSize">{{
              formatFileSize(file.size)
            }}</span>
            <Icon
              v-if="file.status === 'uploaded'"
              :icon="check"
              size="sm"
              :label="labels.statusSuccess"
              :class="PARTS.itemDone"
            />
          </div>
          <ProgressBar
            v-if="file.status === 'uploading'"
            :label="file.name"
            :value="file.progress"
          />
          <span v-if="file.status !== undefined" :class="PARTS.itemError" aria-live="polite">{{
            file.status === "failed" ? (file.error ?? labels.statusError) : ""
          }}</span>
        </div>
        <button
          type="button"
          :disabled="disabled"
          :aria-label="fileRemoveLabel(labels, file.name, removeLabel)"
          :class="PARTS.remove"
          @click="setFiles(removeUploadedFile(files, index))"
        >
          <Icon :icon="x" size="sm" />
        </button>
      </li>
    </ul>
    <div :class="PARTS.footer">
      <span v-if="!invalid && description" :id="descriptionId" :class="PARTS.description">{{
        description
      }}</span>
      <span :id="errorId" :class="PARTS.error" aria-live="polite">{{ error }}</span>
    </div>
  </div>
</template>
