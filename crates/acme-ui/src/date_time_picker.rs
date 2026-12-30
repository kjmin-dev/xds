//! Combined date and time picker producing a local ISO datetime (`YYYY-MM-DDTHH:mm`).

use std::rc::Rc;

use chrono::{Local, NaiveDate};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::base::ext::*;
use crate::choices::ClearHandler;
use crate::components::ControlSize;
use crate::components::field_label;
use crate::components::field_note;
use crate::date_picker::DatePicker;
use crate::date_picker::DayRule;
use crate::date_picker::clamp;
use crate::defaults::defaults;
use crate::direction::DirectionalExt as _;
use crate::direction::direction;
use crate::labels;
use crate::theme::palette;
use crate::theme::theme;
use crate::time_picker::TimePicker;
use crate::time_picker::iso_time;
use crate::time_picker::parse_time;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum DateTimePickerSize {
    Sm,
    #[default]
    Md,
}

type ValueChangeHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// The time a day is given that is chosen before any time is: nine in the morning.
const DEFAULT_TIME: u32 = 9 * 60;

/// A day and the minutes after its midnight.
type Moment = (NaiveDate, u32);

/// The day and the time of `YYYY-MM-DDTHH:mm`, each where it is one.
fn parts(value: &str) -> (Option<NaiveDate>, Option<u32>) {
    let (day, time) = value.split_once('T').unwrap_or((value, ""));
    (
        NaiveDate::parse_from_str(day, "%Y-%m-%d").ok(),
        time.get(..5).and_then(parse_time),
    )
}

/// An end of the range: a day without a time begins at midnight, or ends a minute before it.
fn bound(value: Option<&SharedString>, without_time: u32) -> Option<Moment> {
    let (day, time) = parts(value?);
    Some((day?, time.unwrap_or(without_time)))
}

/// `moment` held inside `min`..`max`, written as `YYYY-MM-DDTHH:mm`.
fn held(moment: Moment, min: Option<Moment>, max: Option<Moment>) -> SharedString {
    let moment = min.map_or(moment, |min| moment.max(min));
    let (day, time) = max.map_or(moment, |max| moment.min(max));
    format!("{}T{}", day.format("%Y-%m-%d"), iso_time(time)).into()
}

/// The day that a time chosen first is of: `today`, which `min` and `max` then hold, or the first
/// after it that can be chosen. None where there is none within a year, or up to `max`.
fn first_day(
    today: NaiveDate,
    min: Option<Moment>,
    max: Option<Moment>,
    is_unavailable: Option<&DayRule>,
) -> Option<NaiveDate> {
    let last = max.map(|(day, _)| day);
    let from = clamp(today, min.map(|(day, _)| day), last);
    let Some(is_unavailable) = is_unavailable.filter(|is| is(from)) else {
        return Some(today);
    };
    from.iter_days()
        .take(367)
        .take_while(|day| last.is_none_or(|last| *day <= last))
        .find(|day| !is_unavailable(*day))
}

/// The times that `day` ends at, where it is the first or the last day of the range. On the days
/// between, and without a day, any time is in it.
fn time_ends(
    day: Option<NaiveDate>,
    min: Option<Moment>,
    max: Option<Moment>,
) -> (Option<u32>, Option<u32>) {
    let on = |end: Option<Moment>| {
        end.filter(|(edge, _)| day == Some(*edge))
            .map(|(_, time)| time)
    };
    (on(min), on(max))
}

/// A day and a time of it, in a field each: a [`DatePicker`]'s calendar and a [`TimePicker`]'s
/// times `step` minutes apart. Choosing either reports both as `YYYY-MM-DDTHH:mm`, held inside
/// `min`..`max`: a day chosen first takes nine in the morning, and a time chosen first today, or the
/// first day after it that can be chosen.
///
/// It keeps what is chosen by itself, from `default_value`, unless it is given a `value`.
#[derive(IntoElement)]
pub struct DateTimePicker {
    id: ElementId,
    label: SharedString,
    value: Option<SharedString>,
    default_value: Option<SharedString>,
    min: Option<SharedString>,
    max: Option<SharedString>,
    is_date_unavailable: Option<DayRule>,
    step: u32,
    use_24_hour: bool,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    clearable: bool,
    on_clear: Option<ClearHandler>,
    size: Option<DateTimePickerSize>,
    on_value_change: Option<ValueChangeHandler>,
    style: StyleRefinement,
}

impl DateTimePicker {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: None,
            default_value: None,
            min: None,
            max: None,
            is_date_unavailable: None,
            step: 30,
            use_24_hour: false,
            placeholder: None,
            description: None,
            error: None,
            disabled: false,
            clearable: false,
            on_clear: None,
            size: None,
            on_value_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = label.into();
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn default_value(mut self, value: impl Into<SharedString>) -> Self {
        self.default_value = Some(value.into());
        self
    }

