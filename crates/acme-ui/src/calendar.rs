//! Inline calendar grid for choosing a single day without opening a popup or sheet.

use std::rc::Rc;

use acme_tokens as tokens;
use chrono::{Datelike as _, Local, NaiveDate};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, ParentElement as _, Refineable as _,
    RenderOnce, Role, SharedString, StatefulInteractiveElement as _, StyleRefinement, Styled,
    Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::calendar_locale::CalendarLocale;
use crate::color;
use crate::date_picker::{
    DateHandler, DayRule, initial_month, month_button_enabled, month_weeks, page_months,
};
use crate::direction;
use crate::icon_button;
use crate::labels;
use crate::palette;
use crate::theme;

#[derive(IntoElement)]
pub struct Calendar {
    id: ElementId,
    label: SharedString,
    value: Option<NaiveDate>,
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
    is_date_unavailable: Option<DayRule>,
    disabled: bool,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    on_change: Option<DateHandler>,
    style: StyleRefinement,
}

impl Calendar {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            value: None,
            min: None,
            max: None,
            is_date_unavailable: None,
            disabled: false,
            previous_label: None,
            next_label: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn value(mut self, value: Option<NaiveDate>) -> Self {
        self.value = value;
        self
    }

    pub const fn min(mut self, min: NaiveDate) -> Self {
        self.min = Some(min);
        self
    }

    pub const fn max(mut self, max: NaiveDate) -> Self {
        self.max = Some(max);
        self
    }

    /// Whether a day cannot be chosen, though it is between `min` and `max`: one that is booked, or
    /// a day of the weekend. It is shown as the days outside them are, and the keys move over it.
    pub fn is_date_unavailable(mut self, rule: impl Fn(NaiveDate) -> bool + 'static) -> Self {
        self.is_date_unavailable = Some(Rc::new(rule));
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub fn on_change(
        mut self,
        handler: impl Fn(&NaiveDate, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for Calendar {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Calendar {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let colors = palette(cx);
        let dir = direction(cx);
        let l = labels(cx);
        let locale = CalendarLocale::system();
        let today = Local::now().date_naive();
        let initial = initial_month(self.value, today, self.min, self.max);

        let month_state =
            window.use_keyed_state((self.id.clone(), "month"), cx, move |_window, _cx| initial);
        let visible_month = *month_state.read(cx);

        let prev_label = self.previous_label.unwrap_or(l.previous_month);
        let next_label = self.next_label.unwrap_or(l.next_month);
        let prev_enabled =
            !self.disabled && month_button_enabled(visible_month, -1, self.min, self.max);
        let next_enabled =
            !self.disabled && month_button_enabled(visible_month, 1, self.min, self.max);

        let min = self.min;
        let max = self.max;
        let prev_state = month_state.clone();
        let next_state = month_state;

        let prev_btn = icon_button(
            (self.id.clone(), "prev"),
            tokens::Icon::ChevronLeft,
            prev_label,
        )
        .variant(ButtonVariant::Ghost)
        .control_size(ControlSize::Sm)
        .disabled(!prev_enabled)
        .on_click(move |_, _, cx| {
            prev_state.update(cx, |m, cx| {
                let (first, _, _) = page_months(*m, *m, -1, 1, min, max);
                *m = first;
                cx.notify();
            });
        });

        let next_btn = icon_button(
            (self.id.clone(), "next"),
            tokens::Icon::ChevronRight,
            next_label,
        )
        .variant(ButtonVariant::Ghost)
        .control_size(ControlSize::Sm)
        .disabled(!next_enabled)
        .on_click(move |_, _, cx| {
            next_state.update(cx, |m, cx| {
                let (first, _, _) = page_months(*m, *m, 1, 1, min, max);
                *m = first;
                cx.notify();
            });
        });

        let header = div()
            .flex()
            .flex_row_in(dir)
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(prev_btn)
            .child(
                div()
                    .typography(t.typography.body_strong)
                    .text_color(color(colors.date_picker_heading))
                    .child(locale.month_year(visible_month)),
            )
            .child(next_btn);

        let cell = t.pointer.calendar_day;
        let weekdays = locale.weekdays();
        let mut weekday_row = div().flex().flex_row_in(dir).gap(px(t.space.s1));
        for (short, _) in &weekdays {
            weekday_row = weekday_row.child(
                div()
                    .w(px(cell))
                    .h(px(t.space.s6))
                    .flex()
                    .items_center()
                    .justify_center()
                    .typography(t.typography.detail)
                    .text_color(color(colors.date_picker_weekday))
                    .child(short.clone()),
            );
        }

        let weeks = month_weeks(
            visible_month.year(),
            visible_month.month(),
            locale.first_weekday(),
        );
        let mut grid = div()
            .id((self.id.clone(), "grid"))
            .role(Role::Grid)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .child(weekday_row);

        for (week_idx, week) in weeks.into_iter().enumerate() {
            let mut row = div()
                .id((
                    self.id.clone(),
                    SharedString::from(format!("row-{week_idx}")),
                ))
                .role(Role::Row)
                .flex()
                .flex_row_in(dir)
                .gap(px(t.space.s1));
            for (day_idx, slot) in week.into_iter().enumerate() {
                let Some(day) = slot else {
                    row = row.child(div().w(px(cell)).h(px(cell)));
                    continue;
                };
                let out_of_range = min.is_some_and(|lo| day < lo) || max.is_some_and(|hi| day > hi);
                let unavailable = self.is_date_unavailable.as_ref().is_some_and(|is| is(day));
                let day_disabled = self.disabled || out_of_range || unavailable;
                let selected = self.value == Some(day);
                let is_today = day == today;

                let mut btn = div()
                    .id((
                        self.id.clone(),
                        SharedString::from(format!("day-{week_idx}-{day_idx}")),
                    ))
                    .role(Role::Button)
                    .aria_label(locale.long(day))
                    .w(px(cell))
                    .h(px(cell))
                    .rounded(px(t.radius.md))
                    .flex()
                    .items_center()
                    .justify_center()
                    .typography(t.typography.detail)
                    .when(selected, |el| {
                        el.bg(color(colors.date_picker_selected_background))
                            .text_color(color(colors.date_picker_selected_text))
                    })
                    .when(!selected && day_disabled, |el| {
                        el.text_color(color(colors.date_picker_disabled_text))
                    })
                    .when(!selected && !day_disabled && is_today, |el| {
                        el.border_1()
                            .border_color(color(colors.date_picker_today_border))
                            .text_color(color(colors.date_picker_today_text))
                    })
                    .when(!selected && !day_disabled && !is_today, |el| {
                        el.text_color(color(colors.date_picker_day_text))
                    })
                    .when(!day_disabled, |el| {
                        let hover_bg = if selected {
                            colors.date_picker_selected_background_hover
                        } else {
                            colors.date_picker_day_background_hover
                        };
                        el.cursor_pointer().hover(move |s| s.bg(color(hover_bg)))
                    })
                    .child(day.day().to_string());

                if !day_disabled && let Some(on_change) = self.on_change.clone() {
                    btn = btn.on_click(move |_, window, cx| on_change(&day, window, cx));
                }

                row = row.child(btn);
            }
            grid = grid.child(row);
        }

        let mut root = div()
            .id(self.id)
            .flex()
            .flex_col()
            .gap(px(t.space.s3))
            .p(px(t.space.s3))
            .rounded(px(t.radius.lg))
            .bg(color(colors.date_picker_background))
            .border_1()
            .border_color(color(colors.border_default))
            .child(header)
            .child(grid);

        root.style().refine(&self.style);
        root
    }
}
