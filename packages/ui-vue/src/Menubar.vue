<script setup lang="ts">
// The menus of an application, side by side. The bar is one stop of the Tab key; the arrow keys
// move across the names and, in an open menu, to the neighboring one. While a menu is open the
// pointer opens the one whose name it is over. An item with `items` opens them in a menu beside its
// row.
import { space } from "@acme/tokens";
import {
  clickMenubarName,
  enterMenubarName,
  highlightedSubmenuRow,
  leaveEscapeToFields,
  MENUBAR_PARTS,
  type MenubarBaseProps,
  type MenubarMenu,
  menubarMenuId,
  menubarTabStop,
  moveMenubarMenu,
  moveMenubarName,
  openMenubarMenu,
  pressMenubarName,
  readCssPx,
  rootPart,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, ref, useId, useTemplateRef } from "vue";
import { useDirection } from "./direction.ts";
import MenubarRows from "./MenubarRows.vue";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { TriggerScope } from "./trigger.ts";

export type { MenubarItem, MenubarMenu } from "@acme/ui-core";
export type MenubarProps = MenubarBaseProps;

const { label, menus } = defineProps<MenubarProps>();
const emit = defineEmits<{
  /** The id of the item that is chosen. */
  select: [id: string];
}>();

const id = useId();
const root = useTemplateRef<HTMLDivElement>("root");
const dir = useDirection(root);
const service = useMachine(
  menu.machine,
  computed((): menu.Props => ({
    id,
    dir: dir.value,
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onSelect: (details) => emit("select", details.value),
    dismissable: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  })),
);
const api = computed(() => menu.connect(service, normalizeProps));
const focused = ref<string>();
const tabStop = computed(() => menubarTabStop(menus, focused.value));
const opened = computed(() => openMenubarMenu(menus, api.value.triggerValue));
const popup = useTemplateRef<HTMLDivElement>("popup");
const present = usePresence(
  () => api.value.open,
  () => [popup.value],
);

// Whether the last press on a name opened its menu, which its click must then leave open.
let pressOpened = false;
const nameProps = (each: MenubarMenu) => {
  return mergeProps(api.value.getTriggerProps({ value: each.id }), {
    onFocus: () => (focused.value = each.id),
    onPointerenter: (event: PointerEvent) => enterMenubarName(event, api.value, each),
    onPointerdown: (event: PointerEvent) => {
      pressOpened = pressMenubarName(event, api.value, each);
    },
    onClick: (event: MouseEvent) => {
      clickMenubarName(event, api.value, each, pressOpened);
      pressOpened = false;
    },
    onKeydown: (event: KeyboardEvent) => moveMenubarName(event),
  });
};
const content = computed(() =>
  mergeProps(api.value.getContentProps(), {
    "aria-activedescendant": highlightedSubmenuRow(id, opened.value, api.value.highlightedValue),
    // This handler runs before Zag's.
    onKeydown: (event: KeyboardEvent) => moveMenubarMenu(event, api.value, menus, id),
  }),
);
const bar = computed(() => ({ id, menus, service }));
</script>

<template>
  <div ref="root" role="menubar" :aria-label="label" :class="rootPart('Menubar')">
    <button
      v-for="each in menus"
      :key="each.id"
      v-bind="nameProps(each)"
      type="button"
      role="menuitem"
      :tabindex="each.id === tabStop ? 0 : -1"
      :class="MENUBAR_PARTS.trigger"
    >
      {{ each.label }}
    </button>
    <Portal v-if="present && opened">
      <!-- Nothing inside opens an overlay from a control outside it. -->
      <TriggerScope :trigger="null">
        <div v-bind="api.getPositionerProps()" :class="MENUBAR_PARTS.positioner">
          <!-- Shown through its exit animation; Zag would hide it as it closes. -->
          <div v-bind="content" ref="popup" :hidden="false" :class="MENUBAR_PARTS.popup">
            <div v-bind="api.getListProps()" :class="MENUBAR_PARTS.list">
              <!-- The rows of another menu are others, whatever their ids. -->
              <MenubarRows
                :id="menubarMenuId(id, opened)"
                :key="opened.id"
                :items="opened.items"
                :service="service"
                :bar="bar"
              />
            </div>
          </div>
        </div>
      </TriggerScope>
    </Portal>
  </div>
</template>
