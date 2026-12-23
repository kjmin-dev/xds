import { builder, type Screen } from "../../src/preview/model.ts";
import { DUE } from "./date-picker.ts";
import { keep } from "./keep.ts";

// A component names its own parts with the labels of the closest Labels around it, merged with
// the outer ones; a label the screen gives the component itself wins.
export function labels(): Screen {
  const { ui, bind, screen } = builder<{ query: string }>();
  return screen({ query: "shoes" }, [
    ui.Labels(
      {
        value: { dismiss: "닫기", clear: "지우기", previousMonth: "이전 달", nextMonth: "다음 달" },
      },
      ui.Banner({ onDismiss: keep }, "Saved"),
      ui.SearchField({ label: "Search", ...bind("query") }),
      ui.DatePicker({ label: "Day", value: DUE.value, onChange: keep }),
      ui.Labels(
        { value: { dismiss: "숨기기" } },
        ui.Banner({ onDismiss: keep }, "Nested"),
        ui.Banner({ onDismiss: keep, dismissLabel: "Own" }, "Own"),
      ),
    ),
    ui.Labels(
      { locale: "ko-KR" },
      ui.Banner({ onDismiss: keep }, "Korean preset"),
      ui.DateTimePicker({ label: "출시", value: "2026-03-12T14:30" }),
      ui.StatCard({ label: "방문", value: "120", sparkline: [1, 3, 2] }),
      ui.Menu({
        label: "보기",
        trigger: ui.Button({}, "보기"),
        items: [
          { label: "목록", onSelect: keep, selected: true },
          { label: "표", onSelect: keep },
        ],
      }),
    ),
    ui.Labels(
      { locale: "ar-SA", value: { dismiss: "إخفاء" } },
      ui.Banner({ onDismiss: keep }, "Arabic override"),
    ),
    ui.Labels(
      { locale: "ar-SA", applyDirection: true },
      ui.Banner({ onDismiss: keep }, "Arabic RTL"),
    ),
    ui.Banner({ onDismiss: keep }, "Outside"),
  ]);
}
