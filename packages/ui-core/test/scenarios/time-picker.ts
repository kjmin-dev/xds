import { builder, type Screen } from "../../src/preview/model.ts";

// A time picker bound to the app's state, between 8 AM and 8 PM every half hour, and one in a
// form that keeps its own. The times are shown in en-US whatever the browser's language is.
export function timePicker(): Screen {
  const { ui, el, bind, screen } = builder<{ reminder: string | undefined }>();
  return screen({ reminder: "09:30" }, [
    ui.TimePicker({
      label: "Reminder time",
      ...bind("reminder"),
      min: "08:00",
      max: "20:00",
      locale: "en-US",
    }),
    el("p", {}, "Time: ", (state) => state.reminder ?? "none"),
    el(
      "form",
      {},
      ui.TimePicker({
        label: "Wake-up time",
        defaultValue: "07:00",
        step: 15,
        name: "wake",
        locale: "en-US",
      }),
      ui.Button({ type: "reset" }, "Reset"),
    ),
  ]);
}
