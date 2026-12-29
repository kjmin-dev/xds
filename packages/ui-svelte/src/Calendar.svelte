<!--
  @component
  Inline calendar grid for choosing a single day without a popup or sheet. The keys are DatePicker's,
  and a `value` the app sets is shown in its month.
-->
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
    createCalendarFocus,
    DATE_PICKER_NAV_CLASS,
    datePickerLocale,
    datePickerMachine,
    datePickerMachineProps,
    rootAttributes,
    rootPart,
    showCalendarValue,
    dayCell,
  } from "@acme/ui-core";
  import * as datePicker from "@zag-js/date-picker";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import { createDirection } from "./direction.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";

  let { onChange, class: className, style, ...props }: CalendarProps = $props();

  const id = $props.id();
  const locale = $derived(datePickerLocale(props.locale));
  const labels = useLabels();
  const direction = createDirection();
  const service = useMachine(datePickerMachine, () => ({
    ...datePickerMachineProps(props, {
      id,
      locale,
      onChange: (value) => onChange?.(value),
      gutter: 0,
      labels: labels(),
      dir: direction.current,
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  }));
  const api = $derived(datePicker.connect(service, normalizeProps));
  let root = $state<HTMLDivElement>();
  const focus = createCalendarFocus();
  $effect(() => (root ? focus.follow(root) : undefined));
  // Derived, so that the effect runs only when the focused day or the month changes, not on every
  // change of the machine.
  const focused = $derived(api.focusedValue.toString());
  const month = $derived(api.visibleRange.start.toString());
  $effect(() => {
    void focused;
    void month;
    untrack(() => focus.keep(root));
  });
  // After the effect above, which would otherwise see the day this one moves to before the page
  // shows it, and not run again once it does.
  const value = $derived(props.value);
  $effect(() => {
    void value;
    untrack(() => showCalendarValue(api, props));
  });
</script>

<!-- Zag's content, where the machine looks for the day a key moves the focus to. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -- it takes away the one the content has -->
<div
  {...api.getContentProps()}
  {...rootAttributes(props)}
  bind:this={root}
  {@attach direction.track}
  tabindex={undefined}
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
            <td {...api.getDayTableCellProps(dayCell(date, props))} class="acme-date-picker__cell">
              <button
                {...api.getDayTableCellTriggerProps(dayCell(date, props))}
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
