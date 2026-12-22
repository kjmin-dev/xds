<script setup lang="ts">
import { MENUBAR_PARTS, type MenubarBaseProps, rootPart } from "@acme/ui-core";
import { onBeforeUnmount, ref, useTemplateRef, watch } from "vue";

export type { MenubarItem, MenubarMenu } from "@acme/ui-core";
export type MenubarProps = MenubarBaseProps;

const props = defineProps<MenubarProps>();
const emit = defineEmits<{
  select: [id: string];
}>();

const openMenuId = ref<string | null>(null);
const rootEl = useTemplateRef<HTMLDivElement>("rootEl");

const onPointerDown = (event: PointerEvent) => {
  if (!rootEl.value?.contains(event.target as Node)) {
    openMenuId.value = null;
  }
};

const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    event.preventDefault();
    openMenuId.value = null;
  }
};

watch(openMenuId, (current) => {
  if (current) {
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
  } else {
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("keydown", onKeyDown);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", onPointerDown);
  window.removeEventListener("keydown", onKeyDown);
});

const handleTriggerKeyDown = (event: KeyboardEvent, index: number) => {
  if (props.menus.length === 0) return;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + delta + props.menus.length) % props.menus.length;
    const nextMenu = props.menus[nextIndex];
    const triggers = rootEl.value?.querySelectorAll<HTMLButtonElement>(
      `[data-menubar-trigger="true"]`,
    );
    triggers?.[nextIndex]?.focus();
    if (openMenuId.value !== null && nextMenu) {
      openMenuId.value = nextMenu.id;
    }
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    const menu = props.menus[index];
    if (menu) openMenuId.value = menu.id;
  } else if (event.key === "Escape") {
    event.preventDefault();
    openMenuId.value = null;
  }
};

const selectItem = (id: string, disabled?: boolean) => {
  if (disabled) return;
  emit("select", id);
  openMenuId.value = null;
};
</script>

<template>
  <div ref="rootEl" role="menubar" :aria-label="label" :class="rootPart('Menubar')">
    <div v-for="(menu, index) in menus" :key="menu.id" :class="MENUBAR_PARTS.menuWrap">
      <button
        type="button"
        role="menuitem"
        data-menubar-trigger="true"
        aria-haspopup="menu"
        :aria-expanded="openMenuId === menu.id"
        :class="MENUBAR_PARTS.trigger"
        @click="openMenuId = openMenuId === menu.id ? null : menu.id"
        @mouseenter="openMenuId !== null && openMenuId !== menu.id && (openMenuId = menu.id)"
        @keydown="handleTriggerKeyDown($event, index)"
      >
        {{ menu.label }}
      </button>
      <div
        v-if="openMenuId === menu.id"
        role="menu"
        :aria-label="menu.label"
        :class="MENUBAR_PARTS.popup"
      >
        <template v-for="item in menu.items" :key="item.id">
          <hr v-if="item.separator" :class="MENUBAR_PARTS.separator" />
          <button
            v-else
            type="button"
            role="menuitem"
            :disabled="item.disabled"
            :data-danger="item.danger ? 'true' : undefined"
            :class="MENUBAR_PARTS.item"
            @click="selectItem(item.id, item.disabled)"
          >
            <span :class="MENUBAR_PARTS.itemLabel">{{ item.label }}</span>
            <span v-if="item.shortcut" :class="MENUBAR_PARTS.shortcut">{{ item.shortcut }}</span>
          </button>
        </template>
      </div>
    </div>
  </div>
</template>
