//! Selection, date, time, and color picker components:
//! [`Select`], [`Combobox`], [`DatePicker`], [`DateRangePicker`], [`TimePicker`],
//! [`DateTimePicker`], [`ColorPicker`].
//!
//! `Select` and `Combobox` virtualize long option lists with `nsh_core::prelude::list`
//! so 10,000+ options mount only the visible viewport rows (`O(viewport)`).

use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

use acme_tokens as tokens;
use chrono::{Datelike as _, Months, NaiveDate, TimeDelta, Weekday};
use nsh_core::element::{StyleRefinement, after_render};
use nsh_core::prelude::*;
use nsh_core::time::now;
use unicode_normalization::UnicodeNormalization as _;

use crate::a11y::{Said, apply_style, styled_root};
use crate::components::buttons::{ButtonVariant, button};
use crate::components::choices::{
    ChoiceField, Clear, OptionLine, STEPS, Step, Typed, group_line, opening_line, option_lines,
    option_row, popup_height, sheet_height, step_line,
};
use crate::components::inputs::{from_field, tag_pill};
use crate::components::media::{IconSize, icon};
use crate::components::sheet::{Row, SheetOptions, row, sheet};
use crate::defaults::defaults;
use crate::direction;
use crate::formats::{
    first_weekday, locale_tag, long_date, medium_date, month_year, parse_time, time_of_day,
    twelve_hour, weekdays,
};
use crate::labels::labels;
use crate::rows::rows_of;
use crate::theme::{Input, TypographyExt as _, active_hsla, input, sizes, theme, token_color};

/// Folds diacritics via Unicode NFD for accent-insensitive filtering, of a Combobox's options and
/// a [`TagInput`](crate::TagInput)'s suggestions.
pub(crate) fn fold_search(input: &str) -> String {
    input
        .nfd()
        .filter(|ch| !unicode_normalization::char::is_combining_mark(*ch))
        .flat_map(char::to_lowercase)
        .collect()
}

/// `text` without the spaces around it.
fn trimmed(text: &str) -> SharedString {
    SharedString::from(text.trim().to_owned())
}

/// An option inside [`Select`] or [`Combobox`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct SelectOption {
    pub value: SharedString,
    pub label: SharedString,
    /// A line of help under the label, in the list only.
    pub description: Option<SharedString>,
    /// Shown and not to be chosen; the keys pass over it.
    #[prop(default)]
    pub disabled: bool,
    /// The name of the group it is listed in. The options of a group are listed together under
    /// it, the groups in the order they are first given.
    pub group: Option<SharedString>,
}

impl SelectOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            description: None,
            disabled: false,
            group: None,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn group(mut self, group: impl Into<SharedString>) -> Self {
        self.group = Some(group.into());
        self
    }
}

/// Dropdown selector with native virtualized list rendering for large option sets. Where a
/// finger presses it, its options open as full list rows of a
/// [`BottomSheet`](crate::BottomSheet) titled with `label`.
pub struct Select {
    label: Option<SharedString>,
    options: Vec<SelectOption>,
    value: Option<SharedString>,
    values: Vec<SharedString>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    multiple: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_values_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    control_height: Option<f32>,
    said: Option<Said>,
    clearable: bool,
    on_clear: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Select {
    pub fn new(options: impl IntoIterator<Item = SelectOption>) -> Self {
        Self {
            label: None,
            options: options.into_iter().collect(),
            value: None,
            values: Vec::new(),
            placeholder: None,
            description: None,
            error: None,
            disabled: false,
            multiple: false,
            on_change: None,
            on_values_change: None,
            control_height: None,
            said: None,
            clearable: false,
            on_clear: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self.multiple = true;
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

    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_values_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the choice away, while there is one. It calls
    /// `on_clear`.
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    pub fn on_clear(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }
}

impl Select {
    /// The height of the field, for a component that is made of one: the control's own unless set.
    pub(crate) const fn control_height(mut self, height: f32) -> Self {
        self.control_height = Some(height);
        self
    }

    /// What a screen reader hears of the field in place of its own label and message: for a
    /// component that is made of it, and shows them once for all its fields.
    pub(crate) fn said(mut self, said: Said) -> Self {
        self.said = Some(said);
        self
    }
}

styled_root!(Select);

impl IntoElement for Select {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let options: Rc<[SelectOption]> = Rc::from(self.options);
        let lines: Rc<[OptionLine]> = Rc::from(option_lines(&options, 0..options.len()));
        let open = signal(false);
        let selected_single = signal(self.value);
        let selected_multi = signal(self.values);
        let multiple = self.multiple;
        let disabled = self.disabled;
        let touch = input() == Input::Touch;
        let placeholder = self.placeholder.unwrap_or_else(|| labels().choose);
        let on_change = self.on_change;
        let on_values = self.on_values_change;
        // The line the keys are on, which Enter chooses.
        let reached = signal(None::<usize>);
        let field = element_ref();

        let opts_for_label = options.clone();
        let trigger_text = move || {
            if multiple {
                let vals = selected_multi.get();
                if vals.is_empty() {
                    placeholder.clone()
                } else {
                    let labels: Vec<&str> = vals
                        .iter()
                        .filter_map(|v| {
                            opts_for_label
                                .iter()
                                .find(|o| &o.value == v)
                                .map(|o| o.label.as_str())
                        })
                        .collect();
                    SharedString::from(labels.join(", "))
                }
            } else {
                selected_single
                    .get()
                    .and_then(|v| {
                        opts_for_label
                            .iter()
                            .find(|o| o.value == v)
                            .map(|o| o.label.clone())
                    })
                    .unwrap_or_else(|| placeholder.clone())
            }
        };

        let clear = self.clearable.then(|| {
            let (on_values, on_clear) = (on_values.clone(), self.on_clear);
            Clear::new(
                self.label.as_ref(),
                move || {
                    if multiple {
                        selected_multi.with(|values| !values.is_empty())
                    } else {
                        selected_single.with(Option::is_some)
                    }
                },
                move || {
                    if multiple {
                        selected_multi.set(Vec::new());
                        if let Some(cb) = &on_values {
                            cb(Vec::new());
                        }
                    } else {
                        selected_single.set(None);
                    }
                    if let Some(cb) = &on_clear {
                        cb();
                    }
                },
            )
        });
        let said = self.said.unwrap_or_else(|| {
            Said::of(
                self.label.as_ref(),
                self.description.as_ref(),
                self.error.as_ref(),
            )
        });
        // The line of the option that is chosen, if it can be.
        let line_of_choice = {
            let (options, lines) = (options.clone(), lines.clone());
            move || {
                selected_single.with_untracked(|value| {
                    lines.iter().position(|line| {
                        matches!(line, OptionLine::Option(at)
                            if Some(&options[*at].value) == value.as_ref())
                    })
                })
            }
        };
        let show = {
            let (options, lines, line_of_choice) =
                (options.clone(), lines.clone(), line_of_choice.clone());
            move || {
                let can = |line: &usize| matches!(lines[*line], OptionLine::Option(at) if !options[at].disabled);
                reached.set(line_of_choice().filter(can));
                open.set(true);
            }
        };
        let trigger = ChoiceField {
            said,
            height: self.control_height,
            disabled,
            icon: tokens::Icon::ChevronsUpDown,
            open,
            clear,
            field,
        }
        .build(trigger_text, {
            let show = show.clone();
            move || {
                if open.get_untracked() {
                    open.set(false);
                } else {
                    show();
                }
            }
        });

        // What a press on an option does, and whether an option is chosen: the same for the
        // rows of the popup and of the sheet.
        let choose: Rc<dyn Fn(&SharedString)> = Rc::new(move |val| {
            if multiple {
                let next = selected_multi.with_untracked(|cur| {
                    let mut v = cur.clone();
                    if let Some(pos) = v.iter().position(|x| x == val) {
                        v.remove(pos);
                    } else {
                        v.push(val.clone());
                    }
                    v
                });
                selected_multi.set(next.clone());
                if let Some(cb) = &on_values {
                    cb(next);
                }
            } else {
                selected_single.set(Some(val.clone()));
                // Several are chosen one after another, so only a single choice closes it.
                open.set(false);
                if let Some(cb) = &on_change {
                    cb(val.clone());
                }
            }
        });
        let chosen = move |val: &SharedString| {
            if multiple {
                selected_multi.with(|v| v.contains(val))
            } else {
                selected_single.with(|v| v.as_ref() == Some(val))
            }
        };

        let around = element_ref();
        let dropdown = if touch {
            // Full list rows in a sheet titled with the label, instead of a popup as wide as
            // the field.
            let count = lines.len();
            let height = sheet_height(&lines);
            let listed = lines.clone();
            let rows = move || {
                let (opts, lines, choose) = (options.clone(), listed.clone(), choose.clone());
                rows_of(count, move |pos: Position| {
                    let at = pos.index();
                    let opt = match &lines[at] {
                        OptionLine::Group(name) => {
                            return group_line(at, name.as_ref(), t.space.s2);
                        }
                        OptionLine::New(_) => return view().into_element(),
                        OptionLine::Option(index) => &opts[*index],
                    };
                    let val = opt.value.clone();
                    let val_check = opt.value.clone();
                    let choose = choose.clone();
                    row(
                        Row {
                            description: opt.description.clone(),
                            disabled: opt.disabled,
                            ..Row::new(opt.label.clone())
                        },
                        Some(Rc::new(move || chosen(&val_check))),
                        move || choose(&val),
                    )
                })
                .estimated_item_size(px(s.list_row))
                .w_full()
                .h(px(height))
            };
            let content = when(
                move || open.get(),
                move || {
                    if multiple {
                        rows().into_element()
                    } else {
                        // A long list (a day's times) opens with the chosen option in view, so it
                        // is made again when the choice changes.
                        let (rows, lines) = (rows.clone(), lines.clone());
                        let line_of_choice = line_of_choice.clone();
                        dynamic(move || {
                            selected_single.with(|_| ());
                            let at = line_of_choice().map(|line| opening_line(&lines, line));
                            match at {
                                Some(at) => rows().initial_scroll_index(at),
                                None => rows(),
                            }
                        })
                        .into_element()
                    }
                },
            );
            sheet(
                move || open.get(),
                Rc::new(move || open.set(false)),
                SheetOptions {
                    title: self.label.clone(),
                    ..SheetOptions::default()
                },
                content,
            )
        } else {
            let list = element_ref();
            let labels: Rc<[String]> = lines
                .iter()
                .map(|line| match line {
                    OptionLine::Option(at) if !options[*at].disabled => {
                        fold_search(&options[*at].label)
                    }
                    _ => String::new(),
                })
                .collect();
            let go: Rc<dyn Fn(usize)> = {
                let (options, lines) = (options.clone(), lines.clone());
                Rc::new(move |line| {
                    reached.set(Some(line));
                    list.scroll_to_index(line as u32, percentage(0.5), px(0.0), false);
                    if let OptionLine::Option(at) = lines[line] {
                        // The focus stays in the field, so nothing else says where the keys are.
                        announce_for_accessibility(options[at].label.to_string());
                    }
                })
            };
            let within = signal(false);
            let over = signal(false);
            around.on_focus_in(move || within.set(true));
            around.on_focus_out(move || {
                within.set(false);
                // A press on the list may take the focus before it lifts.
                if !over.get_untracked() {
                    open.set(false);
                }
            });
            let from_field = KeyOptions {
                for_focus: true,
                ..KeyOptions::default()
            };
            {
                let (options, lines, go) = (options.clone(), lines.clone(), go.clone());
                effect(move || {
                    if disabled || !(open.get() || within.get()) {
                        return;
                    }
                    for (key, step) in STEPS {
                        if !open.get() && matches!(step, Step::First | Step::Last) {
                            continue;
                        }
                        let (options, lines) = (options.clone(), lines.clone());
                        let (go, show) = (go.clone(), show.clone());
                        let repeat = KeyOptions {
                            repeat: true,
                            ..from_field
                        };
                        on_key_with(key, repeat, move |_| {
                            let mut from = reached.get_untracked();
                            if !open.get_untracked() {
                                show();
                                from = reached.get_untracked();
                                if from.is_some() {
                                    // It opens on the chosen option.
                                    return;
                                }
                            }
                            if let Some(line) = step_line(&options, &lines, from, step, false) {
                                go(line);
                            }
                        });
                    }
                });
            }
            when(
                move || open.get(),
                move || {
                    let opts = options.clone();
                    let count = lines.len();
                    let choose = choose.clone();
                    let height = popup_height(&opts, &lines);
                    on_key_with("escape", from_field, move |_| open.set(false));
                    // Typing the start of an option moves to it, as the hour does in a list of
                    // times.
                    {
                        let (labels, go) = (labels.clone(), go.clone());
                        let typed = RefCell::new(Typed::default());
                        on_key_char(KeyOptions::default(), move |text| {
                            let from = reached.get_untracked();
                            let to = typed.borrow_mut().jump(text, now(), &labels, from);
                            if let Some(line) = to {
                                go(line);
                            }
                        });
                    }
                    {
                        let (opts, lines, choose) = (opts.clone(), lines.clone(), choose.clone());
                        effect(move || {
                            let Some(OptionLine::Option(at)) =
                                reached.get().map(|line| lines[line].clone())
                            else {
                                return;
                            };
                            for key in ["enter", "space"] {
                                let (opts, choose) = (opts.clone(), choose.clone());
                                on_key_with(key, from_field, move |_| choose(&opts[at].value));
                            }
                        });
                    }
                    // Gone from under the pointer, the list hears no leave.
                    cleanup(move || {
                        over.try_set(false);
                    });
                    // A long list opens with the chosen option in view.
                    let at = line_of_choice().map_or(0, |line| opening_line(&lines, line));
                    let lines = lines.clone();
                    view()
                        .w_full()
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.background_raised))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .overflow_hidden()
                        .on_mouse_enter(move |_: &MouseEvent| over.set(true))
                        .on_mouse_leave(move |_: &MouseEvent| over.set(false))
                        .child(
                            rows_of(count, move |pos: Position| {
                                let at = pos.index();
                                let opt = match &lines[at] {
                                    OptionLine::Group(name) => {
                                        return group_line(at, name.as_ref(), t.space.s3);
                                    }
                                    OptionLine::Option(index) => &opts[*index],
                                    OptionLine::New(_) => return view().into_element(),
                                };
                                let val = opt.value.clone();
                                let val_check = opt.value.clone();
                                let choose = choose.clone();
                                option_row(
                                    opt,
                                    move || chosen(&val_check),
                                    move || reached.get() == Some(at),
                                    move || choose(&val),
                                )
                                .into_element()
                            })
                            .role(AccessibilityRole::Listbox)
                            .element_ref(&list)
                            .estimated_item_size(px(s.control_sm))
                            .initial_scroll_index(at)
                            .w_full()
                            .h(px(height)),
                        )
                        .into_element()
                },
            )
            .into_element()
        };

        let mut col = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s1))
            .element_ref(&around);
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(trigger).child(dropdown);
        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        } else if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

