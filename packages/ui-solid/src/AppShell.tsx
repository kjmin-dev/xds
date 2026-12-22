import {
  APP_SHELL_PARTS,
  type AppShellBaseProps,
  type AppShellSizeClass,
  type AppShellSlots,
  appShellDrawer,
  appShellNavigation,
  classes,
  rootPart,
  watchAppShellSize,
} from "@acme/ui-core";
import { children, createEffect, createMemo, createSignal, type Element, Show } from "solid-js";
import { Drawer } from "./Drawer.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { AppShellSizeClass } from "@acme/ui-core";

export type AppShellProps = AppShellBaseProps &
  RootProps & {
    topBar?: Element;
    /** Beside the content of an expanded shell. */
    sidebar?: Element;
    /** Beside the content of a medium shell. */
    navigationRail?: Element;
    /** Under the content of a compact shell. */
    tabBar?: Element;
    /**
     * What the drawer over the shell holds. A compact shell without this and without a `tabBar`
     * has its `sidebar` there.
     */
    drawer?: Element;
    /** The content. It keeps its state as the shell changes its size class. */
    children: Element;
    /** Called as the drawer is dismissed. Set `drawerOpen` in it. */
    onDrawerOpenChange?: (open: boolean) => void;
    /** Called with the size class the shell first has, and each it changes to. */
    onSizeClassChange?: (sizeClass: AppShellSizeClass) => void;
  };

const ROOT = rootPart("AppShell");

/**
 * The frame of an app: a bar over its content, and the navigation that suits the shell's own
 * width, under the content of a narrow one and beside it in a wide one. The drawer is a modal
 * Drawer from the start edge.
 */
export function AppShell(props: AppShellProps) {
  const labels = useLabels();
  // Read once: each read of a JSX prop creates its nodes again.
  const topBar = children(() => props.topBar);
  const sidebar = children(() => props.sidebar);
  const navigationRail = children(() => props.navigationRail);
  const tabBar = children(() => props.tabBar);
  const drawer = children(() => props.drawer);
  const [root, setRoot] = createSignal<HTMLDivElement>();
  const [measured, setMeasured] = createSignal<AppShellSizeClass>();
  const sizeClass = () => props.sizeClass ?? "auto";
  const current = createMemo(() => {
    const given = sizeClass();
    return given === "auto" ? measured() : given;
  });
  createEffect(
    () => [root(), sizeClass() === "auto"] as const,
    ([shell, auto]) => (shell && auto ? watchAppShellSize(shell, setMeasured) : undefined),
  );
  createEffect(current, (next) => {
    if (next) props.onSizeClassChange?.(next);
  });

  const given = createMemo((): AppShellSlots => ({
    sidebar: Boolean(sidebar()),
    navigationRail: Boolean(navigationRail()),
    tabBar: Boolean(tabBar()),
    drawer: Boolean(drawer()),
  }));
  const shown = createMemo(() => appShellNavigation(given()));
  const held = createMemo(() => appShellDrawer(current(), given()));

  return (
    <div
      {...rootAttributes(props)}
      ref={setRoot}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-size-class={sizeClass()}
    >
      <Show when={topBar() || props.title}>
        <header class={APP_SHELL_PARTS.header}>
          <Show when={props.title}>
            {(title) => <h1 class={APP_SHELL_PARTS.title}>{title()}</h1>}
          </Show>
          {topBar()}
        </header>
      </Show>
      <div class={APP_SHELL_PARTS.body}>
        <Show when={given().navigationRail}>
          <nav
            aria-label={labels().navigation}
            class={APP_SHELL_PARTS.rail}
            data-shown={shown().navigationRail}
          >
            {navigationRail()}
          </nav>
        </Show>
        <Show when={given().sidebar && held() !== "sidebar"}>
          <nav
            aria-label={labels().navigation}
            class={APP_SHELL_PARTS.sidebar}
            data-shown={shown().sidebar}
          >
            {sidebar()}
          </nav>
        </Show>
        <main class={APP_SHELL_PARTS.main}>{props.children}</main>
      </div>
      <Show when={given().tabBar}>
        <nav
          aria-label={labels().navigation}
          class={APP_SHELL_PARTS.tabBar}
          data-shown={shown().tabBar}
        >
          {tabBar()}
        </nav>
      </Show>
      <Drawer
        open={Boolean(props.drawerOpen) && held() !== undefined}
        side="start"
        title={labels().navigation}
        onClose={() => props.onDrawerOpenChange?.(false)}
      >
        {held() === "sidebar" ? sidebar() : drawer()}
      </Drawer>
    </div>
  );
}
