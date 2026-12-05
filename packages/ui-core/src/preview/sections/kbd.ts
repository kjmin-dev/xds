import { row, ui } from "../kit.ts";
export const kbd = () => [row("shortcut", ui.Kbd({ label: "Ctrl" }), ui.Kbd({ label: "K" }))];
