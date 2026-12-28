<!--
  @component
  Draws its content at the end of the page's body, or of the closest OverlayContainer's element, out
  of any box that would clip it or stack it under the page, as the other web libraries' portals do,
  while mirroring any subtree
  `[data-theme]` and `[data-acme-theme]` attributes from where the portal sits so scoped themes
  reach portaled overlays. Only for this package's own overlays: the index does not export it.
-->
<script lang="ts">
  import { syncThemeScope } from "@acme/ui-core";
  import { getAllContexts, mount, onMount, type Snippet, unmount } from "svelte";
  import { useOverlayContainer } from "./overlay-container.svelte.ts";
  import Self from "./Portal.svelte";

  let { children, here = false }: { children: Snippet; here?: boolean } = $props();

  let anchor = $state<HTMLSpanElement>();
  const context = getAllContexts();
  const container = useOverlayContainer();
  onMount(() => {
    if (here) return;
    const host = document.createElement("div");
    host.style.display = "contents";
    container().appendChild(host);
    const stopTheme = syncThemeScope(anchor, host);
    const content = mount(Self, {
      target: host,
      props: { children, here: true },
      context,
    });
    return () => {
      void unmount(content);
      stopTheme();
      host.remove();
    };
  });
</script>

{#if here}{@render children()}{:else}<span bind:this={anchor} hidden style="display: none"
  ></span>{/if}