/// The value of the option that creates one. No option of an app has it.
const CREATE_VALUE: &str = "acme:create";

/// The offer to create an option of `name`, as an option of a [`Combobox`]'s list.
fn new_option(name: &str) -> SelectOption {
    SelectOption::new(CREATE_VALUE, labels().create_option.replace("{name}", name))
}

/// Draws the option on a line of a [`Combobox`]'s list.
type OptionDrawing = Rc<dyn Fn(&SelectOption, usize) -> AnyElement>;

/// The frame of the field a [`Combobox`] is typed in. The tags of several choices make it higher.
fn choice_frame(disabled: bool, invalid: bool) -> View {
    let t = theme();
    view()
        .flex_row()
        .items_center()
        .gap(px(t.space.s2))
        .w_full()
        .min_h(px(sizes().control_md))
        .px(px(t.space.s3))
        .rounded(px(t.radius.md))
        .bg(if disabled {
            token_color(|c| c.background_disabled)
        } else {
            token_color(|c| c.field_background)
        })
        .border_1()
        .border_color(if invalid {
            token_color(|c| c.status_danger)
        } else {
            token_color(|c| c.field_border)
        })
}

/// Filterable autocomplete dropdown with Unicode NFD accent-insensitive search and
/// native `list()` virtualization. Where a finger presses it, it looks like a [`Select`] and
/// opens a [`BottomSheet`](crate::BottomSheet) titled with `label`, a search field over its
/// options as full list rows.
///
/// With `on_create`, a row after the matches offers to create an option named as what is typed,
/// while no option has that name.
pub struct Combobox {
    label: Option<SharedString>,
    options: Reactive<Vec<SelectOption>>,
    value: Option<SharedString>,
    values: Vec<SharedString>,
    chosen: Option<Reactive<Vec<SharedString>>>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    empty_label: Option<SharedString>,
    disabled: bool,
    multiple: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_values_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    clearable: bool,
    on_clear: Option<Rc<dyn Fn()>>,
    filter: bool,
    loading: Reactive<bool>,
    on_query_change: Option<Rc<dyn Fn(SharedString)>>,
    on_create: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl Combobox {
    pub fn new(options: impl IntoIterator<Item = SelectOption>) -> Self {
        Self {
            label: None,
            options: Reactive::Static(options.into_iter().collect()),
            value: None,
            values: Vec::new(),
            chosen: None,
            placeholder: None,
            description: None,
            error: None,
            empty_label: None,
            disabled: false,
            multiple: false,
            on_change: None,
            on_values_change: None,
            clearable: false,
            on_clear: None,
            filter: true,
            loading: Reactive::Static(false),
            on_query_change: None,
            on_create: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self.multiple = true;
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

    pub fn empty_label(mut self, label: impl Into<SharedString>) -> Self {
        self.empty_label = Some(label.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_values_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the choice away, while there is one. It calls
    /// `on_clear`.
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    pub fn on_clear(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }

    /// The options as a signal or a closure gives them, in place of those of `new`: for an app
    /// that searches by itself, whose answers come while the list is open.
    pub fn options(mut self, options: impl IntoReactive<Vec<SelectOption>>) -> Self {
        self.options = options.into_reactive();
        self
    }

    /// Off, the options show as they are given, whatever is typed: for an app that searches by
    /// itself, such as on a server, as `on_query_change` tells it what is typed.
    pub const fn filter(mut self, filter: bool) -> Self {
        self.filter = filter;
        self
    }

    /// While the app gets the options: an empty list says so, in place of saying that nothing
    /// matches. Options that are already listed stay until others come.
    pub fn loading(mut self, loading: impl IntoReactive<bool>) -> Self {
        self.loading = loading.into_reactive();
        self
    }

    /// Hears what is typed each time it changes, and that it is empty once the list closes.
    pub fn on_query_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_query_change = Some(Rc::new(handler));
        self
    }

    /// What is chosen as a signal or a closure gives it, which the field follows: for an app that
    /// chooses by itself too, such as an option it has just made. Without `multiple` only the
    /// first of them counts. `value` and `values` are what is chosen at the start.
    pub fn chosen(mut self, chosen: impl IntoReactive<Vec<SharedString>>) -> Self {
        self.chosen = Some(chosen.into_reactive());
        self
    }

    /// Called with what was typed when the person chooses to create an option of it. The app adds
    /// it to `options` and chooses it with `chosen`. Not offered while `loading`.
    pub fn on_create(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_create = Some(Rc::new(handler));
        self
    }
}

styled_root!(Combobox);

impl IntoElement for Combobox {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let touch = input() == Input::Touch;
        let given = self.options;
        let options = computed(move || -> Rc<[SelectOption]> { Rc::from(given.get()) });
        // What is typed, while something is: otherwise the field shows the choice.
        let typed = signal(None::<SharedString>);
        let open = signal(false);
        let multiple = self.multiple;
        let (value, values) = match &self.chosen {
            Some(chosen) => {
                let chosen = untracked(|| chosen.get());
                (chosen.first().cloned(), chosen)
            }
            None => (self.value, self.values),
        };
        let selected_single = signal(value);
        let selected_multi = signal(values);
        if let Some(chosen) = self.chosen {
            effect(move || {
                let chosen = chosen.get();
                if multiple {
                    selected_multi.set(chosen);
                } else {
                    selected_single.set(chosen.into_iter().next());
                }
            });
        }
        let disabled = self.disabled;
        let filter = self.filter;
        let loading = self.loading;
        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let on_change = self.on_change;
        let on_values = self.on_values_change;
        let field = element_ref();

        // Puts `next` in the search field, and tells the app once where that changes the search.
        let search: Rc<dyn Fn(Option<SharedString>)> = {
            let told = RefCell::new(SharedString::from(""));
            let on_query_change = self.on_query_change;
            Rc::new(move |next| {
                let query = next.clone().unwrap_or_default();
                typed.set(next);
                if told.replace(query.clone()) != query
                    && let Some(cb) = &on_query_change
                {
                    cb(query);
                }
            })
        };
        let close = {
            let search = search.clone();
            move || {
                open.set(false);
                search(None);
            }
        };

        // What the chosen options are called. An app that searches by itself lists only what
        // answers, so an option chosen from an earlier answer is remembered.
        let known = Rc::new(RefCell::new(HashMap::<SharedString, SharedString>::new()));
        let label_of = {
            let known = known.clone();
            move |value: &SharedString| -> Option<SharedString> {
                let listed = options.with(|options| {
                    let option = options.iter().find(|option| option.value == *value);
                    option.map(|option| option.label.clone())
                });
                if filter {
                    return listed;
                }
                if let Some(label) = listed {
                    known.borrow_mut().insert(value.clone(), label.clone());
                    return Some(label);
                }
                let known = known.borrow().get(value).cloned();
                Some(known.unwrap_or_else(|| value.clone()))
            }
        };

        // The options that match, those that start with what is typed first, as they are listed.
        let lines = {
            let (offered, waits, label_of) =
                (self.on_create.is_some(), loading.clone(), label_of.clone());
            // Not while the options are on their way: the one that is typed may be among them.
            let offers = computed(move || offered && !waits.get());
            let folded = computed(move || -> Rc<[String]> {
                let options = options.get();
                if filter {
                    options.iter().map(|opt| fold_search(&opt.label)).collect()
                } else {
                    Rc::default()
                }
            });
            computed(move || -> Rc<[OptionLine]> {
                let options = options.get();
                // Without the spaces around it, which no name has.
                let name = typed.with(|typed| typed.as_deref().map_or_default(trimmed));
                let needle = fold_search(&name);
                let mut lines = if !filter || needle.is_empty() {
                    option_lines(&options, 0..options.len())
                } else {
                    let folded = folded.get();
                    let (mut starting, mut holding) = (Vec::new(), Vec::new());
                    for (at, label) in folded.iter().enumerate() {
                        if label.starts_with(&needle) {
                            starting.push(at);
                        } else if label.contains(&needle) {
                            holding.push(at);
                        }
                    }
                    option_lines(&options, starting.into_iter().chain(holding))
                };
                if !needle.is_empty() && offers.get() {
                    let named = |label: &str| fold_search(label.trim()) == needle;
                    // An app that searches by itself may not list the one that is chosen.
                    let chosen = selected_multi.with(|values| {
                        values
                            .iter()
                            .any(|v| label_of(v).is_some_and(|label| named(&label)))
                    }) || selected_single.with(|value| {
                        value
                            .as_ref()
                            .and_then(&label_of)
                            .is_some_and(|label| named(&label))
                    });
                    if !chosen && !options.iter().any(|option| named(&option.label)) {
                        // Under the last group it stands apart, as options without a group do.
                        let grouped = |line: &&OptionLine| matches!(line, OptionLine::Group(_));
                        if let Some(OptionLine::Group(Some(_))) = lines.iter().rfind(grouped) {
                            lines.push(OptionLine::Group(None));
                        }
                        lines.push(OptionLine::New(name));
                    }
                }
                Rc::from(lines)
            })
        };

        // What choosing an option does, and whether an option is chosen: the same for the
        // rows of the list under the field and of the sheet.
        let choose: Rc<dyn Fn(&SelectOption)> = {
            let (on_values, search, close) = (on_values.clone(), search.clone(), close.clone());
            let on_create = self.on_create;
            Rc::new(move |opt| {
                if opt.disabled {
                    return;
                }
                if opt.value == CREATE_VALUE {
                    let name =
                        typed.with_untracked(|typed| typed.as_deref().map_or_default(trimmed));
                    if let Some(cb) = &on_create {
                        cb(name);
                    }
                    if multiple {
                        search(None);
                    } else {
                        close();
                    }
                    return;
                }
                known
                    .borrow_mut()
                    .insert(opt.value.clone(), opt.label.clone());
                if multiple {
                    let next = selected_multi.with_untracked(|cur| {
                        let mut v = cur.clone();
                        if let Some(pos) = v.iter().position(|x| *x == opt.value) {
                            v.remove(pos);
                        } else {
                            v.push(opt.value.clone());
                        }
                        v
                    });
                    selected_multi.set(next.clone());
                    if let Some(cb) = &on_values {
                        cb(next);
                    }
                    // For the next one.
                    search(None);
                } else {
                    selected_single.set(Some(opt.value.clone()));
                    if let Some(cb) = &on_change {
                        cb(opt.value.clone());
                    }
                    close();
                }
            })
        };
        let chosen = move |val: &SharedString| {
            if multiple {
                selected_multi.with(|v| v.contains(val))
            } else {
                selected_single.with(|v| v.as_ref() == Some(val))
            }
        };
        let clear = self.clearable.then(|| {
            let (on_values, on_clear, search) = (on_values.clone(), self.on_clear, search.clone());
            Clear::new(
                self.label.as_ref(),
                move || {
                    if multiple {
                        selected_multi.with(|values| !values.is_empty())
                    } else {
                        selected_single.with(Option::is_some)
                    }
                },
                move || {
                    if multiple {
                        selected_multi.set(Vec::new());
                        if let Some(cb) = &on_values {
                            cb(Vec::new());
                        }
                    } else {
                        selected_single.set(None);
                    }
                    search(None);
                    if let Some(cb) = &on_clear {
                        cb();
                    }
                },
            )
        });

        // A sheet shows the choice in the field that opens it, and not where it searches.
        let field_text = {
            let label_of = label_of.clone();
            move || {
                typed.get().unwrap_or_else(|| {
                    if multiple || touch {
                        return SharedString::from("");
                    }
                    let value = selected_single.get();
                    value.and_then(|value| label_of(&value)).unwrap_or_default()
                })
            }
        };
        let search_input = {
            let search = search.clone();
            nsh_base::input()
                .value(move || field_text().to_string())
                .readonly(disabled)
                .flex_1()
                .typography(t.typography.body)
                .text_color(token_color(|c| c.text_primary))
                .placeholder_color(move || active_hsla(|c| c.text_tertiary))
                .on_change(move |raw: &str| {
                    search(Some(SharedString::from(raw.to_owned())));
                    open.set(true);
                })
        };
        let search_input = said.clone().on(search_input);

        // The list and, while it is empty, what says why: `row` draws the option on a line, and
        // `height` is the list's.
        let empty_lbl = self.empty_label.unwrap_or(l.no_matches);
        let list = element_ref();
        let results = move |row_height: f32,
                            side: f32,
                            height: fn(&[SelectOption], &[OptionLine]) -> f32,
                            row: OptionDrawing| {
            let (empty_lbl, loading_lbl) = (empty_lbl.clone(), l.state_loading.clone());
            let loading = loading.clone();
            let empty = when(
                move || lines.with(|lines| lines.is_empty()),
                move || {
                    let (empty_lbl, loading_lbl) = (empty_lbl.clone(), loading_lbl.clone());
                    let loading = loading.clone();
                    view()
                        .w_full()
                        .p(px(t.space.s3))
                        .child(
                            text(move || {
                                if loading.get() {
                                    loading_lbl.clone()
                                } else {
                                    empty_lbl.clone()
                                }
                            })
                            .role(AccessibilityRole::Status)
                            .typography(t.typography.detail)
                            .text_color(token_color(|c| c.text_secondary)),
                        )
                        .into_element()
                },
            );
            let rows = when(
                move || lines.with(|lines| !lines.is_empty()),
                move || {
                    let row = row.clone();
                    rows_of(
                        move || lines.with(|lines| lines.len()),
                        move |pos: Position| {
                            let at = pos.index();
                            lines.with(|lines| match lines.get(at) {
                                // The rows of a list that got shorter go a moment after it did.
                                None => view().into_element(),
                                Some(OptionLine::Group(name)) => {
                                    group_line(at, name.as_ref(), side)
                                }
                                Some(OptionLine::Option(index)) => options.with(|options| {
                                    options.get(*index).map_or_else(
                                        || view().into_element(),
                                        |option| row(option, at),
                                    )
                                }),
                                Some(OptionLine::New(name)) => row(&new_option(name), at),
                            })
                        },
                    )
                    .role(AccessibilityRole::Listbox)
                    .element_ref(&list)
                    .estimated_item_size(px(row_height))
                    .w_full()
                    .h(move || {
                        px(options.with(|options| lines.with(|lines| height(options, lines))))
                    })
                    .into_element()
                },
            );
            view().w_full().child(empty).child(rows)
        };

        let around = element_ref();
        let (control, surface) = if touch {
            // Closed, it looks like a Select: the options are in a sheet, under a search
            // field at its top, since a list under the field on the page would be hidden by
            // the keyboard the field brings up.
            let placeholder = self.placeholder.clone().unwrap_or_default();
            let summary = move || {
                let shown = if multiple {
                    let labels: Vec<SharedString> =
                        selected_multi.with(|values| values.iter().filter_map(&label_of).collect());
                    let labels: Vec<&str> = labels.iter().map(SharedString::as_str).collect();
                    (!labels.is_empty()).then(|| SharedString::from(labels.join(", ")))
                } else {
                    selected_single.with(|value| label_of(value.as_ref()?))
                };
                shown.unwrap_or_else(|| placeholder.clone())
            };
            let control = ChoiceField {
                said,
                height: None,
                disabled,
                icon: tokens::Icon::ChevronsUpDown,
                open,
                clear,
                field,
            }
            .build(summary, move || open.set(true));

            let submit = choose.clone();
            let mut search_input = search_input
                // The sheet opens with the keyboard up, and its search key takes the first
                // option that can be chosen.
                .auto_focus(true)
                .return_key_type(ReturnKeyType::Search)
                .on_submit(move |_: &str| {
                    let (options, lines) = (options.get_untracked(), lines.get_untracked());
                    let first = step_line(&options, &lines, None, Step::First, false);
                    match first.map(|line| &lines[line]) {
                        Some(OptionLine::Option(at)) => submit(&options[*at]),
                        Some(OptionLine::New(name)) => submit(&new_option(name)),
                        _ => {}
                    }
                });
            if let Some(ph) = self.placeholder {
                search_input = search_input.placeholder(ph.to_string());
            }
            let pick = choose;
            let rows = when(
                move || open.get(),
                move || {
                    let pick = pick.clone();
                    results(
                        s.list_row,
                        t.space.s2,
                        |_, lines| sheet_height(lines),
                        Rc::new(move |opt, _| {
                            let val = opt.value.clone();
                            let picked = opt.clone();
                            let pick = pick.clone();
                            row(
                                Row {
                                    description: opt.description.clone(),
                                    disabled: opt.disabled,
                                    ..Row::new(opt.label.clone())
                                },
                                Some(Rc::new(move || chosen(&val))),
                                move || pick(&picked),
                            )
                        }),
                    )
                    .into_element()
                },
            );
            let surface = sheet(
                move || open.get(),
                Rc::new(close),
                SheetOptions {
                    title: self.label.clone(),
                    ..SheetOptions::default()
                },
                view()
                    .flex_col()
                    .gap(px(t.space.s3))
                    .w_full()
                    .child(choice_frame(disabled, self.error.is_some()).child(search_input))
                    .child(rows),
            );
            (control, surface)
        } else {
            // The option the keys reached. Without one it is the first while something is typed,
            // and else the chosen one.
            let reached = signal(None::<SharedString>);
            let line_of = move |value: &SharedString| {
                options.with(|options| {
                    lines.with(|lines| {
                        lines.iter().position(|line| match line {
                            OptionLine::Group(_) => false,
                            OptionLine::Option(at) => {
                                options[*at].value == *value && !options[*at].disabled
                            }
                            OptionLine::New(_) => *value == CREATE_VALUE,
                        })
                    })
                })
            };
            let active = computed(move || {
                let at = reached.get().and_then(|value| line_of(&value));
                at.or_else(|| {
                    if typed.with(Option::is_some) {
                        options.with(|options| {
                            lines.with(|lines| step_line(options, lines, None, Step::First, false))
                        })
                    } else {
                        line_of(&selected_single.get()?)
                    }
                })
            });
            // The keys start again where the list does.
            effect(move || {
                typed.with(|_| ());
                open.with(|_| ());
                reached.set(None);
            });
            let within = signal(false);
            // The pointer resting on the list or its button keeps it, since a press there may
            // take the focus from the field before it lifts.
            let over = signal(false);
            around.on_focus_in(move || within.set(true));
            around.on_focus_out({
                let close = close.clone();
                move || {
                    within.set(false);
                    if !over.get_untracked() {
                        close();
                    }
                }
            });
            effect(move || {
                if disabled || !(open.get() || within.get()) {
                    return;
                }
                for (key, step) in STEPS {
                    // In a closed field they move the caret.
                    if !open.get() && matches!(step, Step::First | Step::Last) {
                        continue;
                    }
                    let repeat = KeyOptions {
                        repeat: true,
                        ..from_field()
                    };
                    on_key_with(key, repeat, move |_| {
                        let from = active.get_untracked();
                        if !open.get_untracked() {
                            open.set(true);
                            if from.is_some() {
                                // It opens on the chosen option.
                                return;
                            }
                        }
                        let (options, lines) = (options.get_untracked(), lines.get_untracked());
                        let to = step_line(&options, &lines, from, step, true);
                        let Some(line) = to else {
                            return;
                        };
                        let option = match &lines[line] {
                            OptionLine::Group(_) => return,
                            OptionLine::Option(at) => options[*at].clone(),
                            OptionLine::New(name) => new_option(name),
                        };
                        reached.set(Some(option.value));
                        list.scroll_to_index(line as u32, percentage(0.5), px(0.0), false);
                        announce_for_accessibility(option.label.to_string());
                    });
                }
            });

            let invalid = said.invalid;
            let mut search_input = search_input
                .role(AccessibilityRole::Combobox)
                .accessibility_state(move || AccessibilityState {
                    invalid,
                    expanded: Some(open.get()),
                    has_popup: true,
                    ..AccessibilityState::default()
                })
                .element_ref(&field)
                // Enter chooses, and leaves the focus for what is typed next.
                .submit_behavior(SubmitBehavior::Submit);
            if let Some(ph) = self.placeholder {
                search_input = search_input.placeholder(ph.to_string());
            }
            let toggle = {
                let close = close.clone();
                nsh_base::button()
                    .disabled(disabled)
                    .accessibility_label(said.name)
                    .expanded(move || Some(open.get()))
                    .has_popup(true)
                    .size(px(s.icon_md))
                    .items_center()
                    .justify_center()
                    .on_press(move |(): &()| {
                        if disabled {
                            return;
                        }
                        if open.get_untracked() {
                            close();
                        } else {
                            open.set(true);
                        }
                        field.focus();
                    })
                    .child(
                        icon(tokens::Icon::ChevronsUpDown)
                            .icon_size(IconSize::Sm)
                            .text_color(token_color(|c| c.text_secondary)),
                    )
            };
            let toggle = view()
                .on_mouse_enter(move |_: &MouseEvent| over.set(true))
                .on_mouse_leave(move |_: &MouseEvent| over.set(false))
                .child(toggle);
            let frame = choice_frame(disabled, self.error.is_some());
            let inside = if multiple {
                let set_values: Rc<dyn Fn(Vec<SharedString>)> = Rc::new(move |values| {
                    selected_multi.set(values.clone());
                    if let Some(cb) = &on_values {
                        cb(values);
                    }
                });
                let remove = {
                    let set_values = set_values.clone();
                    move |value: &SharedString| {
                        let mut values = selected_multi.get_untracked();
                        values.retain(|known| known != value);
                        set_values(values);
                        field.focus();
                    }
                };
                let pills = each(
                    move || {
                        selected_multi.with(|values| {
                            let tag = |value: &SharedString| {
                                label_of(value).map(|label| (value.clone(), label))
                            };
                            values.iter().filter_map(tag).collect::<Vec<_>>()
                        })
                    },
                    |tag: &(SharedString, SharedString)| tag.clone(),
                    move |tag, _| {
                        let (value, label) = tag.get();
                        let remove = remove.clone();
                        tag_pill(label, &labels().remove_item, disabled, move || {
                            remove(&value);
                        })
                    },
                );
                // While there is nothing in the field for the key to remove.
                let last = when(
                    move || {
                        !disabled
                            && within.get()
                            && typed.with(|typed| typed.as_deref().is_none_or(str::is_empty))
                            && selected_multi.with(|values| !values.is_empty())
                    },
                    move || {
                        let set_values = set_values.clone();
                        on_key_with("backspace", from_field(), move |_| {
                            let mut values = selected_multi.get_untracked();
                            values.pop();
                            set_values(values);
                        });
                        view().into_element()
                    },
                );
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap(px(t.space.s1))
                    .flex_1()
                    .py(px(t.space.s1))
                    .child(pills)
                    .child(search_input.min_w(px(80.0)))
                    .child(last)
            } else {
                view()
                    .flex_row()
                    .items_center()
                    .flex_1()
                    .child(search_input)
            };
            let control = frame
                .child(inside)
                .children(clear.filter(|_| !disabled).map(|clear| clear.button(field)))
                .child(toggle)
                .into_element();

            let surface = when(
                move || open.get(),
                move || {
                    on_key_with("escape", from_field(), {
                        let close = close.clone();
                        move |_| close()
                    });
                    let enter = choose.clone();
                    effect(move || {
                        let Some(line) = active.get() else {
                            return;
                        };
                        let enter = enter.clone();
                        on_key_with("enter", from_field(), move |_| {
                            let options = options.get_untracked();
                            let line = lines.with_untracked(|lines| lines.get(line).cloned());
                            match line {
                                Some(OptionLine::Option(at)) => enter(&options[at]),
                                Some(OptionLine::New(name)) => enter(&new_option(&name)),
                                _ => {}
                            }
                        });
                    });
                    cleanup(move || {
                        over.try_set(false);
                    });
                    let pick = choose.clone();
                    view()
                        .w_full()
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.background_raised))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .overflow_hidden()
                        .on_mouse_enter(move |_: &MouseEvent| over.set(true))
                        .on_mouse_leave(move |_: &MouseEvent| over.set(false))
                        .child(results(
                            s.control_sm,
                            t.space.s3,
                            popup_height,
                            Rc::new(move |opt, at| {
                                let val = opt.value.clone();
                                let picked = opt.clone();
                                let pick = pick.clone();
                                option_row(
                                    opt,
                                    move || chosen(&val),
                                    move || active.get() == Some(at),
                                    move || {
                                        pick(&picked);
                                        field.focus();
                                    },
                                )
                                .into_element()
                            }),
                        ))
                        .into_element()
                },
            )
            .into_element();
            (control, surface)
        };

        let mut col = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s1))
            .element_ref(&around);
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(control).child(surface);
        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        } else if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

