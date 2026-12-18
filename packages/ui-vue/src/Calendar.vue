<script setup lang="ts">
import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import {
  CALENDAR_PARTS,
  type CalendarBaseProps,
  DATE_PICKER_NAV_CLASS,
  datePickerLocale,
  datePickerMachineProps,
  type IsoDate,
  rootPart,
} from "@acme/ui-core";
import * as datePicker from "@zag-js/date-picker";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId } from "vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

export type CalendarProps = CalendarBaseProps;

const props = defineProps<CalendarProps>();
const emit = defineEmits<{ "update:value": [value: IsoDate] }>();

const id = useId();
const locale = computed(() => datePickerLocale(props.locale));
const labels = useLabels();
const service = useMachine(
  datePicker.machine,
  computed(() => ({
    ...datePickerMachineProps(props, {
      id,
      locale: locale.value,
      onChange: (value) => emit("update:value", value),
      gutter: 0,
      labels: labels.value,
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  })),
);
const api = computed(() => datePicker.connect(service, normalizeProps));
</script>

<template>
  <div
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
            v-bind="api.getDayTableCellProps({ value: date })"
            class="acme-date-picker__cell"
          >
            <button
              v-bind="api.getDayTableCellTriggerProps({ value: date })"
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
