<script module lang="ts">
  import type { CalendarBaseProps, IsoDate } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type CalendarProps = CalendarBaseProps &
    RootProps & {
      onChange?: (value: IsoDate) => void;
    };
</script>

<script lang="ts">
  import { chevronLeft, chevronRight } from "@acme/tokens/icons";
  import {
    CALENDAR_PARTS,
    classes,
    DATE_PICKER_NAV_CLASS,
    datePickerLocale,
    datePickerMachineProps,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import * as datePicker from "@zag-js/date-picker";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let { onChange, class: className, style, ...props }: CalendarProps = $props();

  const id = $props.id();
  const locale = $derived(datePickerLocale(props.locale));
  const labels = useLabels();
  const service = useMachine(datePicker.machine, () => ({
    ...datePickerMachineProps(props, {
      id,
      locale,
      onChange: (value) => onChange?.(value),
      gutter: 0,
      labels: labels(),
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  }));
  const api = $derived(datePicker.connect(service, normalizeProps));
</script>

<div
  {...rootAttributes(props)}
  role="group"
  aria-label={props.label}
  data-disabled={props.disabled ? "" : undefined}
  class={classes(rootPart("Calendar"), CALENDAR_PARTS.root, className)}
  {style}
>
  <div class={CALENDAR_PARTS.header}>
    <button {...api.getPreviousTriggerProps()} type="button" class={DATE_PICKER_NAV_CLASS}>
      <Icon icon={chevronLeft} size="sm" />
    </button>
    <span {...api.getRangeTextProps()} aria-live="polite" class="acme-date-picker__heading">
      {api.visibleRangeText.start}
    </span>
    <button {...api.getNextTriggerProps()} type="button" class={DATE_PICKER_NAV_CLASS}>
      <Icon icon={chevronRight} size="sm" />
    </button>
  </div>
  <table
    {...api.getTableProps({ view: "day" })}
    aria-label={props.label}
    class={CALENDAR_PARTS.grid}
  >
    <thead {...api.getTableHeadProps({ view: "day" })}>
      <tr {...api.getTableRowProps({ view: "day" })}>
        {#each api.weekDays as weekDay (weekDay.long)}
          <th
            scope="col"
            abbr={weekDay.long}
            aria-label={weekDay.long}
            class={CALENDAR_PARTS.weekday}
          >
            {weekDay.narrow}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody {...api.getTableBodyProps({ view: "day" })}>
      {#each api.weeks as week (week[0]?.toString())}
        <tr {...api.getTableRowProps({ view: "day" })}>
          {#each week as date (date.toString())}
            <td {...api.getDayTableCellProps({ value: date })} class="acme-date-picker__cell">
              <button
                {...api.getDayTableCellTriggerProps({ value: date })}
                type="button"
                class={CALENDAR_PARTS.day}
              >
                {date.day}
              </button>
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
