<script setup lang="ts">
// A day of a DateRangePicker's month. A component, so that a hover, which gives the days it does
// not change the same props (`createItemPropsCache`), draws only the others: `v-memo` keeps one
// list for each `v-for` in the template, and every week's would take the place of the last. Only
// for DateRangePicker: the index does not export it.
defineProps<{ day: number; cell: object; trigger: object }>();
const emit = defineEmits<{ choose: [event: MouseEvent] }>();
</script>

<template>
  <td v-bind="cell" class="acme-date-picker__cell">
    <div v-bind="trigger" class="acme-date-picker__day" @click="emit('choose', $event)">
      {{ day }}
    </div>
  </td>
</template>
