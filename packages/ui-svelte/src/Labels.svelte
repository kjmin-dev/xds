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

  export type { ComponentLabels } from "@acme/ui-core";

  export type LabelsProps = {
    /** The labels, by key: `{ dismiss: "닫기" }`. It may change; the components follow it. */
    value: Partial<ComponentLabels>;
    children: Snippet;
  };
</script>

<script lang="ts">
  import { provideLabels } from "./labels.svelte.ts";

  let { value, children }: LabelsProps = $props();

  provideLabels(() => value);
</script>

{@render children()}
