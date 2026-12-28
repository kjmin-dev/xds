import { builder, type Screen } from "../../src/preview/model.ts";
import { KEPT } from "./controlled.ts";
import { keep } from "./keep.ts";
import { DELIVERY, SIZES } from "./radio-group.ts";
import { PLANS } from "./select.ts";
import { PAGES } from "./tabs.ts";

/**
 * The controls given no value: each keeps its own, from its default, and still reports each
 * change, which the screen shows. A form's reset puts the native ones back to their defaults.
 */
export function uncontrolled(): Screen {
  const { ui, el, screen } = builder<{ changed: string }>();
  const report = (name: string) => (_: unknown, value: unknown) => ({
    changed: `${name}: ${String(value)}`,
  });
  return screen({ changed: "" }, [
    el(
      "form",
      {},
      ui.TextField({ label: "Title", defaultValue: KEPT, onChange: report("Title") }),
      ui.SearchField({ label: "Find", defaultValue: "maps" }),
      ui.Checkbox({ label: "Subscribe", defaultChecked: true, onChange: report("Subscribe") }),
      ui.Switch({ label: "Dark mode" }),
      ui.RadioGroup({
        label: "Delivery",
        options: DELIVERY,
        defaultValue: "express",
        onChange: report("Delivery"),
      }),
      ui.SegmentedControl({ "aria-label": "Size", options: SIZES, defaultValue: "m" }),
      ui.Tabs({ label: "Workspace pages", items: PAGES, defaultValue: "activity" }),
      ui.Select({
        label: "Plan",
        options: PLANS,
        defaultValue: "team",
        name: "plan",
        onChange: report("Plan"),
      }),
      ui.Slider({ label: "Volume", defaultValue: 30, showValue: true }),
      ui.TagInput({ label: "Topics", defaultValues: ["news"], name: "topics" }),
      ui.DateTimePicker({ label: "Launch", defaultValue: "2026-03-10T09:30", name: "launch" }),
      // Given, even as `undefined`: controlled, and nothing chosen however it is pressed.
      ui.RadioGroup({ label: "Fit", options: SIZES, value: undefined, onChange: keep }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
    el("p", {}, (state) => state.changed),
  ]);
}
