import { submenuMachine, submenuProps } from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { onSettled } from "solid-js";

/** A submenu: its id and name, the machine of the menu its row is in, and what a choice in it does. */
export type SubmenuOptions = {
  readonly id: string;
  readonly label: string;
  readonly parent: menu.Service;
  onSelect(details: menu.SelectionDetails): void;
};

/** The machine of the menu that a row of a Menu or a Menubar opens beside it. */
export function createSubmenu(options: SubmenuOptions): menu.Service {
  const { parent } = options;
  const service = useMachine(submenuMachine, () => ({
    ...submenuProps({ id: options.id, label: options.label, parent }),
    onSelect: (details: menu.SelectionDetails) => options.onSelect(details),
  }));
  onSettled(() => {
    const above = menu.connect(parent, normalizeProps);
    above.setChild(service);
    menu.connect(service, normalizeProps).setParent(parent);
    return () => above.removeChild(service);
  });
  return service;
}
