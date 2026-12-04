import { row, ui } from "../kit.ts";

// Shown after the type styles, since a link takes the type of the text around it.
export const links = () => [
  row("link", ui.Link({ href: "#buttons" }, "Go to the buttons")),
  row("external", ui.Link({ href: "https://example.com", external: true }, "example.com")),
  row("disabled", ui.Link({ href: "#buttons", disabled: true }, "Not available yet")),
  row(
    "in text",
    ui.Text(
      { class: "min-w-0 flex-1" },
      "By signing up you agree to the ",
      // Without an address: the app shows the terms itself.
      ui.Link({ onPress: () => ({ linked: "Opened the terms." }) }, "terms of service"),
      " and the ",
      ui.Link({ href: "https://example.com/privacy", external: true }, "privacy policy"),
      ".",
    ),
  ),
  ui.Text({ variant: "detail", tone: "secondary" }, (state) => state.linked),
];
