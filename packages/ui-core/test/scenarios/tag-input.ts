import { builder } from "../../src/preview/model.ts";

type State = { tags: readonly string[]; open: boolean };
const { ui, el, screen } = builder<State>();

export function tagInput() {
  return screen(
    { tags: ["alpha"], open: false },
    el(
      "div",
      {},
      ui.TagInput({
        label: "Tags",
        values: (s) => s.tags,
        suggestions: ["beta", "gamma"],
        onValuesChange: (_, values) => ({ tags: values }),
      }),
      ui.Text({}, (s) => `Count: ${s.tags.length}`),
      ui.TagInput({ label: "Owners", defaultValues: ["Ada"], maxTags: 2 }),
      ui.Button({ onPress: () => ({ open: true }) }, "Open dialog"),
      ui.Dialog(
        { open: (s) => s.open, onClose: () => ({ open: false }), title: "Topics" },
        ui.TagInput({ label: "In a dialog", suggestions: ["beta", "gamma"] }),
      ),
    ),
  );
}
