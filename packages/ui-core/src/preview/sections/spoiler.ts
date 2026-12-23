import { el, ui } from "../kit.ts";

const LICENSE =
  "Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and sell copies of it, and to permit persons to whom the Software is furnished to do so.";

export const spoiler = () => [
  el(
    "div",
    { class: "grid max-w-2xl gap-6 sm:grid-cols-2" },
    ui.Spoiler({ label: "License", maxLines: 2 }, ui.Text({ variant: "body" }, LICENSE)),
    ui.Spoiler(
      { label: "License, expanded", maxLines: 2, defaultExpanded: true },
      ui.Text({ variant: "body" }, LICENSE),
    ),
    ui.Spoiler(
      { label: "A short note" },
      ui.Text({ variant: "body" }, "This fits, so there is nothing to show more of."),
    ),
  ),
];
