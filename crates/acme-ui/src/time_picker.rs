//! A field for choosing a time of day, from times a step apart.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{
    App, ElementId, IntoElement, Refineable as _, RenderOnce, SharedString, StyleRefinement,
    Styled, Window,
};

use crate::base::ext::*;
use crate::calendar_locale::CalendarLocale;
use crate::choices::ClearHandler;
use crate::components::ControlSize;
use crate::overlays::{Select, SelectOption};

/// Minutes from one time a picker offers to the next, unless it is given a step.
pub const DEFAULT_STEP: u32 = 30;

const MINUTES_IN_DAY: u32 = 24 * 60;

/// Minutes after midnight of a strict `HH:MM` time on a 24-hour clock, or `None`.
pub fn parse_time(value: &str) -> Option<u32> {
    let (hours, minutes) = value.split_once(':')?;
    if hours.len() != 2 || minutes.len() != 2 {
        return None;
    }
    let (hours, minutes) = (hours.parse::<u32>().ok()?, minutes.parse::<u32>().ok()?);
    (hours < 24 && minutes < 60).then_some(hours * 60 + minutes)
}

/// Minutes after midnight written as `HH:MM`.
pub fn iso_time(minutes: u32) -> String {
    format!("{:02}:{:02}", minutes / 60, minutes % 60)
}

/// The times a picker offers, in minutes after midnight: from `min` to `max`, `step` apart. A
/// step of none, or of more than a day, is taken as 30. A chosen time between two steps, or
/// outside them, is offered too, in its place, so the field and the list both show it. The
/// same as the web libraries' `timeOptions`.
pub fn time_minutes(
    min: Option<&str>,
    max: Option<&str>,
    step: u32,
    value: Option<&str>,
) -> Vec<u32> {
    let first = min.and_then(parse_time).unwrap_or(0);
    let last = max.and_then(parse_time).unwrap_or(MINUTES_IN_DAY - 1);
    let every = if (1..=MINUTES_IN_DAY).contains(&step) {
        step
    } else {
        DEFAULT_STEP
    };
    let mut times: Vec<u32> = (first..=last).step_by(every as usize).collect();
    if let Some(chosen) = value.and_then(parse_time)
        && !times.contains(&chosen)
    {
        times.push(chosen);
        times.sort_unstable();
    }
    times
}

type TimeHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// A field for choosing a time of day. Closed, it looks like a Select with a clock: the chosen
/// time on the system locale's own clock ("9:30 AM", "09:30"). Pressed, it opens the times from
/// `min` to `max`, `step` minutes apart, under itself, with the chosen one in view and checked;
/// choosing one calls `on_change` with it as `HH:MM` on a 24-hour clock and closes the list.
///
/// It is a Select of those times, and its list moves, searches and closes as a Select's does.
#[derive(IntoElement)]
pub struct TimePicker {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    value: Option<SharedString>,
    min: Option<SharedString>,
    max: Option<SharedString>,
    step: u32,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_change: Option<TimeHandler>,
    clearable: bool,
    on_clear: Option<ClearHandler>,
    locale: Option<CalendarLocale>,
    size: ControlSize,
}

