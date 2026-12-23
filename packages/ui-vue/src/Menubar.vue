<script setup lang="ts">
// The menus of an application, side by side. The bar is one stop of the Tab key; the arrow keys
// move across the names and, in an open menu, to the neighboring one. While a menu is open the
// pointer opens the one whose name it is over.
import { space } from "@acme/tokens";
import {
  createItemPropsCache,
  clickMenubarName,
  enterMenubarName,
  leaveEscapeToFields,
  MENUBAR_PARTS,
  type MenubarBaseProps,
  type MenubarItem,
  type MenubarMenu,
  menubarItemClass,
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
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { type TriggerProps, TriggerScope } from "./trigger.ts";

export type { MenubarItem, MenubarMenu } from "@acme/ui-core";
export type MenubarProps = MenubarBaseProps;

const { label, menus } = defineProps<MenubarProps>();
const emit = defineEmits<{
  /** The id of the item that is chosen. */
  select: [id: string];
}>();

const id = useId();
const service = useMachine(
  menu.machine,
  computed((): menu.Props => ({
    id,
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onSelect: (details) => emit("select", details.value),
    onEscapeKeyDown: leaveEscapeToFields,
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
  // Zag's handler for a press is left out: it keeps the press from focusing the name, and the
  // focus that comes back to it as the menu closes would then show the keyboard's ring.
  const { onPointerdown: _onPointerdown, ...trigger } = api.value.getTriggerProps({
    value: each.id,
  }) as TriggerProps;
  return mergeProps(trigger, {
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
    // This handler runs before Zag's.
    onKeydown: (event: KeyboardEvent) => moveMenubarMenu(event, api.value, menus),
  }),
);
const keep = createItemPropsCache();
const itemProps = (of: MenubarMenu, item: MenubarItem) =>
  keep(`${of.id}:${item.id}`, api.value.getItemProps({ value: item.id, disabled: item.disabled }));
</script>

<template>
  <div role="menubar" :aria-label="label" :class="rootPart('Menubar')">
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
            <template v-for="item in opened.items" :key="`${opened.id}:${item.id}`">
              <div
                v-if="item.separator"
                v-bind="api.getSeparatorProps()"
                :class="MENUBAR_PARTS.separator"
              />
              <div v-else v-bind="itemProps(opened, item)" :class="menubarItemClass(item.danger)">
                <span :class="MENUBAR_PARTS.itemLabel">{{ item.label }}</span>
                <kbd v-if="item.shortcut" :class="MENUBAR_PARTS.shortcut">{{ item.shortcut }}</kbd>
              </div>
            </template>
          </div>
        </div>
      </TriggerScope>
    </Portal>
  </div>
</template>
