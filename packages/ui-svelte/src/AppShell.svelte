<script module lang="ts">
  import type { AppShellBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type AppShellProps = AppShellBaseProps &
    RootProps & {
      topBar?: Snippet;
      sidebar?: Snippet;
      navigationRail?: Snippet;
      tabBar?: Snippet;
      drawer?: Snippet;
      children: Snippet;
      onDrawerOpenChange?: (open: boolean) => void;
    };
</script>

<script lang="ts">
  import { APP_SHELL_PARTS, classes, rootAttributes, rootPart } from "@acme/ui-core";

  let {
    title,
    topBar,
    sidebar,
    navigationRail,
    tabBar,
    drawer,
    drawerOpen = false,
    children,
    onDrawerOpenChange,
    class: className,
    style,
    ...rest
  }: AppShellProps = $props();

  $effect(() => {
    if (!drawerOpen || !drawer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onDrawerOpenChange?.(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("AppShell"), className)}
  {style}
  data-drawer-open={drawerOpen ? "true" : "false"}
>
  {#if topBar || title}
    <header class={APP_SHELL_PARTS.header}>
      {#if title}
        <h1 class={APP_SHELL_PARTS.title}>{title}</h1>
      {/if}
      {#if topBar}
        {@render topBar()}
      {/if}
    </header>
  {/if}
  <div class={APP_SHELL_PARTS.body}>
    {#if navigationRail}
      <nav aria-label="Navigation rail" class={APP_SHELL_PARTS.rail}>
        {@render navigationRail()}
      </nav>
    {/if}
    {#if sidebar}
      <nav aria-label="Sidebar" class={APP_SHELL_PARTS.sidebar}>
        {@render sidebar()}
      </nav>
    {/if}
    <main class={APP_SHELL_PARTS.main}>
      {@render children()}
    </main>
  </div>
  {#if tabBar}
    <nav aria-label="Tab bar" class={APP_SHELL_PARTS.tabBar}>
      {@render tabBar()}
    </nav>
  {/if}
  {#if drawer && drawerOpen}
    <div
      class={APP_SHELL_PARTS.drawerBackdrop}
      aria-hidden="true"
      onclick={() => onDrawerOpenChange?.(false)}
    ></div>
    <aside aria-label="Drawer" class={APP_SHELL_PARTS.drawer}>
      {@render drawer()}
    </aside>
  {/if}
</div>
