import { space } from "@acme/tokens";
import { calendar, chevronLeft, chevronRight, circleX } from "@acme/tokens/icons";
import {
  classes,
  DATE_PICKER_NAV_CLASS,
  type DateRange,
  type DateRangePickerBaseProps,
  dateRangeMachineProps,
  datePickerContentAttrs,
  datePickerIds,
  datePickerLocale,
  datePickerMachine,
  datePickerTriggerAttrs,
  endRangeChoiceOnClose,
  focusOpeningDay,
  formatRange,
  keepCalendarFocus,
  keepDayFocused,
  keepRangePreview,
  type RangeDraft,
  rangeDayClick,
  rangeGridKeyDown,
  rangeMonths,
  rangeMonthViews,
  rangeSummary,
  readCssPx,
  shownRange,
  underlayLayerStyle,
  focusClearedField,
  rangeBarrier,
  rangeDayCell,
} from "@acme/ui-core";
import * as datePicker from "@zag-js/date-picker";
import { normalizeProps, useMachine } from "@zag-js/solid";
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from "solid-js";
import { createDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { modalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { withStyle } from "./zag-style.ts";

export type { DateRange } from "@acme/ui-core";

export type DateRangePickerProps = DateRangePickerBaseProps &
  RootProps & {
    onChange: (value: DateRange) => void;
    /** Called when the person takes the range away with the control of `clearable`. */
    onClear?: () => void;
  };

type Handler<E> = (event: E) => void;

/**
 * A field for choosing a range of days, a start and an end, as for a stay. Closed, it looks like
 * a DatePicker and shows both days in the locale's medium form ("Mar 10 – 14, 2026"), or the
 * placeholder. Pressed, it opens a calendar under itself, two months side by side where the
 * window has room and one where it does not, on the start's month, or on today's while nothing
 * is chosen.
 *
 * The first day pressed starts the range, and the band previews it to the day under the pointer
 * or the keyboard's focus. The second ends it, if the days between are at least `minLength` and
 * at most `maxLength`, which leave the other days unavailable meanwhile: `onChange` gets the
 * range and the calendar closes. A day before the start starts again from there. Escape or a
 * press outside closes the calendar without a change.
 *
 * The keys are DatePicker's, and Page Up and Page Down move a month whether one or two are
 * shown. Each month is a grid named by its month; every day of the range is selected, and the
 * two ends are named by `startLabel` and `endLabel` before the day.
 */
export function DateRangePicker(props: DateRangePickerProps) {
  const id = createUniqueId();
  const ids = datePickerIds(id);
  const locale = () => datePickerLocale(props.locale);
  const labels = useLabels();
  // A start alone while the end is chosen; null while the calendar shows the chosen range.
  const [draft, setDraft] = createSignal<RangeDraft | null>(null);
  const [months, setMonths] = createSignal(1);
  const shown = createMemo(() => shownRange(props.value, draft()));
  const { direction, directionRef } = createDirection();
  const service = useMachine(datePickerMachine, () => ({
    ...dateRangeMachineProps(props, shown(), {
      id,
      locale: locale(),
      months: months(),
      onDraft: (next) => setDraft(() => next),
      onChange: (value) => props.onChange(value),
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      labels: labels(),
      dir: direction(),
    }),
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
  }));
  const api = createMemo(() => datePicker.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  let positioner: HTMLDivElement | undefined;
  let surface: HTMLDivElement | undefined;
  modalPopover(
    () => api().open,
    () => positioner,
  );
  const present = createPresence(
    () => api().open,
    () => [surface],
  );
  // Memos, so that the effects run only when one of them changes, not on every change of the
  // machine.
  const open = createMemo(() => api().open);
  const focused = createMemo(() => api().focusedValue.toString());
  const month = createMemo(() => api().visibleRange.start.toString());
  createEffect(
    () => [open(), focused(), month()] as const,
    ([isOpen]) => keepDayFocused(isOpen, surface),
  );
  createEffect(open, (isOpen) => endRangeChoiceOnClose(service, isOpen));
  createEffect(focused, () => keepRangePreview(service, shown(), open()));
  const summary = createMemo(() => rangeSummary(shown(), props, locale(), labels()));
  // Track only month identity, month count, and locale so pointer hover does not rebuild the
  // static 84-cell calendar grid structure.
  const views = createMemo(() => {
    month();
    locale();
    const count = months();
    return untrack(() => rangeMonthViews(api(), count, id));
  });
  const barrier = createMemo(() => rangeBarrier(shown(), views(), props.isDateUnavailable));
  const weekDays = createMemo(() => {
    locale();
    return untrack(() => api().weekDays);
  });
  const invalid = () => props.error !== undefined;
  return (
    <div
      {...root}
      ref={directionRef}
      class={classes("acme-date-picker acme-date-range-picker", props.class)}
    >
      {/* A span: the field is a button, which a <label> cannot point at. */}
      <span id={ids.label} class="acme-date-picker__label">
        {props.label}
      </span>
      {/* What Zag places the calendar against. */}
      <div {...api().getControlProps()} class="acme-date-picker__control">
        <button
          {...api().getTriggerProps()}
          {...datePickerTriggerAttrs(props, ids)}
          type="button"
          onClick={(event) => {
            if (!api().open) setMonths(rangeMonths());
            focusOpeningDay(api(), { ...props, value: props.value?.start });
            (api().getTriggerProps().onClick as Handler<MouseEvent> | undefined)?.(event);
          }}
          class="acme-date-picker__trigger"
        >
          <span id={ids.value} class="acme-date-picker__value">
            {props.value === undefined ? props.placeholder : formatRange(props.value, locale())}
          </span>
          <Icon icon={calendar} size="sm" class="text-acme-field-placeholder" />
        </button>
        <Show when={props.clearable && !props.disabled && props.value !== undefined}>
          <button
            type="button"
            id={`${id}-clear`}
            aria-label={labels().clear}
            aria-labelledby={`${id}-clear ${ids.label}`}
            onClick={(event) => {
              props.onClear?.();
              focusClearedField(event.currentTarget);
            }}
            class="acme-date-picker__clear"
          >
            <Icon icon={circleX} size="sm" />
          </button>
        </Show>
      </div>
      {/* One line under the box: the help, or the error in its place. The error stays mounted as
          a live region so assistive technology announces it when it appears. */}
      <div class="acme-date-picker__footer">
        <Show when={!invalid() && props.description}>
          <span id={ids.description} class="acme-date-picker__description">
            {props.description}
          </span>
        </Show>
        <span id={ids.error} class="acme-date-picker__error" aria-live="polite">
          {props.error}
        </span>
      </div>
      {/* What a form submits. Zag gives the names to its text inputs, which are not drawn. */}
      <Show when={props.startName !== undefined}>
        <input
          type="hidden"
          name={props.startName}
          value={props.value?.start ?? ""}
          disabled={props.disabled}
        />
      </Show>
      <Show when={props.endName !== undefined}>
        <input
          type="hidden"
          name={props.endName}
          value={props.value?.end ?? ""}
          disabled={props.disabled}
        />
      </Show>
      <Show when={present()}>
        <Portal>
          <Show when={api().open}>
            {/* Takes a press outside, which then only closes the calendar. The focus stays in
              the calendar until it hands it back to the field. */}
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
            <div
              class="acme-date-picker__underlay"
              style={underlayLayerStyle(api().getPositionerProps().style)}
              onMouseDown={(event) => event.preventDefault()}
            />
          </Show>
          <div
            ref={(element) => (positioner = element)}
            {...api().getPositionerProps()}
            class="acme-date-picker__positioner"
          >
            {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a dialog: datePickerContentAttrs gives it the role */}
            <div
              {...api().getContentProps()}
              {...datePickerContentAttrs(ids)}
              ref={(element) => (surface = element)}
              hidden={false}
              onKeyDown={(event) => keepCalendarFocus(event, surface)}
              class="acme-date-picker__content acme-date-range-picker__content"
            >
              <div class="acme-date-range-picker__summary" aria-live="polite">
                <span>{summary().start}</span>
                <span>{summary().end}</span>
              </div>
              <div class="acme-date-range-picker__months">
                {/* Kept by position: the months move under the same columns. */}
                <For each={views()} keyed={false}>
                  {(view) => (
                    <div class="acme-date-range-picker__month">
                      <div class="acme-date-picker__header">
                        <Show
                          when={view().index === 0}
                          fallback={<span class="acme-date-range-picker__nav-space" />}
                        >
                          <button
                            {...api().getPreviousTriggerProps()}
                            type="button"
                            class={DATE_PICKER_NAV_CLASS}
                          >
                            <Icon icon={chevronLeft} size="sm" />
                          </button>
                        </Show>
                        <span
                          {...api().getRangeTextProps()}
                          aria-live="polite"
                          class="acme-date-picker__heading"
                        >
                          {view().name}
                        </span>
                        <Show
                          when={view().index === months() - 1}
                          fallback={<span class="acme-date-range-picker__nav-space" />}
                        >
                          <button
                            {...api().getNextTriggerProps()}
                            type="button"
                            class={DATE_PICKER_NAV_CLASS}
                          >
                            <Icon icon={chevronRight} size="sm" />
                          </button>
                        </Show>
                      </div>
                      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a grid: Zag's props give it the role, and Enter on a day before the start is handled first */}
                      <table
                        {...api().getTableProps({ view: "day", id: view().table.id })}
                        {...view().table}
                        onKeyDown={(event) =>
                          rangeGridKeyDown(
                            event,
                            api(),
                            shown(),
                            props,
                            api().getTableProps({ view: "day", id: view().table.id }).onKeyDown as
                              | Handler<KeyboardEvent>
                              | undefined,
                          )
                        }
                        class="acme-date-picker__grid"
                      >
                        <thead {...api().getTableHeadProps({ view: "day" })}>
                          <tr {...api().getTableRowProps({ view: "day" })}>
                            <For each={weekDays()} keyed={false}>
                              {(weekDay) => (
                                <th
                                  scope="col"
                                  abbr={weekDay().long}
                                  aria-label={weekDay().long}
                                  class="acme-date-picker__weekday"
                                >
                                  {weekDay().narrow}
                                </th>
                              )}
                            </For>
                          </tr>
                        </thead>
                        <tbody {...api().getTableBodyProps({ view: "day" })}>
                          {/* Kept by position, as in DatePicker: a cell made anew would drop the
                            focus it holds when a move is held at `min` or `max`. */}
                          <For each={view().weeks} keyed={false}>
                            {(week) => (
                              <tr {...api().getTableRowProps({ view: "day" })}>
                                <For each={week()} keyed={false}>
                                  {(date) => {
                                    const cell = createMemo(() =>
                                      rangeDayCell(date(), view(), shown(), props, barrier()),
                                    );
                                    const cellProps = createItemProps(() =>
                                      api().getDayTableCellProps(cell()),
                                    );
                                    const dayProps = createItemProps(() =>
                                      api().getDayTableCellTriggerProps(cell()),
                                    );
                                    return (
                                      <td {...cellProps()} class="acme-date-picker__cell">
                                        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- a button: Zag's props give it the role, and its grid takes the keys */}
                                        <div
                                          {...dayProps()}
                                          onClick={(event) =>
                                            rangeDayClick(
                                              event,
                                              api(),
                                              shown(),
                                              props,
                                              date(),
                                              view().visibleRange,
                                              api().getDayTableCellTriggerProps(cell()).onClick as
                                                | Handler<MouseEvent>
                                                | undefined,
                                            )
                                          }
                                          class="acme-date-picker__day"
                                        >
                                          {date().day}
                                        </div>
                                      </td>
                                    );
                                  }}
                                </For>
                              </tr>
                            )}
                          </For>
                        </tbody>
                      </table>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