/// Something that is so of some days: that they can be chosen, or that they cannot.
type DayRule = Rc<dyn Fn(NaiveDate) -> bool>;

/// `day` held inside `min`..`max`, where they are given.
fn clamp(day: NaiveDate, min: Option<NaiveDate>, max: Option<NaiveDate>) -> NaiveDate {
    let day = min.map_or(day, |min| day.max(min));
    max.map_or(day, |max| day.min(max))
}

/// The first day of the month `months` after that of `day`, or before it.
fn month_from(day: NaiveDate, months: i32) -> NaiveDate {
    let first = day.with_day(1).unwrap_or(day);
    let by = Months::new(months.unsigned_abs());
    let moved = if months < 0 {
        first.checked_sub_months(by)
    } else {
        first.checked_add_months(by)
    };
    moved.unwrap_or(first)
}

/// Where a key leads in a month of days.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum DayStep {
    /// So many days on, or back: a day or a week.
    Days(i64),
    /// The same day so many months on, or back.
    Months(i32),
    /// The first day of the month.
    First,
    /// The last one.
    Last,
}

impl DayStep {
    /// The day the step leads to from `from`, over those that cannot be chosen. None where there
    /// is no day that way: it never leaves `min`..`max`.
    fn from(
        self,
        from: NaiveDate,
        min: Option<NaiveDate>,
        max: Option<NaiveDate>,
        can: impl Fn(NaiveDate) -> bool,
    ) -> Option<NaiveDate> {
        // `length` caps how far a rule of the app's own may lead: past a year no month is near.
        let walk = |start: NaiveDate, by: i64, length: i64| {
            (0..=length / by.abs())
                .map_while(|step| start.checked_add_signed(TimeDelta::days(step * by)))
                .take_while(|day| *day == clamp(*day, min, max))
                .find(|day| can(*day))
        };
        let first = month_from(from, 0);
        let last = month_from(from, 1).pred_opt()?;
        match self {
            Self::Days(by) => walk(
                from.checked_add_signed(TimeDelta::days(by))?,
                by,
                DAYS_IN_YEAR,
            ),
            Self::Months(by) => {
                let months = Months::new(by.unsigned_abs());
                let there = if by < 0 {
                    from.checked_sub_months(months)
                } else {
                    from.checked_add_months(months)
                };
                let there = clamp(there?, min, max);
                walk(there, 1, 31).or_else(|| walk(there, -1, 31))
            }
            Self::First => walk(clamp(first, min, max), 1, 31),
            Self::Last => walk(clamp(last, min, max), -1, 31),
        }
        .filter(|day| *day != from)
    }
}

