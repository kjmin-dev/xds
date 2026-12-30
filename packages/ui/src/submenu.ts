import { submenuMachine, submenuProps } from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useLayoutEffect } from "react";

/** A submenu: its id and name, the machine of the menu its row is in, and what a choice in it does. */
export type SubmenuOptions = {
  id: string;
  label: string;
  parent: menu.Service;
  onSelect: (details: menu.SelectionDetails) => void;
};

/** The machine of the menu that a row of a Menu or a Menubar opens beside it. */
export function useSubmenu({ id, label, parent, onSelect }: SubmenuOptions): menu.Service {
  const service = useMachine(submenuMachine, { ...submenuProps({ id, label, parent }), onSelect });
  // Before the next frame, in which the menu above puts its highlight on a row by the machines it
  // knows.
  useLayoutEffect(() => {
    const above = menu.connect(parent, normalizeProps);
    above.setChild(service);
    menu.connect(service, normalizeProps).setParent(parent);
    return () => above.removeChild(service);
    // The service is made anew with each render, and each stands for the same machine.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [parent]);
  return service;
}
