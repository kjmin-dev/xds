import { submenuMachine, submenuProps } from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { normalizeProps, useMachine } from "@zag-js/svelte";
import { onMount } from "svelte";

/** A submenu: its id and name, the machine of the menu its row is in, and what a choice in it does. */
export type SubmenuOptions = {
  id: string;
  label: string;
  parent: menu.Service;
  onSelect: (details: menu.SelectionDetails) => void;
};

/**
 * The machine of the menu that a row of a Menu or a Menubar opens beside it. Call it while the
 * component is set up.
 */
export function createSubmenu(options: () => SubmenuOptions): menu.Service {
  const service = useMachine(submenuMachine, () => {
    const { onSelect, ...submenu } = options();
    return { ...submenuProps(submenu), onSelect };
  });
  const { parent } = options();
  onMount(() => {
    const above = menu.connect(parent, normalizeProps);
    above.setChild(service);
    menu.connect(service, normalizeProps).setParent(parent);
    return () => above.removeChild(service);
  });
  return service;
}
