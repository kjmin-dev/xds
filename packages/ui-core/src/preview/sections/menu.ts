import {
  chevronDown,
  copy,
  ellipsis,
  folder,
  info,
  layoutGrid,
  list,
  pencil,
  share2,
  trash,
} from "@acme/tokens/icons";
import { el, keep, row, ui } from "../kit.ts";

const chooses = (chosen: string) => () => ({ chosen });

export const menu = () => [
  row(
    "menu",
    el(
      "span",
      { class: "flex" },
      ui.Menu({
        label: "Report actions",
        trigger: ui.Button({ iconEnd: chevronDown }, "Actions"),
        items: [
          { label: "Rename", icon: pencil, onSelect: chooses("Rename") },
          { label: "Duplicate", icon: copy, onSelect: chooses("Duplicate") },
          { label: "Archive", icon: folder, onSelect: keep, disabled: true },
          {
            label: "Share",
            icon: share2,
            items: [
              { label: "Copy the link", onSelect: chooses("Copy the link") },
              "separator",
              {
                label: "Send to",
                items: [
                  { label: "The team", onSelect: chooses("The team") },
                  { label: "Everyone", onSelect: chooses("Everyone") },
                ],
              },
            ],
          },
          "separator",
          {
            label: "Comfortable",
            icon: list,
            selected: (state) => state.density === "comfortable",
            onSelect: () => ({ density: "comfortable" }),
          },
          {
            label: "Compact",
            icon: layoutGrid,
            selected: (state) => state.density === "compact",
            onSelect: () => ({ density: "compact" }),
          },
          "separator",
          { label: "Delete", icon: trash, danger: true, onSelect: chooses("Delete") },
        ],
      }),
    ),
    ui.Menu({
      label: "More actions",
      align: "end",
      trigger: ui.IconButton({ icon: ellipsis, label: "More actions", variant: "secondary" }),
      items: [
        { label: "Copy the link", onSelect: chooses("Copy the link") },
        { label: "Open in a new window", onSelect: chooses("Open in a new window") },
      ],
    }),
    ui.Menu({
      label: "File actions",
      triggerMode: "context",
      trigger: ui.Card({}, "Weekly report"),
      items: [{ label: "Rename", shortcut: "F2", onSelect: chooses("Rename") }],
    }),
    ui.Text(
      { variant: "detail", tone: "secondary", as: "span" },
      (state) => state.chosen,
      " Density: ",
      (state) => state.density,
      ".",
    ),
  ),
  row(
    "popover",
    ui.Popover(
      {
        title: "Share the report",
        trigger: ui.Button({ iconStart: share2 }, "Share"),
        open: (state) => state.sharing,
        onOpenChange: (_, open) => ({ sharing: open }),
      },
      ui.Text(
        { variant: "detail", tone: "secondary" },
        "Everyone with the link can read the report. No one can change it.",
      ),
      ui.Button(
        { variant: "primary", onPress: () => ({ sharing: false, chosen: "The link is copied." }) },
        "Copy the link",
      ),
    ),
    ui.Popover(
      {
        title: "Due dates",
        placement: "top",
        trigger: ui.IconButton({ icon: info, label: "About due dates", variant: "secondary" }),
      },
      ui.Text(
        { variant: "detail", tone: "secondary" },
        "A report is due at the end of the Friday it is for.",
      ),
    ),
  ),
];
