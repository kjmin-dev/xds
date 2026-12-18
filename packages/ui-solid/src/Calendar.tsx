import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import {
  CALENDAR_PARTS,
  type CalendarBaseProps,
  classes,
  DATE_PICKER_NAV_CLASS,
  datePickerLocale,
  datePickerMachineProps,
  type IsoDate,
  rootPart,
} from "@acme/ui-core";
import * as datePicker from "@zag-js/date-picker";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, For } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type CalendarProps = CalendarBaseProps &
  RootProps & {
    onChange?: (value: IsoDate) => void;
  };

const ROOT = rootPart("Calendar");

/** Inline calendar grid for choosing a single day without a popup or sheet. */
export function Calendar(props: CalendarProps) {
  const id = createUniqueId();
  const locale = () => datePickerLocale(props.locale);
  const labels = useLabels();
  const service = useMachine(datePicker.machine, () => ({
    ...datePickerMachineProps(props, {
      id,
      locale: locale(),
      onChange: (next) => props.onChange?.(next),
      gutter: 0,
      labels: labels(),
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  }));
  const api = createMemo(() => datePicker.connect(service, normalizeProps));

  return (
    <div
      {...rootAttributes(props)}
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
          <For each={api().weeks}>
            {(week) => (
              <tr {...api().getTableRowProps({ view: "day" })}>
                <For each={week}>
                  {(date) => (
                    <td
                      {...api().getDayTableCellProps({ value: date })}
                      class="acme-date-picker__cell"
                    >
                      <button
                        {...api().getDayTableCellTriggerProps({ value: date })}
                        type="button"
                        class={CALENDAR_PARTS.day}
                      >
                        {date.day}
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
