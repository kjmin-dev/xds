import { builder, type Screen } from "../../src/preview/model.ts";

/** Three shells: one that goes by its own width, one without a tab bar, one of a given size. */
export function appShell(): Screen {
  const { ui, el, screen } = builder<{ open: boolean; narrowOpen: boolean; sizes: string }>();
  return screen({ open: false, narrowOpen: false, sizes: "" }, [
    el(
      "div",
      { id: "frame", style: { width: "500px" } },
      ui.AppShell(
        {
          title: "Studio",
          topBar: ui.Button({ onPress: () => ({ open: true }) }, "Open the drawer"),
          sidebar: ui.Button({}, "Sidebar place"),
          navigationRail: ui.Button({}, "Rail place"),
          tabBar: ui.Button({}, "Tab place"),
          drawer: ui.Button({}, "Drawer place"),
          drawerOpen: (state) => state.open,
          onDrawerOpenChange: (_, open) => ({ open }),
          // The first report comes twice where React runs an effect twice to test it.
          onSizeClassChange: ({ sizes }, size) => ({
            sizes: sizes.endsWith(size) ? sizes : `${sizes} ${size}`.trim(),
          }),
        },
        ui.TextField({ label: "Note" }),
      ),
    ),
    el("output", { "aria-label": "Sizes" }, (state) => state.sizes),
    el(
      "div",
      { id: "narrow", style: { width: "300px" } },
      ui.AppShell(
        {
          topBar: ui.Button({ onPress: () => ({ narrowOpen: true }) }, "Open the places"),
          sidebar: ui.Button({}, "All places"),
          drawerOpen: (state) => state.narrowOpen,
          onDrawerOpenChange: (_, narrowOpen) => ({ narrowOpen }),
        },
        "Narrow",
      ),
    ),
    el(
      "div",
      { style: { width: "300px" } },
      ui.AppShell(
        {
          sizeClass: "expanded",
          sidebar: ui.Button({}, "Given place"),
          tabBar: ui.Button({}, "Given tab"),
        },
        "Given",
      ),
    ),
  ]);
}
