import { el, ui } from "../kit.ts";

export const tagInput = () => [
  el(
    "div",
    { class: "flex flex-col gap-3 max-w-md" },
    ui.TagInput({
      label: "Reviewers",
      values: (s) => s.tags,
      suggestions: ["design-systems", "accessibility", "ios", "android", "web"],
      placeholder: "Add a tag...",
      onValuesChange: (_, values) => ({ tags: values }),
    }),
  ),
];
