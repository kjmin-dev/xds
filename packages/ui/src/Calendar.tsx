import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import {
  CALENDAR_PARTS,
  type CalendarBaseProps,
  classes,
  DATE_PICKER_NAV_CLASS,
  datePickerLocale,
  datePickerMachineProps,
  type IsoDate,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import * as datePicker from "@zag-js/date-picker";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useId } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";

export type CalendarProps = CalendarBaseProps &
  RootProps & {
    onChange?: (value: IsoDate) => void;
  };

/** Inline calendar grid for choosing a single day without a popup or sheet. */
export function Calendar(props: CalendarProps) {
  const { label, disabled, onChange, className, style } = props;
  const id = useId();
  const locale = datePickerLocale(props.locale);
  const labels = useLabels();
  const service = useMachine(datePicker.machine, {
    ...datePickerMachineProps(props, {
      id,
      locale,
      onChange: (next) => onChange?.(next),
      gutter: 0,
      labels,
    }),
    inline: true,
    open: true,
    closeOnSelect: false,
  });
  const api = datePicker.connect(service, normalizeProps);

  return (
    <div
      {...rootAttributes(props)}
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
                  {...api.getDayTableCellProps({ value: date })}
                  className="acme-date-picker__cell"
                >
                  <button
                    {...api.getDayTableCellTriggerProps({ value: date })}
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
