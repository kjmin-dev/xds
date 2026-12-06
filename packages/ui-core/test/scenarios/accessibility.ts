import { bookmark, trash } from "@acme/tokens/icons";
import { builder, type Screen } from "../../src/preview/model.ts";
import { keep } from "./keep.ts";

export function accessibility(): Screen {
  const { ui, screen } = builder<{
    pressed: boolean;
    saved: number;
    dialogOpen: boolean;
    toastOpen: boolean;
  }>();
  return screen({ pressed: false, saved: 0, dialogOpen: false, toastOpen: false }, [
    ui.Button(
      {
        loading: true,
        onPress: (state) => ({ saved: state.saved + 1 }),
      },
      "Saving",
    ),
    ui.IconButton({
      icon: bookmark,
      label: "Bookmark",
      selected: (state) => state.pressed,
      onPress: (state) => ({ pressed: !state.pressed }),
    }),
    ui.IconButton({
      icon: trash,
      label: "Deleting",
      loading: true,
      onPress: (state) => ({ saved: state.saved + 1 }),
    }),
    ui.TextField({
      label: "Email",
      value: "not-an-email",
      onChange: keep,
      error: "Enter a valid email address.",
    }),
    ui.TextField({
      label: "Workspace",
      value: "Acme",
      onChange: keep,
      description: "Shown to everyone on your team.",
    }),
    ui.Banner({ tone: "danger", title: "Offline" }, "Changes cannot sync right now."),
    ui.Banner({ tone: "info", title: "Ready" }, "Everything is up to date."),
    ui.SegmentedControl({
      "aria-label": "View",
      options: [
        { value: "list", label: "List" },
        { value: "board", label: "Board" },
      ],
      defaultValue: "list",
    }),
    ui.Button({ onPress: () => ({ dialogOpen: true, toastOpen: true }) }, "Open confirmation"),
    ui.Dialog({
      open: (state) => state.dialogOpen,
      onClose: () => ({ dialogOpen: false }),
      title: "Confirm action",
      description: "Toast announcements stay reachable while this dialog is open.",
      actions: [ui.Button({ onPress: () => ({ dialogOpen: false }) }, "Close")],
    }),
    ui.Toast({
      open: (state) => state.toastOpen,
      onClose: () => ({ toastOpen: false }),
      message: "Background sync finished.",
      duration: 0,
    }),
  ]);
}
