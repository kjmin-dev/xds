import type { BannerTone } from "../../banner.ts";
import { keep, show, ui } from "../kit.ts";

const BANNER_TONES: BannerTone[] = ["info", "success", "warning", "danger"];

export const banners = () => [
  ...BANNER_TONES.map((tone) =>
    ui.Banner(
      { tone, title: tone },
      "Your changes are saved on this device. They sync when you are back online.",
    ),
  ),
  show(
    (state) => !state.dismissed,
    ui.Banner(
      {
        tone: "warning",
        title: "Your trial ends in three days",
        action: { label: "Choose a plan", onPress: keep },
        onDismiss: () => ({ dismissed: true }),
      },
      "After that the workspace becomes read-only until a plan is chosen.",
    ),
    ui.Button(
      { size: "sm", onPress: () => ({ dismissed: false }) },
      "Show the dismissed banner again",
    ),
  ),
  ui.Banner(
    { tone: "info", onDismiss: keep, dismissLabel: "Dismiss the update notice" },
    "A new version is available.",
  ),
  ui.Banner(
    { tone: "danger", action: { label: "Try again", onPress: keep } },
    "The report could not be sent.",
  ),
];
