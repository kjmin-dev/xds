import { builder } from "../../src/preview/model.ts";

type State = { copied: string };
const { ui, el, screen } = builder<State>();

export function copyButton() {
  return screen(
    { copied: "" },
    el(
      "div",
      {},
      ui.CopyButton({
        value: "xds-token-123",
        label: "Copy token",
        copiedLabel: "Token copied",
        copiedDuration: 600,
        onCopy: (_, value) => ({ copied: `Copied: ${value}` }),
      }),
      ui.Text({}, (s) => s.copied),
    ),
  );
}