const DAYS_IN_YEAR: i64 = 366;

/// The keys that move through the days of a calendar, for a page read from the left.
const DAY_STEPS: [(&str, DayStep); 10] = [
    ("left", DayStep::Days(-1)),
    ("right", DayStep::Days(1)),
    ("up", DayStep::Days(-7)),
    ("down", DayStep::Days(7)),
    ("home", DayStep::First),
    ("end", DayStep::Last),
    ("pageup", DayStep::Months(-1)),
    ("pagedown", DayStep::Months(1)),
    ("shift+pageup", DayStep::Months(-12)),
    ("shift+pagedown", DayStep::Months(12)),
];

/// The side of a day of a calendar in a sheet: a touch target, or a seventh of the sheet where
/// seven of them are wider than it.
fn sheet_day() -> f32 {
    let room = window().width.0 - 2.0 * theme().space.s4;
    sizes().calendar_day.min(room / 7.0)
}

/// The names of the days of the week, over the columns of a calendar whose days are `cell` wide.
fn weekday_row(tag: &str, cell: f32) -> View {
    let t = theme();
    let names = weekdays(tag, first_weekday()).map(|name| {
        view().size(px(cell)).items_center().justify_center().child(
            text(name)
                .typography(t.typography.detail)
                .text_color(token_color(|c| c.date_picker_weekday)),
        )
    });
    view().flex_row().children(names)
}

/// One month of days and the buttons that step to the others: what [`Calendar`] shows in the
/// page, and [`DatePicker`] in its popup and its sheet.
struct MonthCalendar {
    chosen: Signal<Option<NaiveDate>>,
    /// The day whose month it opens on while none is chosen.
    opens_on: NaiveDate,
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
    disabled: bool,
    /// Whether a day between `min` and `max` can be chosen. What it reads is followed.
    allows: Option<DayRule>,
    previous_label: SharedString,
    next_label: SharedString,
    in_sheet: bool,
    /// Whether the day it opens on takes the keyboard focus, as it does in a popup.
    takes_focus: bool,
    choose: Rc<dyn Fn(NaiveDate)>,
}

impl MonthCalendar {
    fn build(self) -> View {
        let t = theme();
        let sz = sizes();
        let Self {
            chosen,
            min,
            max,
            disabled,
            allows,
            in_sheet,
            takes_focus,
            choose,
            ..
        } = self;
        let today = chrono::Local::now().date_naive();
        let opening = clamp(chosen.get_untracked().unwrap_or(self.opens_on), min, max);
        // The first day of the month shown.
        let month = signal(month_from(opening, 0));
        let tag = locale_tag(None);
        let can: Rc<dyn Fn(NaiveDate) -> bool> = Rc::new(move |day| {
            !disabled
                && day == clamp(day, min, max)
                && allows.as_ref().is_none_or(|allows| allows(day))
        });
        // The day the keys are on, which is the days' one stop of the Tab key: never one that
        // cannot be chosen, unless the month has no other.
        let near = {
            let can = can.clone();
            move |day: NaiveDate| {
                untracked(|| {
                    if can(day) {
                        return day;
                    }
                    let near = [DayStep::Days(1), DayStep::Days(-1)]
                        .into_iter()
                        .filter_map(|step| step.from(day, min, max, &*can))
                        .find(|near| month_from(*near, 0) == month_from(day, 0));
                    near.unwrap_or(day)
                })
            }
        };
        let at = signal(near(opening));
        // The keyboard focus is on one of the days.
        let within = signal(false);
        let days: Rc<RefCell<HashMap<NaiveDate, ElementRef>>> = Rc::default();
        let grid_ref = element_ref();
        grid_ref.on_focus_in(move || within.set(true));
        grid_ref.on_focus_out(move || within.set(false));
        {
            let (can, days) = (can.clone(), days.clone());
            effect(move || {
                if !within.get() {
                    return;
                }
                let rtl = direction().is_rtl();
                for (key, step) in DAY_STEPS {
                    let step = match step {
                        DayStep::Days(by) if rtl && by.abs() == 1 => DayStep::Days(-by),
                        step => step,
                    };
                    let (can, days) = (can.clone(), days.clone());
                    let keys = KeyOptions {
                        repeat: true,
                        for_focus: true,
                        ..KeyOptions::default()
                    };
                    on_key_with(key, keys, move |_| {
                        let from = at.get_untracked();
                        let Some(to) = untracked(|| step.from(from, min, max, &*can)) else {
                            return;
                        };
                        at.set(to);
                        if month_from(to, 0) == month.get_untracked() {
                            if let Some(day) = days.borrow().get(&to) {
                                day.focus();
                            }
                        } else {
                            // Its days are made with the month, and the one the keys are on
                            // takes the focus.
                            month.set(month_from(to, 0));
                        }
                    });
                }
            });
        }

        let step = |label: SharedString, glyph: tokens::Icon, by: i32| {
            // Nothing in that direction can be chosen.
            let ends = move || {
                let next = month_from(month.get(), 1);
                disabled
                    || if by < 0 {
                        min.is_some_and(|min| month.get() <= min)
                    } else {
                        max.is_some_and(|max| next > max)
                    }
            };
            nsh_base::button()
                .disabled(ends)
                .accessibility_label(Some(label))
                .size(px(sz.control_sm))
                .items_center()
                .justify_center()
                .rounded(px(t.radius.md))
                .hover(|s| s.bg(token_color(|c| c.control_hover)))
                .on_press({
                    let near = near.clone();
                    move |(): &()| {
                        if untracked(ends) {
                            return;
                        }
                        let shown = month_from(month.get_untracked(), by);
                        // The same day of that month, for the keys to go on from.
                        let last = month_from(shown, 1).pred_opt().unwrap_or(shown);
                        let day = shown.with_day(at.get_untracked().day()).unwrap_or(last);
                        at.set(near(clamp(day, min, max)));
                        month.set(shown);
                    }
                })
                .child(icon(glyph).icon_size(IconSize::Sm).text_color(move || {
                    if ends() {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_primary)
                    }
                }))
        };
        let heading = tag.clone();
        let header = view()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .child(step(self.previous_label, tokens::Icon::ChevronLeft, -1))
            .child(
                text(move || month_year(month.get(), &heading))
                    .typography(t.typography.body_strong)
                    .text_color(token_color(|c| c.date_picker_heading)),
            )
            .child(step(self.next_label, tokens::Icon::ChevronRight, 1));