    pub fn min(mut self, min: impl Into<SharedString>) -> Self {
        self.min = Some(min.into());
        self
    }

    pub fn max(mut self, max: impl Into<SharedString>) -> Self {
        self.max = Some(max.into());
        self
    }

    /// Whether a day cannot be chosen, though it is between `min` and `max`: one that is booked, or
    /// a day of the weekend. It is shown as the days outside them are, and the keys move over it.
    pub fn is_date_unavailable(mut self, rule: impl Fn(NaiveDate) -> bool + 'static) -> Self {
        self.is_date_unavailable = Some(Rc::new(rule));
        self
    }

    pub const fn step(mut self, step: u32) -> Self {
        self.step = step;
        self
    }

    pub const fn use24_hour(mut self, use24_hour: bool) -> Self {
        self.use_24_hour = use24_hour;
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn size(mut self, size: DateTimePickerSize) -> Self {
        self.size = Some(size);
        self
    }

    /// Shows a control in the field of the day that takes the day and the time away, while there
    /// is a day. It calls [`on_clear`](Self::on_clear).
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    /// Called when the person takes the day and the time away with the control of
    /// `.clearable(true)`. Takes a [`gpui_kit::Context::listener`]. A picker given a `value` shows
    /// what the app then gives it.
    pub fn on_clear(mut self, handler: impl Fn(&(), &mut Window, &mut App) + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }

    pub fn on_value_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_value_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for DateTimePicker {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for DateTimePicker {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let size = match self
            .size
            .or_else(|| defaults(cx).date_time_picker.size)
            .unwrap_or_default()
        {
            DateTimePickerSize::Sm => ControlSize::Sm,
            DateTimePickerSize::Md => ControlSize::Md,
        };
        let initial = self.default_value.clone();
        let own = window.use_keyed_state((self.id.clone(), "value"), cx, |_, _| initial);
        let controlled = self.value.is_some();
        let current = self.value.or_else(|| own.read(cx).clone());
        let (day, time) = current.as_deref().map_or((None, None), parts);
        let min = bound(self.min.as_ref(), 0);
        let max = bound(self.max.as_ref(), 24 * 60 - 1);

        let on_clear = self.on_clear;
        let clear = {
            let own = own.clone();
            move |event: &(), window: &mut Window, cx: &mut App| {
                // Also while the app keeps the value: one that gives none after this leaves it to
                // the picker, which may still hold what was chosen before the app gave any.
                own.update(cx, |own, cx| {
                    *own = None;
                    cx.notify();
                });
                if let Some(on_clear) = &on_clear {
                    on_clear(event, window, cx);
                }
            }
        };
        let on_value_change = self.on_value_change;
        let choose = Rc::new(move |moment: Moment, window: &mut Window, cx: &mut App| {
            let value = held(moment, min, max);
            if !controlled {
                own.update(cx, |own, cx| {
                    *own = Some(value.clone());
                    cx.notify();
                });
            }
            if let Some(on_value_change) = &on_value_change {
                on_value_change(&value, window, cx);
            }
        });

        let lbl = labels(cx);
        let mut date = DatePicker::new(
            (self.id.clone(), "date"),
            lbl.date_field.replace("{name}", &self.label),
        )
        .field_size(size)
        .disabled(self.disabled)
        .clearable(self.clearable)
        .on_clear(clear)
        .on_change({
            let choose = choose.clone();
            move |day, window, cx| choose((*day, time.unwrap_or(DEFAULT_TIME)), window, cx)
        });
        if let Some(day) = day {
            date = date.value(day);
        }
        if let Some((day, _)) = min {
            date = date.min(day);
        }
        if let Some((day, _)) = max {
            date = date.max(day);
        }
        if let Some(rule) = self.is_date_unavailable.clone() {
            date = date.is_date_unavailable(move |day| rule(day));
        }
        if let Some(placeholder) = self.placeholder {
            date = date.placeholder(placeholder);
        }

        let (first, last) = time_ends(day, min, max);
        let is_unavailable = self.is_date_unavailable;
        let mut clock = TimePicker::new(
            (self.id.clone(), "time"),
            lbl.time_field.replace("{name}", &self.label),
        )
        .field_size(size)
        .step(self.step)
        .disabled(self.disabled)
        .on_change(move |time, window, cx| {
            let today = || Local::now().date_naive();
            let day = day.or_else(|| first_day(today(), min, max, is_unavailable.as_ref()));
            if let (Some(day), Some(time)) = (day, parse_time(time)) {
                choose((day, time), window, cx);
            }
        });
        if let Some(time) = time {
            clock = clock.value(iso_time(time));
        }
        if let Some(first) = first {
            clock = clock.min(iso_time(first));
        }
        if let Some(last) = last {
            clock = clock.max(iso_time(last));
        }
        if self.use_24_hour {
            clock = clock.locale("en-GB");
        }

        let help = self.error.clone().or_else(|| self.description.clone());
        let mut root = div()
            .id(self.id.clone())
            .role(Role::Group)
            .aria_label(self.label.clone())
            .when_some(help, |group, help| group.aria_description(help))
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .child(field_label(self.label, self.disabled, t, c))
            .child(
                div()
                    .flex()
                    .flex_row_in(direction(cx))
                    .items_start()
                    .gap(px(t.space.s2))
                    // The day takes more words than the time.
                    .child(
                        div()
                            .flex_grow(1.3)
                            .flex_basis(px(0.0))
                            .min_w_0()
                            .child(date),
                    )
                    .child(
                        div()
                            .flex_grow(1.0)
                            .flex_basis(px(0.0))
                            .min_w_0()
                            .child(clock),
                    ),
            )
            .children(field_note(
                (self.id, "note").into(),
                self.error,
                self.description,
                t,
                c,
            ));
        root.style().refine(&self.style);
        root
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn moment(text: &str) -> Moment {
        let (day, time) = parts(text);
        (day.unwrap(), time.unwrap())
    }

    #[test]
    fn a_value_is_read_a_part_at_a_time() {
        assert_eq!(parts("2026-03-10T09:30").1, Some(570));
        // As a server writes it, with seconds.
        assert_eq!(parts("2026-03-10T09:30:00").1, Some(570));
        assert_eq!(
            parts("2026-03-10"),
            (NaiveDate::from_ymd_opt(2026, 3, 10), None)
        );
        assert_eq!(parts(""), (None, None));
        assert_eq!(parts("tomorrow"), (None, None));
    }

    #[test]
    fn what_is_reported_is_inside_the_range() {
        let (min, max) = (
            Some(moment("2026-03-10T10:00")),
            Some(moment("2026-03-12T17:30")),
        );
        let held = |text: &str| held(moment(text), min, max).to_string();
        assert_eq!(held("2026-03-10T09:00"), "2026-03-10T10:00");
        assert_eq!(held("2026-03-11T09:00"), "2026-03-11T09:00");
        assert_eq!(held("2026-03-12T18:00"), "2026-03-12T17:30");
        assert_eq!(held("2027-01-01T00:00"), "2026-03-12T17:30");
    }

    #[test]
    fn only_the_first_and_the_last_day_end_early() {
        let day = |text: &str| parts(text).0;
        let (min, max) = (
            Some(moment("2026-03-10T10:00")),
            Some(moment("2026-03-12T17:30")),
        );
        assert_eq!(time_ends(day("2026-03-10"), min, max), (Some(600), None));
        assert_eq!(time_ends(day("2026-03-11"), min, max), (None, None));
        assert_eq!(time_ends(day("2026-03-12"), min, max), (None, Some(1050)));
        assert_eq!(time_ends(None, min, max), (None, None));
        // A range of days alone takes in all of its last one.
        assert_eq!(
            bound(Some(&"2026-03-12".into()), 24 * 60 - 1).map(|(_, time)| time),
            Some(1439)
        );
    }

    // behavior: DateTimePicker.keepsUnavailableDays
    #[test]
    fn a_time_chosen_first_is_of_the_first_day_that_can_be_chosen() {
        let day = |text: &str| parts(text).0.unwrap();
        let booked: DayRule =
            Rc::new(move |date| [day("2026-03-18"), day("2026-03-19")].contains(&date));
        let first = |today: &str, min: Option<&str>, max: Option<&str>| {
            first_day(day(today), min.map(moment), max.map(moment), Some(&booked))
        };
        assert_eq!(
            first_day(day("2026-03-18"), None, None, None),
            Some(day("2026-03-18"))
        );
        assert_eq!(first("2026-03-17", None, None), Some(day("2026-03-17")));
        assert_eq!(first("2026-03-18", None, None), Some(day("2026-03-20")));
        // From the first day that min allows, and never past max.
        assert_eq!(
            first("2026-03-01", Some("2026-03-18T10:00"), None),
            Some(day("2026-03-20"))
        );
        assert_eq!(first("2026-03-18", None, Some("2026-03-19T10:00")), None);
        // Today outside of them is held to the closest moment, as without a day that is booked.
        assert_eq!(
            first("2026-05-01", None, Some("2026-03-12T10:00")),
            Some(day("2026-05-01"))
        );
        let never: DayRule = Rc::new(|_| true);
        assert_eq!(first_day(day("2026-03-18"), None, None, Some(&never)), None);
    }
}
