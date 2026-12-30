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
  rootAttributes,
  rootPart,
  showCalendarValue,
  dayCell,
} from "@acme/ui-core";
import * as datePicker from "@zag-js/date-picker";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useRef, useState } from "react";
import { useDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type CalendarProps = CalendarBaseProps &
  RootProps & {
    onChange?: (value: IsoDate) => void;
  };

/**
 * Inline calendar grid for choosing a single day without a popup or sheet. The keys are
 * DatePicker's, and a `value` the app sets is shown in its month.
 */
export function Calendar(props: CalendarProps) {
  const { label, disabled, onChange, className, style } = props;
  const id = useId();
  const locale = datePickerLocale(props.locale);
  const labels = useLabels();
  const root = useRef<HTMLDivElement>(null);
  const dir = useDirection(root);
  const service = useMachine(datePickerMachine, {
    ...datePickerMachineProps(props, {
      id,
      locale,
      onChange: (next) => onChange?.(next),
      gutter: 0,
      labels,
      dir,
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  });
  const api = datePicker.connect(service, normalizeProps);
  const [focus] = useState(createCalendarFocus);
  useEffect(() => (root.current ? focus.follow(root.current) : undefined), [focus]);
  // oxlint-disable-next-line react/exhaustive-deps -- only once the app has set another day
  useEffect(() => showCalendarValue(api, props), [props.value]);
  const focused = api.focusedValue.toString();
  const month = api.visibleRange.start.toString();
  useEffect(() => focus.keep(root.current), [focus, focused, month]);

  return (
    // Zag's content, where the machine looks for the day a key moves the focus to.
    <div
      {...api.getContentProps()}
      {...rootAttributes(props)}
      ref={root}
      tabIndex={undefined}
      role="group"
      aria-label={label}
      data-disabled={disabled ? "" : undefined}
      className={classes(rootPart("Calendar"), CALENDAR_PARTS.root, className)}
      style={style}
    >
      <div className={CALENDAR_PARTS.header}>
        <button {...api.getPreviousTriggerProps()} type="button" className={DATE_PICKER_NAV_CLASS}>
          <Icon icon={chevronLeft} size="sm" />
        </button>
        <span {...api.getRangeTextProps()} aria-live="polite" className="acme-date-picker__heading">
          {api.visibleRangeText.start}
        </span>
        <button {...api.getNextTriggerProps()} type="button" className={DATE_PICKER_NAV_CLASS}>
          <Icon icon={chevronRight} size="sm" />
        </button>
      </div>
      <table
        {...api.getTableProps({ view: "day" })}
        aria-label={label}
        className={CALENDAR_PARTS.grid}
      >
        <thead {...api.getTableHeadProps({ view: "day" })}>
          <tr {...api.getTableRowProps({ view: "day" })}>
            {api.weekDays.map((weekDay) => (
              <th
                key={weekDay.long}
                scope="col"
                abbr={weekDay.long}
                aria-label={weekDay.long}
                className={CALENDAR_PARTS.weekday}
              >
                {weekDay.narrow}
              </th>
            ))}
          </tr>
        </thead>
        <tbody {...api.getTableBodyProps({ view: "day" })}>
          {api.weeks.map((week) => (
            <tr key={week[0]?.toString()} {...api.getTableRowProps({ view: "day" })}>
              {week.map((date) => (
                <td
                  key={date.toString()}
                  {...api.getDayTableCellProps(dayCell(date, props))}
                  className="acme-date-picker__cell"
                >
                  <button
                    {...api.getDayTableCellTriggerProps(dayCell(date, props))}
                    type="button"
                    className={CALENDAR_PARTS.day}
                  >
                    {date.day}
                  </button>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
