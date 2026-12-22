import {
  APP_SHELL_PARTS,
  type AppShellBaseProps,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type ReactNode, useEffect } from "react";
import type { RootProps } from "./root.ts";

export type AppShellProps = AppShellBaseProps &
  RootProps & {
    topBar?: ReactNode;
    sidebar?: ReactNode;
    navigationRail?: ReactNode;
    tabBar?: ReactNode;
    drawer?: ReactNode;
    children: ReactNode;
    onDrawerOpenChange?: (open: boolean) => void;
  };

/** Adaptive application shell composing top bar, sidebar or rail, main content, tab bar, and drawer. */
export function AppShell(props: AppShellProps) {
  const {
    title,
    topBar,
    sidebar,
    navigationRail,
    tabBar,
    drawer,
    drawerOpen = false,
    children,
    onDrawerOpenChange,
    className,
    style,
  } = props;

  useEffect(() => {
    if (!drawerOpen || !drawer) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onDrawerOpenChange?.(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen, drawer, onDrawerOpenChange]);

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("AppShell"), className)}
      style={style}
      data-drawer-open={drawerOpen ? "true" : "false"}
    >
      {(topBar || title) && (
        <header className={APP_SHELL_PARTS.header}>
          {title && <h1 className={APP_SHELL_PARTS.title}>{title}</h1>}
          {topBar}
        </header>
      )}
      <div className={APP_SHELL_PARTS.body}>
        {navigationRail && (
          <nav aria-label="Navigation rail" className={APP_SHELL_PARTS.rail}>
            {navigationRail}
          </nav>
        )}
        {sidebar && (
          <nav aria-label="Sidebar" className={APP_SHELL_PARTS.sidebar}>
            {sidebar}
          </nav>
        )}
        <main className={APP_SHELL_PARTS.main}>{children}</main>
      </div>
      {tabBar && (
        <nav aria-label="Tab bar" className={APP_SHELL_PARTS.tabBar}>
          {tabBar}
        </nav>
      )}
      {drawer && drawerOpen && (
        <>
          <div
            className={APP_SHELL_PARTS.drawerBackdrop}
            aria-hidden="true"
            onClick={() => onDrawerOpenChange?.(false)}
          />
          <aside aria-label="Drawer" className={APP_SHELL_PARTS.drawer}>
            {drawer}
          </aside>
        </>
      )}
    </div>
  );
}