        let cell = if in_sheet {
            sheet_day()
        } else {
            sz.calendar_day
        };
        // In a sheet the seven columns share its width.
        let week_row = move |row: View| {
            if in_sheet {
                row.justify_between().w_full()
            } else {
                row.gap(px(t.space.s1))
            }
        };
        let opens = stored(takes_focus);
        let grid = dynamic(move || {
            let mut col = view()
                .flex_col()
                .gap(px(t.space.s1))
                .child(week_row(weekday_row(&tag, cell)));
            let shown = month.get();
            // Read before the days that go take the focus with them.
            let focuses = opens.replace(false) || within.get_untracked();
            days.borrow_mut().clear();
            for week in weeks_of(shown, first_weekday()) {
                let mut row = week_row(view().flex_row());
                for slot in week {
                    let Some(day) = slot else {
                        row = row.child(view().size(px(cell)));
                        continue;
                    };
                    let day_disabled = !can(day);
                    let is_selected = chosen.get() == Some(day);
                    let is_today = day == today;
                    let choose = choose.clone();
                    let day_ref = element_ref();
                    // Also by the Tab key or a press, for the arrow keys to go on from there.
                    day_ref.on_focus_in(move || at.set(day));
                    days.borrow_mut().insert(day, day_ref);

                    let mut btn = nsh_base::button()
                        .element_ref(&day_ref)
                        .disabled(day_disabled)
                        .focusable(move || !day_disabled && at.get() == day)
                        .selected(is_selected)
                        .accessibility_label(Some(long_date(day, &tag)))
                        .size(px(cell))
                        .items_center()
                        .justify_center()
                        .rounded(px(t.radius.md))
                        .on_press(move |(): &()| {
                            if !day_disabled {
                                choose(day);
                            }
                        });

                    if is_selected {
                        btn = btn.bg(token_color(|c| c.date_picker_selected_background));
                    } else if is_today {
                        btn = btn
                            .border_1()
                            .border_color(token_color(|c| c.date_picker_today_border));
                    }
                    if !day_disabled && !is_selected {
                        btn = btn
                            .hover(|s| s.bg(token_color(|c| c.date_picker_day_background_hover)));
                    }

                    let fg = if is_selected {
                        token_color(|c| c.date_picker_selected_text)
                    } else if day_disabled {
                        token_color(|c| c.date_picker_disabled_text)
                    } else if is_today {
                        token_color(|c| c.date_picker_today_text)
                    } else {
                        token_color(|c| c.date_picker_day_text)
                    };

                    row = row.child(
                        btn.child(
                            text(SharedString::from(day.day().to_string()))
                                .typography(if in_sheet {
                                    t.typography.body
                                } else {
                                    t.typography.detail
                                })
                                .text_color(fg),
                        ),
                    );
                }
                col = col.child(row);
            }
            if focuses {
                let days = days.clone();
                after_render(move || {
                    if let Some(day) = days.borrow().get(&at.get_untracked()) {
                        day.focus();
                    }
                });
            }
            col.into_element()
        });

        view()
            .flex_col()
            .gap(px(t.space.s3))
            .child(header)
            .child(view().element_ref(&grid_ref).child(grid))
    }
}

/// A field for choosing one day from a calendar that opens under it. Where a finger presses it,
/// the calendar opens in a [`BottomSheet`](crate::BottomSheet) titled with `label`.
pub struct DatePicker {
    label: Option<SharedString>,
    value: Option<NaiveDate>,
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
    is_date_unavailable: Option<DayRule>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(Option<NaiveDate>)>>,
    control_height: Option<f32>,
    said: Option<Said>,
    chosen: Option<Signal<Option<NaiveDate>>>,
    opens_on: Option<Signal<Option<NaiveDate>>>,
    allows: Option<DayRule>,
    clearable: bool,
    on_clear: Option<Rc<dyn Fn()>>,
    clear: Option<Clear>,
    style: StyleRefinement,
}

impl DatePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            min: None,
            max: None,
            is_date_unavailable: None,
            placeholder: None,
            description: None,
            error: None,
            previous_label: None,
            next_label: None,
            disabled: false,
            on_change: None,
            control_height: None,
            said: None,
            chosen: None,
            opens_on: None,
            allows: None,
            clearable: false,
            on_clear: None,
            clear: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn value(mut self, date: Option<NaiveDate>) -> Self {
        self.value = date;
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
    /// a day of the weekend. It is shown as the days outside them are, and the keys pass over it.
    pub fn is_date_unavailable(mut self, rule: impl Fn(NaiveDate) -> bool + 'static) -> Self {
        self.is_date_unavailable = Some(Rc::new(rule));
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

    pub fn previous_label(mut self, label: impl Into<SharedString>) -> Self {
        self.previous_label = Some(label.into());
        self
    }

    pub fn next_label(mut self, label: impl Into<SharedString>) -> Self {
        self.next_label = Some(label.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(Option<NaiveDate>) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the day away, while there is one. It calls
    /// `on_clear`.
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    pub fn on_clear(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }
}

impl Default for DatePicker {
    fn default() -> Self {
        Self::new()
    }
}

/// What a component made of date pickers gives them.
impl DatePicker {
    /// The height of the field: the control's own unless set.
    const fn control_height(mut self, height: f32) -> Self {
        self.control_height = Some(height);
        self
    }

    /// What a screen reader hears of the field in place of its own label and message: for a
    /// component that is made of it, and shows them once for all its fields.
    pub(crate) fn said(mut self, said: Said) -> Self {
        self.said = Some(said);
        self
    }

    /// Keeps the chosen day in `chosen` instead of a state of its own, so that the component
    /// can change it as well.
    const fn chosen(mut self, chosen: Signal<Option<NaiveDate>>) -> Self {
        self.chosen = Some(chosen);
        self
    }

    /// While no day is chosen it opens on the month of the day `opens_on` holds, in place of
    /// today's.
    const fn opens_on(mut self, opens_on: Signal<Option<NaiveDate>>) -> Self {
        self.opens_on = Some(opens_on);
        self
    }

    /// The control that takes away what the component holds, of which this field shows a part.
    fn clear(mut self, clear: Clear) -> Self {
        self.clear = Some(clear);
        self
    }

    /// Whether a day between `min` and `max` can be chosen. What it reads is followed.
    fn allows(mut self, allows: impl Fn(NaiveDate) -> bool + 'static) -> Self {
        self.allows = Some(Rc::new(allows));
        self
    }
}

styled_root!(DatePicker);

impl IntoElement for DatePicker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbls = labels();
        let picked = self.chosen.unwrap_or_else(|| signal(self.value));
        let allows = {
            let (allows, is_unavailable) = (self.allows, self.is_date_unavailable);
            Rc::new(move |day| {
                allows.as_ref().is_none_or(|allows| allows(day))
                    && !is_unavailable.as_ref().is_some_and(|is| is(day))
            }) as DayRule
        };
        let open = signal(false);
        let placeholder = self
            .placeholder
            .unwrap_or_else(|| SharedString::from("YYYY-MM-DD"));
        let field = element_ref();
        let disabled = self.disabled;
        let (min, max) = (self.min, self.max);
        let opens_on = self.opens_on;
        let on_change = self.on_change;
        let prev_lbl = self.previous_label.unwrap_or(lbls.previous_month);
        let next_lbl = self.next_label.unwrap_or(lbls.next_month);

        let tag = locale_tag(None);
        let shown = move || {
            picked
                .get()
                .map_or_else(|| placeholder.clone(), |day| medium_date(day, &tag))
        };
        let said = self.said.unwrap_or_else(|| {
            Said::of(
                self.label.as_ref(),
                self.description.as_ref(),
                self.error.as_ref(),
            )
        });
        let title = self.label.clone().or_else(|| said.name.clone());
        let clear = self.clear.or_else(|| {
            let on_clear = self.on_clear;
            self.clearable.then(|| {
                Clear::new(
                    self.label.as_ref(),
                    move || picked.with(Option::is_some),
                    move || {
                        picked.set(None);
                        if let Some(cb) = &on_clear {
                            cb();
                        }
                    },
                )
            })
        });
        let trigger = ChoiceField {
            said,
            height: self.control_height,
            disabled,
            icon: tokens::Icon::Calendar,
            open,
            clear,
            field,
        }
        .build(shown, move || open.set(!open.get_untracked()));
        let in_sheet = input() == Input::Touch;
        // The focus goes back to the field with the calendar. The sheet gives it back by itself.
        let close = move || {
            open.set(false);
            if !in_sheet {
                field.focus();
            }
        };
        let choose: Rc<dyn Fn(NaiveDate)> = Rc::new(move |day| {
            picked.set(Some(day));
            close();
            if let Some(cb) = &on_change {
                cb(Some(day));
            }
        });
        // Made again each time it opens, on the month of the day that is chosen then.
        let calendar = move || {
            MonthCalendar {
                chosen: picked,
                opens_on: opens_on
                    .and_then(|day| day.get_untracked())
                    .unwrap_or_else(|| chrono::Local::now().date_naive()),
                min,
                max,
                disabled,
                allows: Some(allows.clone()),
                previous_label: prev_lbl.clone(),
                next_label: next_lbl.clone(),
                in_sheet,
                takes_focus: !in_sheet,
                choose: choose.clone(),
            }
            .build()
        };
        let cal = if in_sheet {
            sheet(
                move || open.get(),
                Rc::new(move || open.set(false)),
                SheetOptions {
                    title,
                    ..SheetOptions::default()
                },
                when(move || open.get(), move || calendar().into_element()),
            )
        } else {
            when(
                move || open.get(),
                move || {
                    let keys = KeyOptions {
                        for_focus: true,
                        ..KeyOptions::default()
                    };
                    on_key_with("escape", keys, move |_| close());
                    calendar()
                        .self_start()
                        .p(px(t.space.s3))
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.date_picker_background))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .into_element()
                },
            )
            .into_element()
        };

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(trigger).child(cal);
        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        } else if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

/// Start/end date span for [`DateRangePicker`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct DateRange {
    pub start: NaiveDate,
    pub end: NaiveDate,
}

