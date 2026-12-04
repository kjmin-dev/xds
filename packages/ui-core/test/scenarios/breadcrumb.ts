import { builder, type Screen } from "../../src/preview/model.ts";

// A trail of three places: one with an address, one the app moves to itself, and the current one.
export function breadcrumb(): Screen {
  const { ui, el, screen } = builder<{ moved: number }>();
  return screen({ moved: 0 }, [
    ui.Breadcrumb({
      items: [
        { label: "Home", href: "#top" },
        { label: "Projects", onPress: (state: { moved: number }) => ({ moved: state.moved + 1 }) },
        { label: "Website redesign" },
      ],
    }),
    el("p", {}, "Moved: ", (state) => String(state.moved)),
  ]);
}