impl TimePicker {
    /// The label is drawn above the field and names it for assistive technology.
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            label: label.into(),
            value: None,
            min: None,
            max: None,
            step: DEFAULT_STEP,
            placeholder: None,
            description: None,
            error: None,
            disabled: false,
            on_change: None,
            clearable: false,
            on_clear: None,
            locale: None,
            size: ControlSize::Md,
        }
    }

    /// The chosen time, as `HH:MM` on a 24-hour clock. None is chosen unless this is set.
    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    /// The first time offered, as `HH:MM`. Midnight unless set.
    pub fn min(mut self, min: impl Into<SharedString>) -> Self {
        self.min = Some(min.into());
        self
    }

    /// The last time that may be offered, as `HH:MM`. A minute to midnight unless set.
    pub fn max(mut self, max: impl Into<SharedString>) -> Self {
        self.max = Some(max.into());
        self
    }

    /// Minutes from one time offered to the next, from `min`. 30 unless set.
    pub const fn step(mut self, minutes: u32) -> Self {
        self.step = minutes;
        self
    }

    /// Shown in the field while no time is chosen.
    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// Replaces the description while there is one.
    pub fn error(mut self, error: Option<impl Into<SharedString>>) -> Self {
        self.error = error.map(Into::into);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Called with the time that was chosen, as `HH:MM`. The picker does not choose by itself:
    /// the handler decides. Takes a reference, so `cx.listener` fits.
    pub fn on_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the time away, while there is one. It calls
    /// [`on_clear`](Self::on_clear).
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    /// Called when the person takes the time away with the control of `.clearable(true)`. Takes
    /// a reference, so `cx.listener` fits.
    pub fn on_clear(mut self, handler: impl Fn(&(), &mut Window, &mut App) + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }

    /// Shows the times on the clock of a locale (`en-US`, `ko-KR`) rather than the system's.
    pub fn locale(mut self, tag: &str) -> Self {
        self.locale = Some(CalendarLocale::from_tag(tag));
        self
    }
}

impl crate::base::TimePickerBaseExt for TimePicker {
    fn field_size(mut self, size: ControlSize) -> Self {
        self.size = size;
        self
    }
}

impl Styled for TimePicker {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for TimePicker {
    fn render(self, _window: &mut Window, _cx: &mut App) -> impl IntoElement {
        let locale = self.locale.unwrap_or_else(CalendarLocale::system);
        let options = time_minutes(
            self.min.as_deref(),
            self.max.as_deref(),
            self.step,
            self.value.as_deref(),
        )
        .into_iter()
        .map(|minutes| SelectOption::new(iso_time(minutes), locale.time(minutes)));
        let mut select = Select::new(self.id, self.label, options)
            .field_icon(tokens::Icon::Clock)
            .field_size(self.size)
            .clearable(self.clearable)
            .disabled(self.disabled)
            .error(self.error);
        if let Some(value) = self.value {
            select = select.value(value);
        }
        if let Some(placeholder) = self.placeholder {
            select = select.placeholder(placeholder);
        }
        if let Some(description) = self.description {
            select = select.description(description);
        }
        if let Some(on_change) = self.on_change {
            select = select.on_change(move |value, window, cx| on_change(value, window, cx));
        }
        if let Some(on_clear) = self.on_clear {
            select = select.on_clear(move |event, window, cx| on_clear(event, window, cx));
        }
        // The app's style, after the select's own.
        select.style().refine(&self.style);
        select
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_time_is_read_only_as_hh_mm_on_a_24_hour_clock() {
        assert_eq!(parse_time("09:30"), Some(570));
        assert_eq!(parse_time("23:59"), Some(1439));
        assert_eq!(parse_time("24:00"), None);
        assert_eq!(parse_time("9:30"), None);
        assert_eq!(iso_time(570), "09:30");
    }

    #[test]
    fn the_times_run_from_min_to_max_a_step_apart() {
        assert_eq!(
            time_minutes(Some("08:00"), Some("10:00"), 45, None),
            [480, 525, 570]
        );
        assert_eq!(time_minutes(None, None, DEFAULT_STEP, None).len(), 48);
        assert_eq!(time_minutes(None, None, 0, None).len(), 48);
    }

    #[test]
    fn a_chosen_time_off_the_steps_is_offered_in_its_place() {
        assert_eq!(
            time_minutes(Some("09:00"), Some("10:00"), 30, Some("09:10")),
            [540, 550, 570, 600]
        );
    }

    #[test]
    fn a_time_is_shown_on_the_locale_clock() {
        assert_eq!(
            CalendarLocale::from_tag("en-US").time(14 * 60 + 5),
            "2:05 PM"
        );
        assert_eq!(CalendarLocale::from_tag("en-GB").time(14 * 60 + 5), "14:05");
        assert_eq!(CalendarLocale::from_tag("de-DE").time(9 * 60), "09:00");
    }
}
