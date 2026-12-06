<!--
  @component
  The names the components inside it give their own parts, in the app's language: a banner's
  dismiss control, a search field's clear control, a calendar's month buttons. A label passed to a
  component wins, and a Labels inside another keeps the outer one's labels and replaces only those
  it names.
-->
<script module lang="ts">
  import type { ComponentLabels } from "@acme/ui-core";
  import type { Snippet } from "svelte";

  export {
    type ComponentLabels,
    directionForLocale,
    LABEL_LOCALES,
    type LabelLocale,
    LABELS_BY_LOCALE,
    LOCALE_DIRECTION,
    type LocaleDirection,
    labelsForLocale,
    resolveLabelLocale,
  } from "@acme/ui-core";

  export type LabelsProps = {
    /** Optional BCP-47 locale tag (such as `"ko"`, `"ja"`, or `"ar"`) selecting a built-in label preset. */
    locale?: string;
    /** The labels, by key: `{ dismiss: "닫기" }`. It may change; the components follow it. */
    value?: Partial<ComponentLabels>;
    children: Snippet;
  };
</script>

<script lang="ts">
  import { provideLabels } from "./labels.svelte.ts";

  let { locale, value, children }: LabelsProps = $props();

  provideLabels(
    () => value,
    () => locale,
  );
</script>

{@render children()}
