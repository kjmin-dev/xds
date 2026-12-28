<!--
  @component
  Draws the overlays of the components inside it (menus, dialogs, tooltips, the lists of fields) in
  `container` in place of the page's body. An app needs it where the browser shows one element over
  everything else: one in fullscreen, or a native dialog opened with `showModal()`. It draws nothing
  of its own.
-->
<script module lang="ts">
  import type { OverlayContainerTarget } from "@acme/ui-core";
  import type { Snippet } from "svelte";

  export type { OverlayContainerTarget } from "@acme/ui-core";

  export type OverlayContainerProps = {
    /**
     * The element the overlays are drawn at the end of, or a function that gives it as one opens.
     * While it is `undefined`, as a `bind:this` is before its element is drawn, they go where they
     * would without this.
     */
    container: OverlayContainerTarget;
    children: Snippet;
  };
</script>

<script lang="ts">
  import { provideOverlayContainer } from "./overlay-container.svelte.ts";

  let { container, children }: OverlayContainerProps = $props();

  provideOverlayContainer(() => container);
</script>

{@render children()}
