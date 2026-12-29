import { submenuMachine, submenuProps } from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onBeforeUnmount, onMounted } from "vue";

/** A submenu: its id and name, the machine of the menu its row is in, and what a choice in it does. */
export type SubmenuOptions = {
  id: string;
  label: string;
  parent: menu.Service;
  onSelect: (details: menu.SelectionDetails) => void;
};

/** The machine of the menu that a row of a Menu or a Menubar opens beside it. */
export function useSubmenu(options: () => SubmenuOptions): menu.Service {
  const service = useMachine(
    submenuMachine,
    computed((): menu.Props => {
      const { onSelect, ...submenu } = options();
      return { ...submenuProps(submenu), onSelect };
    }),
  );
  const { parent } = options();
  onMounted(() => {
    menu.connect(parent, normalizeProps).setChild(service);
    menu.connect(service, normalizeProps).setParent(parent);
  });
  onBeforeUnmount(() => menu.connect(parent, normalizeProps).removeChild(service));
  return service;
}
