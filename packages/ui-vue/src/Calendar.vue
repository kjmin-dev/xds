<script setup lang="ts">
// Inline calendar grid for choosing a single day without a popup or sheet. The keys are
// DatePicker's, and a `value` the app sets is shown in its month.
import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import {
  CALENDAR_PARTS,
  type CalendarBaseProps,
  createCalendarFocus,
  DATE_PICKER_NAV_CLASS,
  datePickerLocale,
  datePickerMachine,
  datePickerMachineProps,
  type IsoDate,
  rootPart,
  showCalendarValue,
  dayCell,
} from "@acme/ui-core";
import * as datePicker from "@zag-js/date-picker";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from "vue";
import { useDirection } from "./direction.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type CalendarProps = CalendarBaseProps;

const props = defineProps<CalendarProps>();
const emit = defineEmits<{ "update:value": [value: IsoDate] }>();

const id = useId();
const locale = computed(() => datePickerLocale(props.locale));
const labels = useLabels();
const root = useTemplateRef<HTMLDivElement>("root");
const direction = useDirection(root);
const service = useMachine(
  datePickerMachine,
  computed(() => ({
    ...datePickerMachineProps(props, {
      id,
      locale: locale.value,
      onChange: (value) => emit("update:value", value),
      gutter: 0,
      labels: labels.value,
      dir: direction.value,
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  })),
);
const api = computed(() => datePicker.connect(service, normalizeProps));
const focus = createCalendarFocus();
let unfollow: (() => void) | undefined;
onMounted(() => {
  if (root.value) unfollow = focus.follow(root.value);
});
onBeforeUnmount(() => unfollow?.());
// Once the machine has the value too.
watch(
  () => props.value,
  () => showCalendarValue(api.value, props),
  { flush: "post" },
);
watch(
  [() => api.value.focusedValue.toString(), () => api.value.visibleRange.start.toString()],
  () => focus.keep(root.value),
  { flush: "post" },
);
</script>

<template>
  <!-- Zag's content, where the machine looks for the day a key moves the focus to. -->
  <div
    v-bind="api.getContentProps()"
    ref="root"
    :tabindex="undefined"
    role="group"
    :aria-label="label"
    :data-disabled="disabled ? '' : undefined"
    :class="[rootPart('Calendar'), CALENDAR_PARTS.root]"
  >
    <div :class="CALENDAR_PARTS.header">
      <button v-bind="api.getPreviousTriggerProps()" type="button" :class="DATE_PICKER_NAV_CLASS">
        <Icon :icon="chevronLeft" size="sm" />
      </button>
      <span v-bind="api.getRangeTextProps()" aria-live="polite" class="acme-date-picker__heading">
        {{ api.visibleRangeText.start }}
      </span>
      <button v-bind="api.getNextTriggerProps()" type="button" :class="DATE_PICKER_NAV_CLASS">
        <Icon :icon="chevronRight" size="sm" />
      </button>
    </div>
    <table
      v-bind="api.getTableProps({ view: 'day' })"
      :aria-label="label"
      :class="CALENDAR_PARTS.grid"
    >
      <thead v-bind="api.getTableHeadProps({ view: 'day' })">
        <tr v-bind="api.getTableRowProps({ view: 'day' })">
          <th
            v-for="weekDay in api.weekDays"
            :key="weekDay.long"
            scope="col"
            :abbr="weekDay.long"
            :aria-label="weekDay.long"
            :class="CALENDAR_PARTS.weekday"
          >
            {{ weekDay.narrow }}
          </th>
        </tr>
      </thead>
      <tbody v-bind="api.getTableBodyProps({ view: 'day' })">
        <tr
          v-for="week in api.weeks"
          :key="week[0]?.toString()"
          v-bind="api.getTableRowProps({ view: 'day' })"
        >
          <td
            v-for="date in week"
            :key="date.toString()"
            v-bind="api.getDayTableCellProps(dayCell(date, props))"
            class="acme-date-picker__cell"
          >
            <button
              v-bind="api.getDayTableCellTriggerProps(dayCell(date, props))"
              type="button"
              :class="CALENDAR_PARTS.day"
            >
              {{ date.day }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
