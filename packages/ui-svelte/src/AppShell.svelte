<!--
  @component
  The frame of an app: a bar over its content, and the navigation that suits the shell's own
  width, under the content of a narrow one and beside it in a wide one. The drawer is a modal
  Drawer from the start edge.
-->
<script module lang="ts">
  import type { AppShellBaseProps, AppShellSizeClass } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { AppShellSizeClass } from "@acme/ui-core";

  export type AppShellProps = AppShellBaseProps &
    RootProps & {
      topBar?: Snippet;
      /** Beside the content of an expanded shell. */
      sidebar?: Snippet;
      /** Beside the content of a medium shell. */
      navigationRail?: Snippet;
      /** Under the content of a compact shell. */
      tabBar?: Snippet;
      /**
       * What the drawer over the shell holds. A compact shell without this and without a `tabBar`
       * has its `sidebar` there.
       */
      drawer?: Snippet;
      /** The content. It keeps its state as the shell changes its size class. */
      children: Snippet;
      /** Called as the drawer is dismissed. Set `drawerOpen` in it. */
      onDrawerOpenChange?: (open: boolean) => void;
      /** Called with the size class the shell first has, and each it changes to. */
      onSizeClassChange?: (sizeClass: AppShellSizeClass) => void;
    };
</script>

<script lang="ts">
  import {
    APP_SHELL_PARTS,
    appShellDrawer,
    appShellNavigation,
    classes,
    rootAttributes,
    rootPart,
    watchAppShellSize,
  } from "@acme/ui-core";
  import { untrack } from "svelte";
  import Drawer from "./Drawer.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let {
    title,
    topBar,
    sidebar,
    navigationRail,
    tabBar,
    drawer,
    drawerOpen = false,
    sizeClass = "auto",
    children,
    onDrawerOpenChange,
    onSizeClassChange,
    class: className,
    style,
    ...rest
  }: AppShellProps = $props();

  const labels = useLabels();
  let root = $state<HTMLDivElement>();
  let measured = $state<AppShellSizeClass>();
  const auto = $derived(sizeClass === "auto");
  $effect(() => {
    if (!root || !auto) return;
    return watchAppShellSize(root, (next) => (measured = next));
  });
  const current = $derived(sizeClass === "auto" ? measured : sizeClass);
  $effect(() => {
    const next = current;
    if (next) untrack(() => onSizeClassChange?.(next));
  });

  const given = $derived({
    sidebar: sidebar !== undefined,
    navigationRail: navigationRail !== undefined,
    tabBar: tabBar !== undefined,
    drawer: drawer !== undefined,
  });
  const shown = $derived(appShellNavigation(given));
  const held = $derived(appShellDrawer(current, given));
</script>

<div
  {...rootAttributes(rest)}
  bind:this={root}
  class={classes(rootPart("AppShell"), className)}
  {style}
  data-size-class={sizeClass}
>
  {#if topBar || title}
    <header class={APP_SHELL_PARTS.header}>
      {#if title}<h1 class={APP_SHELL_PARTS.title}>{title}</h1>{/if}
      {@render topBar?.()}
    </header>
  {/if}
  <div class={APP_SHELL_PARTS.body}>
    {#if navigationRail}
      <nav
        aria-label={labels().navigation}
        class={APP_SHELL_PARTS.rail}
        data-shown={shown.navigationRail}
      >
        {@render navigationRail()}
      </nav>
    {/if}
    {#if sidebar && held !== "sidebar"}
      <nav
        aria-label={labels().navigation}
        class={APP_SHELL_PARTS.sidebar}
        data-shown={shown.sidebar}
      >
        {@render sidebar()}
      </nav>
    {/if}
    <main class={APP_SHELL_PARTS.main}>{@render children()}</main>
  </div>
  {#if tabBar}
    <nav aria-label={labels().navigation} class={APP_SHELL_PARTS.tabBar} data-shown={shown.tabBar}>
      {@render tabBar()}
    </nav>
  {/if}
  <Drawer
    open={drawerOpen && held !== undefined}
    side="start"
    title={labels().navigation}
    onClose={() => onDrawerOpenChange?.(false)}
  >
    {#if held === "sidebar"}{@render sidebar?.()}{:else}{@render drawer?.()}{/if}
  </Drawer>
</div>
