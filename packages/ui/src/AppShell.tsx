import {
  APP_SHELL_PARTS,
  type AppShellBaseProps,
  type AppShellSizeClass,
  type AppShellSlots,
  appShellDrawer,
  appShellNavigation,
  classes,
  rootAttributes,
  rootPart,
  watchAppShellSize,
} from "@acme/ui-core";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Drawer } from "./Drawer.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type { AppShellSizeClass } from "@acme/ui-core";

export type AppShellProps = AppShellBaseProps &
  RootProps & {
    topBar?: ReactNode;
    /** Beside the content of an expanded shell. */
    sidebar?: ReactNode;
    /** Beside the content of a medium shell. */
    navigationRail?: ReactNode;
    /** Under the content of a compact shell. */
    tabBar?: ReactNode;
    /**
     * What the drawer over the shell holds. A compact shell without this and without a `tabBar`
     * has its `sidebar` there.
     */
    drawer?: ReactNode;
    /** The content. It keeps its state as the shell changes its size class. */
    children: ReactNode;
    /** Called as the drawer is dismissed. Set `drawerOpen` in it. */
    onDrawerOpenChange?: (open: boolean) => void;
    /** Called with the size class the shell first has, and each it changes to. */
    onSizeClassChange?: (sizeClass: AppShellSizeClass) => void;
  };

/**
 * The frame of an app: a bar over its content, and the navigation that suits the shell's own
 * width, under the content of a narrow one and beside it in a wide one. The drawer is a modal
 * Drawer from the start edge.
 */
export function AppShell(props: AppShellProps) {
  const {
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
    className,
    style,
  } = props;
  const labels = useLabels();
  const root = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<AppShellSizeClass>();
  const auto = sizeClass === "auto";
  // Before the first frame is painted, so that no other size class is seen first.
  useLayoutEffect(
    () => (auto && root.current ? watchAppShellSize(root.current, setMeasured) : undefined),
    [auto],
  );
  const current = sizeClass === "auto" ? measured : sizeClass;
  const report = useEffectEvent((next: AppShellSizeClass) => onSizeClassChange?.(next));
  useEffect(() => {
    if (current) report(current);
  }, [current]);

  const given: AppShellSlots = {
    sidebar: Boolean(sidebar),
    navigationRail: Boolean(navigationRail),
    tabBar: Boolean(tabBar),
    drawer: Boolean(drawer),
  };
  const shown = appShellNavigation(given);
  const held = appShellDrawer(current, given);

  return (
    <div
      {...rootAttributes(props)}
      ref={root}
      className={classes(rootPart("AppShell"), className)}
      style={style}
      data-size-class={sizeClass}
    >
      {(topBar || title) && (
        <header className={APP_SHELL_PARTS.header}>
          {title && <h1 className={APP_SHELL_PARTS.title}>{title}</h1>}
          {topBar}
        </header>
      )}
      <div className={APP_SHELL_PARTS.body}>
        {navigationRail && (
          <nav
            aria-label={labels.navigation}
            className={APP_SHELL_PARTS.rail}
            data-shown={shown.navigationRail}
          >
            {navigationRail}
          </nav>
        )}
        {sidebar && held !== "sidebar" && (
          <nav
            aria-label={labels.navigation}
            className={APP_SHELL_PARTS.sidebar}
            data-shown={shown.sidebar}
          >
            {sidebar}
          </nav>
        )}
        <main className={APP_SHELL_PARTS.main}>{children}</main>
      </div>
      {tabBar && (
        <nav
          aria-label={labels.navigation}
          className={APP_SHELL_PARTS.tabBar}
          data-shown={shown.tabBar}
        >
          {tabBar}
        </nav>
      )}
      <Drawer
        open={drawerOpen && held !== undefined}
        side="start"
        title={labels.navigation}
        onClose={() => onDrawerOpenChange?.(false)}
      >
        {held === "sidebar" ? sidebar : drawer}
      </Drawer>
    </div>
  );
}
