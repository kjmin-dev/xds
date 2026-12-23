import { CommandPalette } from "@acme/ui";
import { report, type View } from "./helpers.tsx";

export const view: View<"CommandPalette"> = ({ props }) => (
  <CommandPalette
    open={props.open ?? false}
    onOpenChange={props.setOpen}
    label={props.label ?? "Command palette"}
    placeholder={props.placeholder}
    empty={props.empty}
    shortcut={props.shortcut}
    commands={(props.commands ?? []).map((cmd, index) => ({
      id: cmd.id ?? String(index),
      label: cmd.label ?? "",
      description: cmd.description,
      group: cmd.group,
      shortcut: cmd.shortcut,
      disabled: cmd.disabled,
    }))}
    onSelect={(id) => {
      props.setOpen(false);
      report(props.setChosenId, props.onSelect)(id);
    }}
  />
);
