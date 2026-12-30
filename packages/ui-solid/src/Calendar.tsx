import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import {
  CALENDAR_PARTS,
  type CalendarBaseProps,
  classes,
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
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, For, onSettled } from "solid-js";
import { createDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type CalendarProps = CalendarBaseProps &
  RootProps & {
    onChange?: (value: IsoDate) => void;
  };

const ROOT = rootPart("Calendar");

/**
 * Inline calendar grid for choosing a single day without a popup or sheet. The keys are
 * DatePicker's, and a `value` the app sets is shown in its month.
 */
export function Calendar(props: CalendarProps) {
  const id = createUniqueId();
  const locale = () => datePickerLocale(props.locale);
  const labels = useLabels();
  const { direction, directionRef } = createDirection();
  const service = useMachine(datePickerMachine, () => ({
    ...datePickerMachineProps(props, {
      id,
      locale: locale(),
      onChange: (next) => props.onChange?.(next),
      gutter: 0,
      labels: labels(),
      dir: direction(),
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  }));
  const api = createMemo(() => datePicker.connect(service, normalizeProps));
  let root: HTMLDivElement | undefined;
  const focus = createCalendarFocus();
  onSettled(() => (root ? focus.follow(root) : undefined));
  createEffect(
    () => props.value,
    () => showCalendarValue(api(), props),
  );
  // Memos, so that the effect runs only when the focused day or the month changes, not on every
  // change of the machine.
  const focused = createMemo(() => api().focusedValue.toString());
  const month = createMemo(() => api().visibleRange.start.toString());
  createEffect(
    () => [focused(), month()] as const,
    () => focus.keep(root),
  );

  return (
    // Zag's content, where the machine looks for the day a key moves the focus to.
    <div
      {...api().getContentProps()}
      {...rootAttributes(props)}
      ref={(element) => {
        root = element;
        directionRef(element);
      }}
      tabindex={undefined}
      role="group"
      aria-label={props.label}
      data-disabled={props.disabled ? "" : undefined}
      class={classes(ROOT, CALENDAR_PARTS.root, props.class)}
      style={props.style}
    >
      <div class={CALENDAR_PARTS.header}>
        <button {...api().getPreviousTriggerProps()} type="button" class={DATE_PICKER_NAV_CLASS}>
          <Icon icon={chevronLeft} size="sm" />
        </button>
        <span {...api().getRangeTextProps()} aria-live="polite" class="acme-date-picker__heading">
          {api().visibleRangeText.start}
        </span>
        <button {...api().getNextTriggerProps()} type="button" class={DATE_PICKER_NAV_CLASS}>
          <Icon icon={chevronRight} size="sm" />
        </button>
      </div>
      <table
        {...api().getTableProps({ view: "day" })}
        aria-label={props.label}
        class={CALENDAR_PARTS.grid}
      >
        <thead {...api().getTableHeadProps({ view: "day" })}>
          <tr {...api().getTableRowProps({ view: "day" })}>
            <For each={api().weekDays}>
              {(weekDay) => (
                <th
                  scope="col"
                  abbr={weekDay.long}
                  aria-label={weekDay.long}
                  class={CALENDAR_PARTS.weekday}
                >
                  {weekDay.narrow}
                </th>
              )}
            </For>
          </tr>
        </thead>
        <tbody {...api().getTableBodyProps({ view: "day" })}>
          {/* Kept by position, as in DatePicker: a cell made anew would drop the focus it holds. */}
          <For each={api().weeks} keyed={false}>
            {(week) => (
              <tr {...api().getTableRowProps({ view: "day" })}>
                <For each={week()} keyed={false}>
                  {(date) => (
                    <td
                      {...api().getDayTableCellProps(dayCell(date(), props))}
                      class="acme-date-picker__cell"
                    >
                      <button
                        {...api().getDayTableCellTriggerProps(dayCell(date(), props))}
                        type="button"
                        class={CALENDAR_PARTS.day}
                      >
                        {date().day}
                      </button>
                    </td>
                  )}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}
