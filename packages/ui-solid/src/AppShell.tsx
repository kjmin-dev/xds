import { APP_SHELL_PARTS, type AppShellBaseProps, classes, rootPart } from "@acme/ui-core";
import { createEffect, type Element, onCleanup, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type AppShellProps = AppShellBaseProps &
  RootProps & {
    topBar?: Element;
    sidebar?: Element;
    navigationRail?: Element;
    tabBar?: Element;
    drawer?: Element;
    children: Element;
    onDrawerOpenChange?: (open: boolean) => void;
  };

const ROOT = rootPart("AppShell");

export function AppShell(props: AppShellProps) {
  const drawerOpen = () => Boolean(props.drawerOpen);

  createEffect(
    () => [drawerOpen(), Boolean(props.drawer)] as const,
    ([isOpen, hasDrawer]) => {
      if (!isOpen || !hasDrawer) return;
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          props.onDrawerOpenChange?.(false);
        }
      };
      window.addEventListener("keydown", onKeyDown);
      onCleanup(() => window.removeEventListener("keydown", onKeyDown));
    },
  );

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-drawer-open={drawerOpen() ? "true" : "false"}
    >
      <Show when={props.topBar || props.title}>
        <header class={APP_SHELL_PARTS.header}>
          <Show when={props.title}>
            {(title) => <h1 class={APP_SHELL_PARTS.title}>{title()}</h1>}
          </Show>
          {props.topBar}
        </header>
      </Show>
      <div class={APP_SHELL_PARTS.body}>
        <Show when={props.navigationRail}>
          <nav aria-label="Navigation rail" class={APP_SHELL_PARTS.rail}>
            {props.navigationRail}
          </nav>
        </Show>
        <Show when={props.sidebar}>
          <nav aria-label="Sidebar" class={APP_SHELL_PARTS.sidebar}>
            {props.sidebar}
          </nav>
        </Show>
        <main class={APP_SHELL_PARTS.main}>{props.children}</main>
      </div>
      <Show when={props.tabBar}>
        <nav aria-label="Tab bar" class={APP_SHELL_PARTS.tabBar}>
          {props.tabBar}
        </nav>
      </Show>
      <Show when={props.drawer && drawerOpen()}>
        <div
          class={APP_SHELL_PARTS.drawerBackdrop}
          aria-hidden="true"
          onClick={() => props.onDrawerOpenChange?.(false)}
        />
        <aside aria-label="Drawer" class={APP_SHELL_PARTS.drawer}>
          {props.drawer}
        </aside>
      </Show>
    </div>
  );
}
