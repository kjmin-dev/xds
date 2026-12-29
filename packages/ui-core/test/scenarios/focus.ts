import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

/** A field, a button and a checkbox that say when they take and lose the focus. */
export function focus(): Screen {
  const { ui, el, screen } = builder<{ events: string }>();
  const log = (event: string) => (state: { events: string }) => ({
    events: state.events ? `${state.events}, ${event}` : event,
  });
  return screen({ events: "" }, [
    ui.TextField({
      label: "Name",
      defaultValue: "",
      onFocus: log("name focus"),
      onBlur: log("name blur"),
    }),
    ui.TextField({ label: "Reference", value: "XDS-7", readOnly: true, onChange: keep }),
    ui.Button({ onFocus: log("button focus"), onBlur: log("button blur") }, "Continue"),
    ui.Checkbox({ label: "Agree", onFocus: log("checkbox focus") }),
    el("p", {}, (state) => state.events),
    ui.SearchField({ label: "Query", value: "Ada", readOnly: true, onChange: log("query") }),
  ]);
}