/// Date range selector: a field for each end, each with its own calendar. Where a finger
/// presses it, one field that opens a [`BottomSheet`](crate::BottomSheet) titled with `label`,
/// which takes the height of the screen: the months scroll down under the two ends, and a
/// Done button closes it.
pub struct DateRangePicker {
    label: Option<SharedString>,
    value: Option<DateRange>,
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
    is_date_unavailable: Option<DayRule>,
    min_length: Option<u32>,
    max_length: Option<u32>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    start_label: Option<SharedString>,
    end_label: Option<SharedString>,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    done_label: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(Option<DateRange>)>>,
    clearable: bool,
    on_clear: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

/// The months of the touch sheet's list, each a year and a month: from the month of `min` to
/// the month of `max`. Without `min` it starts a year before `opening`, and without `max` it
/// ends two years after it, as the other touch clients' do.
fn months_between(
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
    opening: NaiveDate,
) -> Vec<(i32, u32)> {
    let index = |date: NaiveDate| date.year() * 12 + date.month0() as i32;
    let first = min.map_or_else(|| index(opening) - 12, index);
    let last = max.map_or_else(|| index(opening) + 24, index);
    if first > last {
        // An inverted `min..max` would otherwise give an empty list.
        return vec![(opening.year(), opening.month())];
    }
    (first..=last)
        .map(|month| (month.div_euclid(12), month.rem_euclid(12) as u32 + 1))
        .collect()
}

/// The days of the month of `day` in weeks that start on `first_weekday`, `None` where a week
/// reaches into another month.
fn weeks_of(day: NaiveDate, first_weekday: Weekday) -> Vec<[Option<NaiveDate>; 7]> {
    let first = month_from(day, 0);
    let mut weeks = vec![[None; 7]];
    let mut column = first.weekday().days_since(first_weekday) as usize;
    let month = first.month();
    for date in first.iter_days().take_while(|date| date.month() == month) {
        if column == 7 {
            weeks.push([None; 7]);
            column = 0;
        }
        if let Some(week) = weeks.last_mut() {
            week[column] = Some(date);
        }
        column += 1;
    }
    weeks
}

/// Whether `end` is at least `min_length` and at most `max_length` days after `start`: the length
/// counts the nights of a stay.
fn is_long_enough(
    start: NaiveDate,
    end: NaiveDate,
    min_length: Option<u32>,
    max_length: Option<u32>,
) -> bool {
    let days = (end - start).num_days();
    min_length.is_none_or(|least| days >= i64::from(least))
        && max_length.is_none_or(|most| days <= i64::from(most))
}

/// How far after its start a range without a length or a last day is looked through for a day that
/// is unavailable: ten years, which no stay reaches.
const DAYS_LOOKED_THROUGH: i64 = 3653;

/// The first day after `start` that is unavailable, which a range from there ends before.
fn barrier(
    start: NaiveDate,
    max: Option<NaiveDate>,
    max_length: Option<u32>,
    is_unavailable: Option<&DayRule>,
) -> Option<NaiveDate> {
    let is_unavailable = is_unavailable?;
    let days = max_length.map_or(DAYS_LOOKED_THROUGH, i64::from);
    (1..=days)
        .map_while(|day| start.checked_add_signed(TimeDelta::days(day)))
        .take_while(|day| max.is_none_or(|max| *day <= max))
        .find(|day| is_unavailable(*day))
}

impl DateRangePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            min: None,
            max: None,
            is_date_unavailable: None,
            min_length: None,
            max_length: None,
            placeholder: None,
            description: None,
            error: None,
            start_label: None,
            end_label: None,
            previous_label: None,
            next_label: None,
            done_label: None,
            disabled: false,
            on_change: None,
            clearable: false,
            on_clear: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn value(mut self, range: Option<DateRange>) -> Self {
        self.value = range;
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
    /// a day of the weekend. It is shown as the days outside them are, and no range
    /// holds one: with a start chosen, the days after the next such day cannot be its end.
    pub fn is_date_unavailable(mut self, rule: impl Fn(NaiveDate) -> bool + 'static) -> Self {
        self.is_date_unavailable = Some(Rc::new(rule));
        self
    }

    pub const fn min_length(mut self, days: u32) -> Self {
        self.min_length = Some(days);
        self
    }

    pub const fn max_length(mut self, days: u32) -> Self {
        self.max_length = Some(days);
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

    pub fn start_label(mut self, label: impl Into<SharedString>) -> Self {
        self.start_label = Some(label.into());
        self
    }

    pub fn end_label(mut self, label: impl Into<SharedString>) -> Self {
        self.end_label = Some(label.into());
        self
    }

    /// Names the button at the bottom of the touch sheet that closes it: `done` of the labels
    /// unless set. The calendars under a pointer have no such button.
    pub fn done_label(mut self, label: impl Into<SharedString>) -> Self {
        self.done_label = Some(label.into());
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

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(Option<DateRange>) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the range away, while there is one. It calls
    /// `on_clear`.
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    pub fn on_clear(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }
}

impl Default for DateRangePicker {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(DateRangePicker);

impl DateRangePicker {
    /// The picker for a finger: one field, and the calendar in a sheet.
    fn into_sheet(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let disabled = self.disabled;
        let (min, max) = (self.min, self.max);
        let (min_length, max_length) = (self.min_length, self.max_length);
        let on_change = self.on_change;
        // What the app has, and what the person is choosing: a start without an end is only
        // the sheet's, and goes when the sheet closes.
        let committed = signal(self.value);
        let start = signal(self.value.map(|range| range.start));
        let end = signal(self.value.map(|range| range.end));
        let open = signal(false);
        let opening = self
            .value
            .map_or_else(|| chrono::Local::now().date_naive(), |range| range.start);
        let opening = clamp(opening, min, max);
        let cell = sheet_day();
        let tag = locale_tag(None);
        let start_label = self.start_label.unwrap_or(l.start);
        let end_label = self.end_label.unwrap_or(l.end);

        let is_unavailable = self.is_date_unavailable;
        // Looked for once for a start, and not by every day of every month that is drawn.
        let barrier = {
            let is_unavailable = is_unavailable.clone();
            computed(move || match (start.get(), end.get()) {
                (Some(from), None) => barrier(from, max, max_length, is_unavailable.as_ref()),
                _ => None,
            })
        };
        // Whether `date` can be pressed: inside `min..max` and not unavailable, and while an end is
        // being chosen, an end that makes the range as long as `min_length..max_length` asks, with
        // no day in it that is unavailable.
        let pressable: DayRule = Rc::new(move |date| {
            if min.is_some_and(|lo| date < lo)
                || max.is_some_and(|hi| date > hi)
                || is_unavailable.as_ref().is_some_and(|is| is(date))
            {
                return false;
            }
            match (start.get(), end.get()) {
                (Some(from), None) if date >= from => {
                    is_long_enough(from, date, min_length, max_length)
                        && barrier.get().is_none_or(|barrier| date < barrier)
                }
                _ => true,
            }
        });
        let press = move |date: NaiveDate| match (start.get_untracked(), end.get_untracked()) {
            // The second press is the end, unless it is before the start: then it starts
            // the range again.
            (Some(from), None) if date >= from => {
                end.set(Some(date));
                let range = DateRange {
                    start: from,
                    end: date,
                };
                committed.set(Some(range));
                // The sheet stays, so the range can be seen and changed.
                if let Some(on_change) = &on_change {
                    on_change(Some(range));
                }
            }
            _ => {
                start.set(Some(date));
                end.set(None);
            }
        };
        let press: Rc<dyn Fn(NaiveDate)> = Rc::new(press);
        let close = move || {
            open.set(false);
            // Drops a start without an end.
            let kept = committed.get_untracked();
            start.set(kept.map(|range| range.start));
            end.set(kept.map(|range| range.end));
        };

        let (day_tag, starts, ends) = (tag.clone(), start_label.clone(), end_label.clone());
        let day = move |date: NaiveDate| {
            let press = press.clone();
            let [disabled, presses, dimmed] = [(); 3].map(|()| pressable.clone());
            let name = long_date(date, &day_tag);
            let (starts, ends) = (starts.clone(), ends.clone());
            // The two ends say which they are.
            let said = move || {
                let end = if start.get() == Some(date) {
                    &starts
                } else if end.get() == Some(date) {
                    &ends
                } else {
                    return Some(name.clone());
                };
                Some(SharedString::from(format!("{end}, {name}")))
            };
            let is_end = move || start.get() == Some(date) || end.get() == Some(date);
            let between = move || matches!((start.get(), end.get()), (Some(from), Some(to)) if from < date && date < to);
            nsh_base::button()
                .disabled(move || !disabled(date))
                .selected(move || is_end() || between())
                .accessibility_label(said)
                .size(px(cell))
                .items_center()
                .justify_center()
                .rounded_full()
                .bg(move || {
                    if is_end() {
                        token_color(|c| c.date_picker_selected_background)
                    } else if between() {
                        token_color(|c| c.date_picker_range_background)
                    } else {
                        AdaptiveColor::TRANSPARENT
                    }
                })
                .active(|st| st.bg(token_color(|c| c.date_picker_day_background_pressed)))
                .on_press(move |(): &()| {
                    if untracked(|| presses(date)) {
                        press(date);
                    }
                })
                .child(
                    text(SharedString::from(date.day().to_string()))
                        .typography(t.typography.body)
                        .text_color(move || {
                            if !dimmed(date) {
                                token_color(|c| c.date_picker_disabled_text)
                            } else if is_end() {
                                token_color(|c| c.date_picker_selected_text)
                            } else if between() {
                                token_color(|c| c.date_picker_range_text)
                            } else {
                                token_color(|c| c.date_picker_day_text)
                            }
                        }),
                )
        };

        let months = months_between(min, max, opening);
        let opening_index = months
            .iter()
            .position(|month| *month == (opening.year(), opening.month()))
            .unwrap_or(0);
        let count = months.len();
        let month_tag = tag.clone();
        let calendar = rows_of(count, move |pos: Position| {
            let (year, month) = months[pos.index()];
            let first = NaiveDate::from_ymd_opt(year, month, 1).unwrap_or(opening);
            let mut grid = view().flex_col().w_full().gap(px(t.space.s1)).child(
                text(month_year(first, &month_tag))
                    .role(AccessibilityRole::Header)
                    .py(px(t.space.s2))
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.date_picker_heading)),
            );
            for week in weeks_of(first, first_weekday()) {
                let mut cells = view().flex_row().justify_between().w_full();
                for slot in week {
                    cells = match slot {
                        Some(date) => cells.child(day(date)),
                        None => cells.child(view().size(px(cell))),
                    };
                }
                grid = grid.child(cells);
            }
            grid.pb(px(t.space.s3))
        })
        // A heading and six weeks at most.
        .estimated_item_size(px(cell * 7.0))
        .initial_scroll_index(opening_index)
        .w_full()
        .flex_1();

        let end_named = |name: SharedString, value: Signal<Option<NaiveDate>>| {
            let tag = tag.clone();
            view()
                .flex_col()
                .flex_1()
                .gap(px(t.space.s0_5))
                .child(
                    text(name)
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                )
                .child(
                    text(move || {
                        value
                            .get()
                            .map_or_else(|| SharedString::from("—"), |date| medium_date(date, &tag))
                    })
                    .typography(t.typography.body_strong)
                    .text_color(token_color(|c| c.text_primary)),
                )
        };
        let done = close;
        let content = view()
            .flex_col()
            .flex_1()
            .gap(px(t.space.s3))
            .w_full()
            .child(
                view()
                    .flex_row()
                    .gap(px(t.space.s3))
                    .w_full()
                    .child(end_named(start_label, start))
                    .child(end_named(end_label, end)),
            )
            .child(weekday_row(&tag, cell).justify_between().w_full())
            .child(calendar)
            .child(
                button(self.done_label.unwrap_or(l.done))
                    .variant(ButtonVariant::Primary)
                    .w_full()
                    .on_press(done),
            );

        let placeholder = self
            .placeholder
            .unwrap_or_else(|| SharedString::from("YYYY-MM-DD – YYYY-MM-DD"));
        let shown = move || {
            committed.get().map_or_else(
                || placeholder.clone(),
                |range| {
                    let [start, end] = [range.start, range.end].map(|day| medium_date(day, &tag));
                    SharedString::from(format!("{start} – {end}"))
                },
            )
        };
        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let clear = self.clearable.then(|| {
            let on_clear = self.on_clear;
            Clear::new(
                self.label.as_ref(),
                move || committed.with(Option::is_some),
                move || {
                    committed.set(None);
                    start.set(None);
                    end.set(None);
                    if let Some(cb) = &on_clear {
                        cb();
                    }
                },
            )
        });
        let field = ChoiceField {
            said,
            height: None,
            disabled,
            icon: tokens::Icon::Calendar,
            open,
            clear,
            field: element_ref(),
        }
        .build(shown, move || open.set(true));

        let panel = sheet(
            move || open.get(),
            Rc::new(close),
            SheetOptions {
                title: self.label.clone(),
                tall: true,
                ..SheetOptions::default()
            },
            content,
        );

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(field).child(panel);
        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        } else if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

impl IntoElement for DateRangePicker {
    fn into_element(self) -> AnyElement {
        if input() == Input::Touch {
            return self.into_sheet();
        }
        let t = theme();
        let l = labels();
        let start_val = signal(self.value.map(|r| r.start));
        let end_val = signal(self.value.map(|r| r.end));
        let (min_length, max_length) = (self.min_length, self.max_length);
        let on_change = self.on_change;
        let on_start = on_change.clone();

        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        // Each field shows which end it is, and says whose.
        let end_of = |end: &SharedString| {
            let name = self.label.as_ref().map_or_else(
                || end.clone(),
                |label| SharedString::from(format!("{label}, {end}")),
            );
            said.named(Some(name))
        };
        let start_label = self.start_label.unwrap_or(l.start);
        let end_label = self.end_label.unwrap_or(l.end);

        let is_unavailable = self.is_date_unavailable;
        let max = self.max;
        // The day the end is before, for the start there is.
        let barrier = {
            let is_unavailable = is_unavailable.clone();
            computed(move || {
                let start = start_val.get()?;
                barrier(start, max, max_length, is_unavailable.as_ref())
            })
        };

        let mut start_picker = DatePicker::new()
            .said(end_of(&start_label))
            .label(start_label)
            .value(self.value.map(|r| r.start))
            .chosen(start_val)
            .disabled(self.disabled)
            .on_change(move |d| {
                let (Some(start), Some(end)) = (d, end_val.get_untracked()) else {
                    return;
                };
                let whole = barrier.get_untracked().is_none_or(|barrier| end < barrier);
                if start <= end && whole && is_long_enough(start, end, min_length, max_length) {
                    if let Some(cb) = &on_start {
                        cb(Some(DateRange { start, end }));
                    }
                } else {
                    // A start its end does not go with begins another range, as a press in the
                    // calendar of the sheet does.
                    end_val.set(None);
                }
            });
        let mut end_picker = DatePicker::new()
            .said(end_of(&end_label))
            .label(end_label)
            .value(self.value.map(|r| r.end))
            .chosen(end_val)
            .opens_on(start_val)
            .allows(move |end| {
                start_val.get().is_none_or(|start| {
                    start <= end
                        && is_long_enough(start, end, min_length, max_length)
                        && barrier.get().is_none_or(|barrier| end < barrier)
                })
            })
            .disabled(self.disabled)
            .on_change(move |d| {
                if let (Some(start), Some(end)) = (start_val.get_untracked(), d)
                    && let Some(cb) = &on_change
                {
                    cb(Some(DateRange { start, end }));
                }
            });
        if self.clearable {
            let on_clear = self.on_clear;
            // One control for the range, at the end of its last field.
            end_picker = end_picker.clear(Clear::new(
                self.label.as_ref(),
                move || start_val.with(Option::is_some) || end_val.with(Option::is_some),
                move || {
                    start_val.set(None);
                    end_val.set(None);
                    if let Some(cb) = &on_clear {
                        cb();
                    }
                },
            ));
        }
        if let Some(placeholder) = self.placeholder {
            start_picker = start_picker.placeholder(placeholder.clone());
            end_picker = end_picker.placeholder(placeholder);
        }
        if let Some(rule) = is_unavailable {
            let for_end = rule.clone();
            start_picker = start_picker.is_date_unavailable(move |day| rule(day));
            end_picker = end_picker.is_date_unavailable(move |day| for_end(day));
        }
        if let Some(min) = self.min {
            start_picker = start_picker.min(min);
            end_picker = end_picker.min(min);
        }
        if let Some(max) = self.max {
            start_picker = start_picker.max(max);
            end_picker = end_picker.max(max);
        }
        if let Some(p) = self.previous_label {
            start_picker = start_picker.previous_label(p.clone());
            end_picker = end_picker.previous_label(p);
        }
        if let Some(n) = self.next_label {
            start_picker = start_picker.next_label(n.clone());
            end_picker = end_picker.next_label(n);
        }

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(
            view()
                .flex_row()
                .gap(px(t.space.s2))
                .child(start_picker.flex_1())
                .child(end_picker.flex_1()),
        );
        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        } else if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

/// Time-of-day selector (`HH:MM`).
pub struct TimePicker {
    label: Option<SharedString>,
    value: Option<SharedString>,
    min: Option<SharedString>,
    max: Option<SharedString>,
    step: u32,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    locale: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    hours24: bool,
    control_height: Option<f32>,
    said: Option<Said>,
    clearable: bool,
    on_clear: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

/// Minutes from one time a picker offers to the next, unless it is given a step.
const DEFAULT_STEP: u32 = 30;

const MINUTES_IN_DAY: u32 = 24 * 60;

/// Minutes after midnight written as `HH:MM`.
fn iso_time(minutes: u32) -> SharedString {
    SharedString::from(format!("{:02}:{:02}", minutes / 60, minutes % 60))
}

/// The times a picker offers, in minutes after midnight: from `min` to `max`, `step` apart. A
/// chosen time between two steps, or outside them, is offered too, in its place, so the field
/// and the list both show it.
fn time_minutes(min: Option<&str>, max: Option<&str>, step: u32, value: Option<&str>) -> Vec<u32> {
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

impl TimePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            min: None,
            max: None,
            step: DEFAULT_STEP,
            placeholder: None,
            description: None,
            error: None,
            locale: None,
            disabled: false,
            on_change: None,
            hours24: false,
            control_height: None,
            said: None,
            clearable: false,
            on_clear: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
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

    pub const fn step(mut self, minutes: u32) -> Self {
        self.step = minutes;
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

    /// The BCP 47 locale on whose clock the times are shown: the device's unless set.
    pub fn locale(mut self, locale: impl Into<SharedString>) -> Self {
        self.locale = Some(locale.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the time away, while there is one. It calls
    /// `on_clear`.
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    pub fn on_clear(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }
}

impl Default for TimePicker {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(TimePicker);

/// What a component made of a time picker gives it.
impl TimePicker {
    /// Shows the times on a 24-hour clock whatever the locale's is.
    const fn hours24(mut self, hours24: bool) -> Self {
        self.hours24 = hours24;
        self
    }

    /// The height of the field: the control's own unless set.
    const fn control_height(mut self, height: f32) -> Self {
        self.control_height = Some(height);
        self
    }

    /// What a screen reader hears of the field in place of its own label and message: for a
    /// component that is made of it, and shows them once for all its fields.
    pub(crate) fn said(mut self, said: Said) -> Self {
        self.said = Some(said);
        self
    }
}

impl IntoElement for TimePicker {
    fn into_element(self) -> AnyElement {
        let tag = locale_tag(self.locale.as_ref());
        let twelve = !self.hours24 && twelve_hour(self.locale.as_ref());
        let options = time_minutes(
            self.min.as_deref(),
            self.max.as_deref(),
            self.step,
            self.value.as_deref(),
        )
        .into_iter()
        .map(|minutes| SelectOption::new(iso_time(minutes), time_of_day(minutes, &tag, twelve)));
        let mut sel = Select::new(options)
            .placeholder(
                self.placeholder
                    .unwrap_or_else(|| SharedString::from("HH:MM")),
            )
            .disabled(self.disabled);
        if let Some(height) = self.control_height {
            sel = sel.control_height(height);
        }
        if let Some(said) = self.said {
            sel = sel.said(said);
        }
        if let Some(lbl) = self.label {
            sel = sel.label(lbl);
        }
        // Text that is no time is no choice.
        if let Some(val) = self.value.filter(|val| parse_time(val).is_some()) {
            sel = sel.value(val);
        }
        sel = sel.clearable(self.clearable);
        if let Some(cb) = self.on_clear {
            sel = sel.on_clear(move || cb());
        }
        if let Some(desc) = self.description {
            sel = sel.description(desc);
        }
        if let Some(err) = self.error {
            sel = sel.error(err);
        }
        if let Some(cb) = self.on_change {
            sel = sel.on_change(move |v| cb(v));
        }
        apply_style(view().w_full().child(sel), self.style).into_element()
    }
}

/// Size token for [`DateTimePicker`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum DateTimePickerSize {
    Sm,
    #[default]
    Md,
}

/// Combined date and time picker (`YYYY-MM-DDTHH:MM`).
pub struct DateTimePicker {
    label: Option<SharedString>,
    value: Option<SharedString>,
    default_value: Option<SharedString>,
    min: Option<SharedString>,
    max: Option<SharedString>,
    is_date_unavailable: Option<DayRule>,
    step: u32,
    use24_hour: bool,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    clearable: bool,
    on_clear: Option<Rc<dyn Fn()>>,
    size: Option<DateTimePickerSize>,
    on_value_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl DateTimePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            default_value: None,
            min: None,
            max: None,
            is_date_unavailable: None,
            step: DEFAULT_STEP,
            use24_hour: false,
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
        self.label = Some(label.into());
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
    /// a day of the weekend. It is shown as the days outside them are, and the keys pass over it.
    pub fn is_date_unavailable(mut self, rule: impl Fn(NaiveDate) -> bool + 'static) -> Self {
        self.is_date_unavailable = Some(Rc::new(rule));
        self
    }

    pub const fn step(mut self, minutes: u32) -> Self {
        self.step = minutes;
        self
    }

    /// Shows the hours from 0 to 23 whatever the clock of the device's locale is.
    pub const fn use24_hour(mut self, use24_hour: bool) -> Self {
        self.use24_hour = use24_hour;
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

    pub fn on_value_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_value_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field of the day that takes the day and the time away, while there
    /// is a day. It calls `on_clear`.
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    pub fn on_clear(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }
}

impl Default for DateTimePicker {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(DateTimePicker);

/// The width of a date and time picker's time field, which holds a time of day and its
/// chevron at the touch sizes too.
const TIME_FIELD_WIDTH: f32 = 128.0;

/// The time a day is given that is chosen before any time is: nine in the morning.
const DEFAULT_TIME: u32 = 9 * 60;

/// The day that a time chosen first is of: `today`, which `min` and `max` then hold, or the first
/// after it that can be chosen. None where there is none within a year, or up to `max`.
fn first_day(
    today: NaiveDate,
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
    is_unavailable: Option<&DayRule>,
) -> Option<NaiveDate> {
    let from = clamp(today, min, max);
    let Some(is_unavailable) = is_unavailable.filter(|is| is(from)) else {
        return Some(today);
    };
    from.iter_days()
        .take(367)
        .take_while(|day| max.is_none_or(|max| *day <= max))
        .find(|day| !is_unavailable(*day))
}

/// The day and the minutes after its midnight of `YYYY-MM-DDTHH:MM`.
fn parse_date_time(value: &str) -> Option<(NaiveDate, u32)> {
    let (date, time) = value.split_once('T')?;
    Some((
        NaiveDate::parse_from_str(date, "%Y-%m-%d").ok()?,
        parse_time(time.get(..5)?)?,
    ))
}

impl IntoElement for DateTimePicker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let size = self
            .size
            .or_else(|| defaults().date_time_picker.size)
            .unwrap_or_default();
        let height = match size {
            DateTimePickerSize::Sm => s.control_sm,
            DateTimePickerSize::Md => s.control_md,
        };
        let min = self.min.as_deref().and_then(parse_date_time);
        let max = self.max.as_deref().and_then(parse_date_time);
        let initial = self.value.or(self.default_value).unwrap_or_default();
        let (init_date, init_time) = initial.split_once('T').map_or((None, None), |(d, tm)| {
            (
                NaiveDate::parse_from_str(d, "%Y-%m-%d").ok(),
                Some(SharedString::from(tm.to_owned())),
            )
        });

        let date_sig = signal(init_date);
        let time_sig = signal(init_time);
        // The times of the chosen day: the first and the last day end where `min` and `max` do.
        let bounds = computed(move || {
            let on = |edge: Option<(NaiveDate, u32)>| {
                edge.filter(|(day, _)| date_sig.get() == Some(*day))
                    .map(|(_, minutes)| minutes)
            };
            (on(min), on(max))
        });
        let on_change = self.on_value_change;
        // Shows and reports a day and a time, or the closest moment between `min` and `max`.
        let settle: Rc<dyn Fn(NaiveDate, u32)> = Rc::new(move |day, minutes| {
            let moment = min.map_or((day, minutes), |min| min.max((day, minutes)));
            let (day, minutes) = max.map_or(moment, |max| max.min(moment));
            let time = iso_time(minutes);
            date_sig.set(Some(day));
            time_sig.set(Some(time.clone()));
            if let Some(cb) = &on_change {
                cb(SharedString::from(format!("{day}T{time}")));
            }
        });
        let on_date = settle.clone();

        let mut dp = DatePicker::new()
            .value(init_date)
            .control_height(height)
            .disabled(self.disabled)
            .chosen(date_sig)
            .on_change(move |day| {
                if let Some(day) = day {
                    let time = time_sig.with_untracked(|time| time.as_deref().and_then(parse_time));
                    on_date(day, time.unwrap_or(DEFAULT_TIME));
                }
            });
        if let Some((day, _)) = min {
            dp = dp.min(day);
        }
        if let Some((day, _)) = max {
            dp = dp.max(day);
        }
        let is_unavailable = self.is_date_unavailable;
        if let Some(rule) = is_unavailable.clone() {
            dp = dp.is_date_unavailable(move |day| rule(day));
        }
        if let Some(placeholder) = self.placeholder {
            dp = dp.placeholder(placeholder);
        }
        let part = |template: &SharedString| {
            self.label
                .as_ref()
                .map(|label| SharedString::from(template.replace("{name}", label)))
        };
        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let date_name = part(&labels().date_field);
        if self.clearable {
            let on_clear = self.on_clear;
            // One control for both: there is no time without a day.
            let clear = Clear::new(
                date_name.as_ref(),
                move || date_sig.with(Option::is_some),
                move || {
                    date_sig.set(None);
                    time_sig.set(None);
                    if let Some(cb) = &on_clear {
                        cb();
                    }
                },
            );
            // The field shares its row with the one of the time.
            dp = dp.clear(clear.over_icon());
        }
        dp = dp.said(said.named(date_name));
        let said_time = said.named(part(&labels().time_field));

        let (step, disabled, hours24) = (self.step, self.disabled, self.use24_hour);
        // Made again with the times of another day, and with a time that day moved.
        let tp = dynamic(move || {
            let (first, last) = bounds.get();
            let mut tp = TimePicker::new()
                .said(said_time.clone())
                .step(step)
                .hours24(hours24)
                .control_height(height)
                .disabled(disabled);
            if let Some(first) = first {
                tp = tp.min(iso_time(first));
            }
            if let Some(last) = last {
                tp = tp.max(iso_time(last));
            }
            if let Some(time) = time_sig.get() {
                tp = tp.value(time);
            }
            let on_time = settle.clone();
            let is_unavailable = is_unavailable.clone();
            tp.on_change(move |time| {
                let day = date_sig.get_untracked().or_else(|| {
                    let today = chrono::Local::now().date_naive();
                    let (min, max) = (min.map(|(day, _)| day), max.map(|(day, _)| day));
                    first_day(today, min, max, is_unavailable.as_ref())
                });
                if let (Some(day), Some(minutes)) = (day, parse_time(&time)) {
                    on_time(day, minutes);
                }
            })
            .into_element()
        });

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        // DatePicker takes the flexible remainder while TimePicker keeps a fixed width so both
        // fit cleanly in one row at pointer and touch sizes.
        col = col.child(
            view()
                .flex_row()
                .w_full()
                .gap(px(t.space.s2))
                .child(view().flex_1().min_w(px(0.0)).child(dp))
                .child(view().w(px(TIME_FIELD_WIDTH)).child(tp)),
        );
        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        } else if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

/// Parses `#RRGGBB` into an NSH [`Hsla`].
fn parse_hex(hex: &str) -> Option<Hsla> {
    let s = hex.trim().strip_prefix('#').unwrap_or_else(|| hex.trim());
    if s.len() != 6 {
        return None;
    }
    let val = u32::from_str_radix(s, 16).ok()?;
    Some(rgb(val).to_hsla())
}

/// Hex color picker with swatch buttons and hex text input. Where a finger presses it, a
/// field that shows the color and opens those controls in a
/// [`BottomSheet`](crate::BottomSheet) titled with `label`.
pub struct ColorPicker {
    label: Option<SharedString>,
    value: SharedString,
    swatches: Vec<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_commit: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl ColorPicker {
    pub fn new(value: impl Into<SharedString>) -> Self {
        Self {
            label: None,
            value: value.into(),
            swatches: Vec::new(),
            description: None,
            error: None,
            disabled: false,
            on_change: None,
            on_commit: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn swatches(mut self, swatches: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.swatches = swatches.into_iter().map(Into::into).collect();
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

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_commit(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_commit = Some(Rc::new(handler));
        self
    }
}

styled_root!(ColorPicker);

impl IntoElement for ColorPicker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let current = signal(self.value);
        let disabled = self.disabled;
        let touch = input() == Input::Touch;
        let on_change = self.on_change;
        let on_commit = self.on_commit;

        let on_in = on_change.clone();
        let on_sub = on_commit.clone();
        let row = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .w_full()
            .child(
                view()
                    .size(px(s.control_md))
                    .rounded(px(t.radius.md))
                    .border_1()
                    .border_color(token_color(|c| c.border_strong))
                    .bg(move || {
                        parse_hex(current.get().as_str())
                            .map_or(AdaptiveColor::TRANSPARENT, AdaptiveColor::from)
                    }),
            )
            .child(
                nsh_base::input()
                    .value(move || current.get().to_string())
                    .readonly(disabled)
                    .label(l.hex_color)
                    .flex_1()
                    .h(px(s.control_md))
                    .px(px(t.space.s3))
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.field_background))
                    .border_1()
                    .border_color(token_color(|c| c.field_border))
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_primary))
                    .on_change(move |raw: &str| {
                        let s = SharedString::from(raw.to_owned());
                        current.set(s.clone());
                        if let Some(cb) = &on_in {
                            cb(s);
                        }
                    })
                    .on_submit(move |raw: &str| {
                        let s = SharedString::from(raw.to_owned());
                        if let Some(cb) = &on_sub {
                            cb(s);
                        }
                    }),
            );

        let mut controls = view().flex_col().w_full().gap(px(t.space.s2)).child(row);
        if !self.swatches.is_empty() {
            let mut swatch_row = view().flex_row().flex_wrap().gap(px(t.space.s1));
            for sw in self.swatches {
                let sw_val = sw.clone();
                let swatch_bg =
                    parse_hex(sw.as_str()).map_or(AdaptiveColor::TRANSPARENT, AdaptiveColor::from);
                let on_c = on_change.clone();
                let on_cm = on_commit.clone();
                swatch_row = swatch_row.child(
                    nsh_base::button()
                        .disabled(disabled)
                        .accessibility_label(Some(sw))
                        // A swatch a finger presses is a touch target; under a pointer, a
                        // small square.
                        .size(px(if touch { s.target_min } else { s.icon_lg }))
                        .rounded(px(t.radius.sm))
                        .bg(swatch_bg)
                        .border_1()
                        .border_color(token_color(|c| c.border_strong))
                        .on_press(move |(): &()| {
                            if !disabled {
                                current.set(sw_val.clone());
                                if let Some(cb) = &on_c {
                                    cb(sw_val.clone());
                                }
                                if let Some(cb) = &on_cm {
                                    cb(sw_val.clone());
                                }
                            }
                        }),
                );
            }
            controls = controls.child(swatch_row);
        }

        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let mut col = view().flex_col().w_full().gap(px(t.space.s2));
        if let Some(lbl) = self.label.clone() {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        if touch {
            // The field shows the color and its value; its controls are in a sheet, where
            // the keyboard the hex field brings up does not cover them.
            let open = signal(false);
            col = col
                .child(
                    said.on_button(nsh_base::button(), move || current.get())
                        .disabled(disabled)
                        .expanded(move || Some(open.get()))
                        .has_popup(true)
                        .flex_row()
                        .items_center()
                        .gap(px(t.space.s2))
                        .w_full()
                        .h(px(s.control_md))
                        .px(px(t.space.s2))
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.field_background))
                        .border_1()
                        .border_color(token_color(|c| c.field_border))
                        .on_press(move |(): &()| {
                            if !disabled {
                                open.set(true);
                            }
                        })
                        .child(
                            view()
                                .size(px(s.icon_lg))
                                .rounded(px(t.radius.sm))
                                .border_1()
                                .border_color(token_color(|c| c.border_strong))
                                .bg(move || {
                                    parse_hex(current.get().as_str())
                                        .map_or(AdaptiveColor::TRANSPARENT, AdaptiveColor::from)
                                }),
                        )
                        .child(
                            text(move || current.get())
                                .flex_1()
                                .typography(t.typography.body)
                                .text_color(token_color(|c| c.text_primary)),
                        ),
                )
                .child(sheet(
                    move || open.get(),
                    Rc::new(move || open.set(false)),
                    SheetOptions {
                        title: self.label,
                        ..SheetOptions::default()
                    },
                    controls,
                ));
        } else {
            // The hex field and the swatches have names of their own.
            col = said.on(col.role(AccessibilityRole::Group)).child(controls);
        }

        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        } else if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

/// Inline calendar grid for choosing a single day without opening a popup or sheet.
pub struct Calendar {
    label: SharedString,
    value: Option<NaiveDate>,
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
    is_date_unavailable: Option<DayRule>,
    disabled: bool,
    previous_label: Option<SharedString>,
    next_label: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(NaiveDate)>>,
    style: StyleRefinement,
}

impl Calendar {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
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
    /// a day of the weekend. It is shown as the days outside them are, and the keys pass over it.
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

    pub fn on_change(mut self, handler: impl Fn(NaiveDate) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Calendar);

impl IntoElement for Calendar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let selected = signal(self.value);
        let on_change = self.on_change;
        let calendar = MonthCalendar {
            chosen: selected,
            opens_on: chrono::Local::now().date_naive(),
            min: self.min,
            max: self.max,
            disabled: self.disabled,
            allows: self
                .is_date_unavailable
                .map(|is_unavailable| Rc::new(move |day| !is_unavailable(day)) as DayRule),
            previous_label: self.previous_label.unwrap_or(l.previous_month),
            next_label: self.next_label.unwrap_or(l.next_month),
            in_sheet: false,
            takes_focus: false,
            choose: Rc::new(move |day| {
                selected.set(Some(day));
                if let Some(cb) = &on_change {
                    cb(day);
                }
            }),
        };
        let host = calendar
            .build()
            .label(self.label)
            .p(px(t.space.s3))
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.date_picker_background))
            .border_1()
            .border_color(token_color(|c| c.border_default));

        apply_style(host, self.style).into_element()
    }
}
