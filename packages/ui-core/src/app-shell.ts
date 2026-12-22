export type AppShellBaseProps = {
  title?: string;
  drawerOpen?: boolean;
};

export const APP_SHELL_PARTS = {
  root: "acme-app-shell",
  header: "acme-app-shell__header",
  title: "acme-app-shell__title",
  body: "acme-app-shell__body",
  sidebar: "acme-app-shell__sidebar",
  rail: "acme-app-shell__rail",
  main: "acme-app-shell__main",
  tabBar: "acme-app-shell__tab-bar",
  drawerBackdrop: "acme-app-shell__drawer-backdrop",
  drawer: "acme-app-shell__drawer",
} as const;
