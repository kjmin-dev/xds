<script setup lang="ts" generic="Value extends string = string">
// The top-level places of an app used with a pointer: the counterpart of TabBar on touch. Each
// row is a compact list row; the current one is selected, its title heavier and its icon
// filled, so the place does not depend on the tint alone.
//
// It is navigation named by `label`, and the current row says it is the current page.
// Collapsed, the rows keep their names, and show them in a Tooltip under a pointer and on
// keyboard focus.
import {
  classes,
  createRowScroller,
  flattenSidebarSections,
  rootPart,
  SIDEBAR_PARTS,
  type SidebarBaseProps,
  sidebarClass,
  sidebarCount,
  sidebarIconClass,
  sidebarItemCount,
  sidebarSectionClass,
  sidebarTitleClass,
  tooltipEndSide,
  VIRTUAL_ROWS_FROM,
} from "@acme/ui-core";
import { computed, useId, useTemplateRef } from "vue";
import { useDirection } from "./direction.ts";
import Icon from "./Icon.vue";
import PlaceRow from "./PlaceRow.vue";
import SidebarRailButton from "./SidebarRailButton.vue";
import TooltipOverlay from "./TooltipOverlay.vue";
import { useVirtualRows } from "./virtual-rows.ts";

export type { SidebarItem, SidebarSection } from "@acme/ui-core";

export type SidebarProps<Value extends string = string> = Omit<SidebarBaseProps<Value>, "value">;

const value = defineModel<Value>("value", { required: true });
const props = defineProps<SidebarProps<Value>>();
const collapsed = computed(() => props.collapsed ?? false);
const slots = defineSlots<{
  /** At the top, such as the app's name. It has to fit the rail itself while collapsed. */
  header?(): unknown;
  /** At the bottom, such as an account row. It has to fit the rail itself while collapsed. */
  footer?(): unknown;
}>();

const id = useId();
// A section has nothing but its position to tell it apart: titles are optional.
const titleId = (index: number) => `${id}-${index}`;
const virtual = computed(() => sidebarItemCount(props.sections) >= VIRTUAL_ROWS_FROM);
const flatEntries = computed(() =>
  virtual.value ? flattenSidebarSections(props.sections, collapsed.value) : [],
);
const scroller = createRowScroller({ rowHeight: 36 });
const places = useTemplateRef<HTMLDivElement>("places");
const direction = useDirection(places);
const drawn = useVirtualRows(
  scroller,
  () => virtual.value,
  () => flatEntries.value,
  () => true,
  () => places.value,
  "[data-sidebar-entry]",
);
</script>

<template>
  <nav :aria-label="label" :class="classes(rootPart('Sidebar'), sidebarClass(collapsed))">
    <div v-if="slots.header" :class="SIDEBAR_PARTS.edge"><slot name="header" /></div>
    <!-- The places scroll when there are more than fit; the header and footer stay. -->
    <div ref="places" :class="SIDEBAR_PARTS.places">
      <div
        v-if="virtual"
        :class="SIDEBAR_PARTS.list"
        :style="{
          paddingTop: `${drawn.before.value}px`,
          paddingBottom: `${drawn.after.value}px`,
        }"
      >
        <template v-for="entry in drawn.items.value" :key="entry.key">
          <p v-if="entry.kind === 'title'" :class="sidebarTitleClass(collapsed)">
            {{ entry.title }}
          </p>
          <div v-else-if="entry.kind === 'rule'" aria-hidden="true" :class="SIDEBAR_PARTS.rule" />
          <div v-else data-sidebar-entry="" :class="SIDEBAR_PARTS.item">
            <TooltipOverlay
              v-if="collapsed"
              variant="standard"
              :label="entry.item.label"
              :placement="tooltipEndSide(direction)"
            >
              <SidebarRailButton
                :label="entry.item.label"
                :icon="entry.item.icon"
                :selected="entry.item.value === value"
                @press="value = entry.item.value"
              />
            </TooltipOverlay>
            <PlaceRow
              v-else
              compact
              current="page"
              :selected="entry.item.value === value"
              :title="entry.item.label"
              @press="value = entry.item.value"
            >
              <template #leading>
                <Icon
                  :icon="entry.item.icon"
                  size="md"
                  :filled="entry.item.value === value"
                  :class="sidebarIconClass(entry.item.value === value)"
                />
              </template>
              <template v-if="sidebarCount(entry.item.count)" #trailing>
                <span :class="SIDEBAR_PARTS.count">{{ sidebarCount(entry.item.count) }}</span>
              </template>
            </PlaceRow>
          </div>
        </template>
      </div>
      <template v-else>
        <div
          v-for="(section, index) in sections"
          :key="index"
          :class="sidebarSectionClass(index, collapsed)"
        >
          <p v-if="section.title" :id="titleId(index)" :class="sidebarTitleClass(collapsed)">
            {{ section.title }}
          </p>
          <div v-if="collapsed && index > 0" aria-hidden="true" :class="SIDEBAR_PARTS.rule" />
          <ul
            :aria-labelledby="section.title ? titleId(index) : undefined"
            :class="SIDEBAR_PARTS.list"
          >
            <li v-for="item in section.items" :key="item.value" :class="SIDEBAR_PARTS.item">
              <TooltipOverlay
                v-if="collapsed"
                variant="standard"
                :label="item.label"
                :placement="tooltipEndSide(direction)"
              >
                <SidebarRailButton
                  :label="item.label"
                  :icon="item.icon"
                  :selected="item.value === value"
                  @press="value = item.value"
                />
              </TooltipOverlay>
              <PlaceRow
                v-else
                compact
                current="page"
                :selected="item.value === value"
                :title="item.label"
                @press="value = item.value"
              >
                <template #leading>
                  <Icon
                    :icon="item.icon"
                    size="md"
                    :filled="item.value === value"
                    :class="sidebarIconClass(item.value === value)"
                  />
                </template>
                <template v-if="sidebarCount(item.count)" #trailing>
                  <span :class="SIDEBAR_PARTS.count">{{ sidebarCount(item.count) }}</span>
                </template>
              </PlaceRow>
            </li>
          </ul>
        </div>
      </template>
    </div>
    <div v-if="slots.footer" :class="SIDEBAR_PARTS.edge"><slot name="footer" /></div>
  </nav>
</template>
