import { builder } from "../../src/preview/model.ts";

type State = { tags: readonly string[] };
const { ui, el, screen } = builder<State>();

export function tagInput() {
  return screen(
    { tags: ["alpha"] },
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
    ),
  );
}
