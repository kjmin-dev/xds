//! Selection, date, time, and color picker components:
//! [`Select`], [`Combobox`], [`DatePicker`], [`DateRangePicker`], [`TimePicker`],
//! [`DateTimePicker`], [`ColorPicker`].
//!
//! `Select` and `Combobox` virtualize long option lists with `nsh_core::prelude::list`
//! so 10,000+ options mount only the visible viewport rows (`O(viewport)`).

use std::cell::RefCell;
use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use chrono::{Datelike as _, Months, NaiveDate, Weekday};
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;
use nsh_core::time::{Instant, now};
use unicode_normalization::UnicodeNormalization as _;

use crate::a11y::{Said, apply_style, styled_root};
use crate::components::buttons::{ButtonVariant, button};
use crate::components::media::{IconSize, icon};
use crate::components::sheet::{Row, SheetOptions, list_height, row, sheet};
use crate::defaults::defaults;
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

/// An option inside [`Select`] or [`Combobox`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct SelectOption {
    pub value: SharedString,
    pub label: SharedString,
    /// A line of help under the label, in the list only.
    pub description: Option<SharedString>,
    #[prop(default)]
    pub disabled: bool,
}

impl SelectOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            description: None,
            disabled: false,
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
}

/// The height of an option in the popup of a [`Select`] or a [`Combobox`].
fn option_height(option: &SelectOption) -> f32 {
    let help = &theme().typography.detail;
    let help = option
        .description
        .as_ref()
        .map_or(0.0, |_| help.line_height_px());
    sizes().control_sm + help
}

/// The height of that popup: all of `options`, up to a height past which they scroll.
fn popup_height<'a>(options: impl Iterator<Item = &'a SelectOption>) -> f32 {
    let options: f32 = options.map(option_height).sum();
    options.min(240.0).max(sizes().control_sm)
}

/// A row of that popup, with a check while `chosen` holds.
fn option_row(
    option: &SelectOption,
    chosen: impl Fn() -> bool + 'static,
    on_press: impl Fn() + 'static,
) -> nsh_base::ButtonElement {
    let t = theme();
    let disabled = option.disabled;
    let color = move |enabled: AdaptiveColor| {
        if disabled {
            token_color(|c| c.text_disabled)
        } else {
            enabled
        }
    };
    let mut words = view().flex_col().flex_1().child(
        text(option.label.clone())
            .typography(t.typography.body)
            .text_color(color(token_color(|c| c.text_primary))),
    );
    if let Some(description) = option.description.clone() {
        words = words.child(
            text(description)
                .typography(t.typography.detail)
                .text_color(color(token_color(|c| c.text_secondary))),
        );
    }
    let chosen = Rc::new(chosen);
    let checked = Rc::clone(&chosen);
    nsh_base::button()
        .disabled(disabled)
        .selected(move || chosen())
        .flex_row()
        .items_center()
        .justify_between()
        .w_full()
        .h(px(option_height(option)))
        .px(px(t.space.s3))
        .hover(|st| st.bg(token_color(|c| c.control_hover)))
        .on_press(move |(): &()| {
            if !disabled {
                on_press();
            }
        })
        .child(words)
        .child(when(
            move || checked(),
            || {
                icon(tokens::Icon::Check)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.accent_default))
                    .into_element()
            },
        ))
}

/// How long what was typed is kept before a search starts again.
const TYPING_PAUSE: Duration = Duration::from_millis(500);

/// What a person types to jump to an option: the characters that came one soon after another.
#[derive(Default)]
struct Typed {
    text: String,
    at: Option<Instant>,
}

impl Typed {
    /// The option that `key`, typed at `at`, leads to from `current`: the next one
    /// that starts with it, or with what was typed just before it as well, the first that starts
    /// with all of it.
    fn jump(
        &mut self,
        key: &str,
        at: Instant,
        labels: &[String],
        current: Option<usize>,
    ) -> Option<usize> {
        let typed = fold_search(key);
        if typed.trim().is_empty() {
            return None;
        }
        if self
            .at
            .is_none_or(|last| at.duration_since(last) > TYPING_PAUSE)
        {
            self.text.clear();
        }
        self.at = Some(at);
        self.text.push_str(&typed);
        let find = |text: &str, from: usize| {
            (0..labels.len())
                .map(|step| (from + step) % labels.len())
                .find(|&at| labels[at].starts_with(text))
        };
        let after = current.map_or(0, |at| at + 1);
        if self.text == typed {
            return find(&typed, after);
        }
        find(&self.text, 0).or_else(|| {
            self.text = typed;
            find(&self.text, after)
        })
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
        let open = signal(false);
        let selected_single = signal(self.value);
        let selected_multi = signal(self.values);
        let multiple = self.multiple;
        let disabled = self.disabled;
        let placeholder = self.placeholder.unwrap_or_else(|| labels().choose);
        let on_change = self.on_change;
        let on_values = self.on_values_change;
        // The option that typing led to, which Enter chooses.
        let reached = signal(None::<usize>);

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

        let said = self.said.unwrap_or_else(|| {
            Said::of(
                self.label.as_ref(),
                self.description.as_ref(),
                self.error.as_ref(),
            )
        });
        let trigger = said
            .on_button(nsh_base::button(), trigger_text.clone())
            .disabled(disabled)
            .expanded(move || Some(open.get()))
            .has_popup(true)
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .h(px(self.control_height.unwrap_or(s.control_md)))
            .px(px(t.space.s3))
            .rounded(px(t.radius.md))
            .bg(if disabled {
                token_color(|c| c.background_disabled)
            } else {
                token_color(|c| c.field_background)
            })
            .border_1()
            .border_color(if self.error.is_some() {
                token_color(|c| c.status_danger)
            } else {
                token_color(|c| c.field_border)
            })
            .on_press(move |(): &()| {
                if !disabled {
                    reached.set(None);
                    open.set(!open.get_untracked());
                }
            })
            .child(
                text(trigger_text)
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(
                icon(tokens::Icon::ChevronsUpDown)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );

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

        let labels: Rc<[String]> = options
            .iter()
            .map(|option| {
                if option.disabled {
                    String::new()
                } else {
                    fold_search(&option.label)
                }
            })
            .collect();

        let opts_for_list = options;
        let dropdown = if input() == Input::Touch {
            // Full list rows in a sheet titled with the label, instead of a popup as wide as
            // the field.
            let opts = opts_for_list;
            let count = opts.len();
            let listed = Rc::clone(&opts);
            let rows = move |at: Option<usize>| {
                let opts = listed.clone();
                let choose = choose.clone();
                let rows = rows_of(count, move |pos: Position| {
                    let opt = &opts[pos.index()];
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
                .h(px(list_height(count)));
                match at {
                    Some(at) => rows.initial_scroll_index(at),
                    None => rows,
                }
            };
            let content = when(
                move || open.get(),
                move || {
                    if multiple {
                        rows(None).into_element()
                    } else {
                        // A long list (a day's times) opens with the chosen option in view, so it
                        // is made again when the choice changes.
                        let opts = Rc::clone(&opts);
                        let rows = rows.clone();
                        dynamic(move || {
                            let at = selected_single.with(|val| {
                                opts.iter().position(|opt| Some(&opt.value) == val.as_ref())
                            });
                            rows(at)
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
            when(
                move || open.get(),
                move || {
                    let opts = opts_for_list.clone();
                    let count = opts.len();
                    let choose = choose.clone();
                    let height = popup_height(opts.iter());
                    let list = element_ref();
                    // Typing the start of an option moves to it, as the hour does in a list of
                    // times, and Enter then chooses it.
                    {
                        let (opts, labels) = (opts.clone(), labels.clone());
                        let typed = RefCell::new(Typed::default());
                        on_key_char(KeyOptions::default(), move |text| {
                            let from = reached.get_untracked();
                            let to = typed.borrow_mut().jump(text, now(), &labels, from);
                            if let Some(at) = to {
                                reached.set(Some(at));
                                list.scroll_to_index(at as u32, percentage(0.5), px(0.0), false);
                                announce_for_accessibility(opts[at].label.to_string());
                            }
                        });
                        let (opts, choose) = (opts_for_list.clone(), choose.clone());
                        effect(move || {
                            let Some(at) = reached.get() else {
                                return;
                            };
                            let (opts, choose) = (opts.clone(), choose.clone());
                            let from_field = KeyOptions {
                                for_focus: true,
                                ..KeyOptions::default()
                            };
                            on_key_with("enter", from_field, move |_| choose(&opts[at].value));
                        });
                    }
                    // A long list opens with the chosen option in view.
                    let at = selected_single
                        .with_untracked(|val| {
                            opts.iter().position(|opt| Some(&opt.value) == val.as_ref())
                        })
                        .unwrap_or(0);
                    let popup = element_ref();
                    // A row with the focus takes Enter itself.
                    popup.on_focus_in(move || reached.set(None));
                    view()
                        .element_ref(&popup)
                        .w_full()
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.background_raised))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .overflow_hidden()
                        .child(
                            rows_of(count, move |pos: Position| {
                                let index = pos.index();
                                let opt = &opts[index];
                                let val = opt.value.clone();
                                let val_check = opt.value.clone();
                                let choose = choose.clone();
                                option_row(opt, move || chosen(&val_check), move || choose(&val))
                                    .style_when(
                                        move || reached.get() == Some(index),
                                        |st| st.bg(token_color(|c| c.control_hover)),
                                    )
                            })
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

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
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

/// Filterable autocomplete dropdown with Unicode NFD accent-insensitive search and
/// native `list()` virtualization. Where a finger presses it, it looks like a [`Select`] and
/// opens a [`BottomSheet`](crate::BottomSheet) titled with `label`, a search field over its
/// options as full list rows.
pub struct Combobox {
    label: Option<SharedString>,
    options: Vec<SelectOption>,
    value: Option<SharedString>,
    values: Vec<SharedString>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    empty_label: Option<SharedString>,
    disabled: bool,
    multiple: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_values_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl Combobox {
    pub fn new(options: impl IntoIterator<Item = SelectOption>) -> Self {
        Self {
            label: None,
            options: options.into_iter().collect(),
            value: None,
            values: Vec::new(),
            placeholder: None,
            description: None,
            error: None,
            empty_label: None,
            disabled: false,
            multiple: false,
            on_change: None,
            on_values_change: None,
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
}

styled_root!(Combobox);

impl IntoElement for Combobox {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let touch = input() == Input::Touch;
        let folded_options: Rc<[(SelectOption, String)]> = Rc::from(
            self.options
                .into_iter()
                .map(|opt| {
                    let key = fold_search(opt.label.as_str());
                    (opt, key)
                })
                .collect::<Vec<_>>(),
        );
        let query = signal(SharedString::from(""));
        let open = signal(false);
        let selected_single = signal(self.value);
        let selected_multi = signal(self.values);
        let multiple = self.multiple;
        let disabled = self.disabled;
        let invalid = self.error.is_some();
        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let empty_lbl = self.empty_label.unwrap_or(l.no_matches);
        let on_change = self.on_change;
        let on_values = self.on_values_change;

        let folded_for_filter = Rc::clone(&folded_options);
        let filtered = computed(move || {
            let needle = fold_search(query.get().as_str());
            let indices: Vec<usize> = if needle.is_empty() {
                (0..folded_for_filter.len()).collect()
            } else {
                folded_for_filter
                    .iter()
                    .enumerate()
                    .filter_map(|(idx, (_, key))| key.contains(&needle).then_some(idx))
                    .collect()
            };
            Rc::new(indices)
        });

        // What choosing an option does, and whether an option is chosen: the same for the
        // rows of the list under the field and of the sheet.
        let choose: Rc<dyn Fn(&SelectOption)> = Rc::new(move |opt| {
            if opt.disabled {
                return;
            }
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
            } else {
                selected_single.set(Some(opt.value.clone()));
                // The field under a pointer shows what was chosen; the sheet's search field
                // starts empty the next time, with every option under it.
                query.set(if touch {
                    SharedString::from("")
                } else {
                    opt.label.clone()
                });
                open.set(false);
                if let Some(cb) = &on_change {
                    cb(opt.value.clone());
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

        let field = |frame: View| {
            frame
                .flex_row()
                .items_center()
                .gap(px(t.space.s2))
                .w_full()
                .h(px(s.control_md))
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
        };

        let mut search_input = said
            .clone()
            .on(nsh_base::input())
            .value(move || query.get().to_string())
            .readonly(disabled)
            .flex_1()
            .typography(t.typography.body)
            .text_color(token_color(|c| c.text_primary))
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .on_change(move |raw: &str| {
                query.set(SharedString::from(raw.to_owned()));
                open.set(true);
            });
        if let Some(ph) = self.placeholder.clone() {
            search_input = search_input.placeholder(ph.to_string());
        }

        // The options that match what was typed, made again as it changes: `row` draws one,
        // `height` is the list's for the options it shows, each about `row_height` tall.
        let matches = {
            let opts = Rc::clone(&folded_options);
            move |row_height: f32,
                  height: fn(&[&SelectOption]) -> f32,
                  row: Rc<dyn Fn(&SelectOption) -> AnyElement>| {
                let opts = opts.clone();
                let empty_lbl = empty_lbl.clone();
                when(
                    move || open.get(),
                    move || {
                        let opts = opts.clone();
                        let empty_lbl = empty_lbl.clone();
                        let row = row.clone();
                        dynamic(move || {
                            let idxs = filtered.get();
                            if idxs.is_empty() {
                                return view()
                                    .w_full()
                                    .p(px(t.space.s3))
                                    .child(
                                        text(empty_lbl.clone())
                                            .typography(t.typography.detail)
                                            .text_color(token_color(|c| c.text_secondary)),
                                    )
                                    .into_element();
                            }
                            let count = idxs.len();
                            let opts = opts.clone();
                            let row = row.clone();
                            let shown: Vec<&SelectOption> =
                                idxs.iter().map(|&idx| &opts[idx].0).collect();
                            let height = height(&shown);
                            rows_of(count, move |pos: Position| row(&opts[idxs[pos.index()]].0))
                                .estimated_item_size(px(row_height))
                                .w_full()
                                .h(px(height))
                                .into_element()
                        })
                    },
                )
            }
        };

        let (control, surface) = if touch {
            // Closed, it looks like a Select: the options are in a sheet, under a search
            // field at its top, since a list under the field on the page would be hidden by
            // the keyboard the field brings up.
            let placeholder = self.placeholder.unwrap_or_else(|| SharedString::from(""));
            let opts_for_label = Rc::clone(&folded_options);
            let summary = move || {
                let label_of = |val: &SharedString| {
                    opts_for_label
                        .iter()
                        .find(|(opt, _)| opt.value == *val)
                        .map(|(opt, _)| opt.label.clone())
                };
                if multiple {
                    let labels: Vec<SharedString> =
                        selected_multi.with(|vals| vals.iter().filter_map(&label_of).collect());
                    if labels.is_empty() {
                        placeholder.clone()
                    } else {
                        SharedString::from(
                            labels
                                .iter()
                                .map(SharedString::as_str)
                                .collect::<Vec<_>>()
                                .join(", "),
                        )
                    }
                } else {
                    selected_single
                        .with(|val| val.as_ref().and_then(&label_of))
                        .unwrap_or_else(|| placeholder.clone())
                }
            };
            let control = said
                .on_button(nsh_base::button(), summary.clone())
                .disabled(disabled)
                .expanded(move || Some(open.get()))
                .has_popup(true)
                .w_full()
                .on_press(move |(): &()| {
                    if !disabled {
                        open.set(true);
                    }
                })
                .child(
                    field(view())
                        .justify_between()
                        .child(
                            text(summary)
                                .flex_1()
                                .truncate()
                                .typography(t.typography.body)
                                .text_color(token_color(|c| c.text_primary)),
                        )
                        .child(
                            icon(tokens::Icon::ChevronsUpDown)
                                .icon_size(IconSize::Sm)
                                .text_color(token_color(|c| c.text_secondary)),
                        ),
                )
                .into_element();

            let first = Rc::clone(&folded_options);
            let submit = choose.clone();
            let search = field(view()).child(
                search_input
                    // The sheet opens with the keyboard up, and its search key takes the
                    // first option that matches.
                    .auto_focus(true)
                    .return_key_type(ReturnKeyType::Search)
                    .on_submit(move |_: &str| {
                        let idxs = filtered.get_untracked();
                        if let Some((opt, _)) = idxs
                            .iter()
                            .map(|idx| &first[*idx])
                            .find(|(opt, _)| !opt.disabled)
                        {
                            submit(opt);
                        }
                    }),
            );
            let pick = choose;
            let rows = matches(
                s.list_row,
                |shown| list_height(shown.len()),
                Rc::new(move |opt: &SelectOption| {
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
            );
            let surface = sheet(
                move || open.get(),
                Rc::new(move || {
                    open.set(false);
                    query.set(SharedString::from(""));
                }),
                SheetOptions {
                    title: self.label.clone(),
                    ..SheetOptions::default()
                },
                view()
                    .flex_col()
                    .gap(px(t.space.s3))
                    .w_full()
                    .child(search)
                    .child(rows),
            );
            (control, surface)
        } else {
            let control = field(view())
                .child(search_input)
                .child(
                    nsh_base::button()
                        .disabled(disabled)
                        .accessibility_label(said.name)
                        .expanded(move || Some(open.get()))
                        .has_popup(true)
                        .size(px(s.icon_md))
                        .items_center()
                        .justify_center()
                        .on_press(move |(): &()| {
                            if !disabled {
                                open.set(!open.get_untracked());
                            }
                        })
                        .child(
                            icon(tokens::Icon::ChevronsUpDown)
                                .icon_size(IconSize::Sm)
                                .text_color(token_color(|c| c.text_secondary)),
                        ),
                )
                .into_element();
            let pick = choose;
            let row_height = s.control_sm;
            let surface = when(
                move || open.get(),
                move || {
                    let pick = pick.clone();
                    view()
                        .w_full()
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.background_raised))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .overflow_hidden()
                        .child(matches.clone()(
                            row_height,
                            |shown| popup_height(shown.iter().copied()),
                            Rc::new(move |opt: &SelectOption| {
                                let val = opt.value.clone();
                                let picked = opt.clone();
                                let pick = pick.clone();
                                option_row(opt, move || chosen(&val), move || pick(&picked))
                                    .into_element()
                            }),
                        ))
                        .into_element()
                },
            )
            .into_element();
            (control, surface)
        };

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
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
    allows: Option<Rc<dyn Fn(NaiveDate) -> bool>>,
    previous_label: SharedString,
    next_label: SharedString,
    in_sheet: bool,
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
            choose,
            ..
        } = self;
        let today = chrono::Local::now().date_naive();
        let opening = chosen.get_untracked().unwrap_or(self.opens_on);
        // The first day of the month shown.
        let month = signal(month_from(clamp(opening, min, max), 0));
        let tag = locale_tag(None);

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
                .on_press(move |(): &()| {
                    if !untracked(ends) {
                        month.set(month_from(month.get_untracked(), by));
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
        let grid = dynamic(move || {
            let mut col = view()
                .flex_col()
                .gap(px(t.space.s1))
                .child(week_row(weekday_row(&tag, cell)));
            for week in weeks_of(month.get(), first_weekday()) {
                let mut row = week_row(view().flex_row());
                for slot in week {
                    let Some(day) = slot else {
                        row = row.child(view().size(px(cell)));
                        continue;
                    };
                    let day_disabled = disabled
                        || day != clamp(day, min, max)
                        || allows.as_ref().is_some_and(|allows| !allows(day));
                    let is_selected = chosen.get() == Some(day);
                    let is_today = day == today;
                    let choose = choose.clone();

                    let mut btn = nsh_base::button()
                        .disabled(day_disabled)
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
            col.into_element()
        });

        view()
            .flex_col()
            .gap(px(t.space.s3))
            .child(header)
            .child(grid)
    }
}

/// A field for choosing one day from a calendar that opens under it. Where a finger presses it,
/// the calendar opens in a [`BottomSheet`](crate::BottomSheet) titled with `label`.
pub struct DatePicker {
    label: Option<SharedString>,
    value: Option<NaiveDate>,
    min: Option<NaiveDate>,
    max: Option<NaiveDate>,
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
    allows: Option<Rc<dyn Fn(NaiveDate) -> bool>>,
    style: StyleRefinement,
}

impl DatePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            min: None,
            max: None,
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

    /// Whether a day between `min` and `max` can be chosen. What it reads is followed.
    fn allows(mut self, allows: impl Fn(NaiveDate) -> bool + 'static) -> Self {
        self.allows = Some(Rc::new(allows));
        self
    }
}

styled_root!(DatePicker);

impl IntoElement for DatePicker {
    fn into_element(self) -> AnyElement {
        let tok = theme();
        let sz = sizes();
        let lbls = labels();
        let picked = self.chosen.unwrap_or_else(|| signal(self.value));
        let allows = self.allows;
        let open = signal(false);
        let placeholder = self
            .placeholder
            .unwrap_or_else(|| SharedString::from("YYYY-MM-DD"));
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
        let trigger = said
            .on_button(nsh_base::button(), shown.clone())
            .disabled(disabled)
            .expanded(move || Some(open.get()))
            .has_popup(true)
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .h(px(self.control_height.unwrap_or(sz.control_md)))
            .px(px(tok.space.s3))
            .rounded(px(tok.radius.md))
            .bg(if disabled {
                token_color(|c| c.background_disabled)
            } else {
                token_color(|c| c.field_background)
            })
            .border_1()
            .border_color(if self.error.is_some() {
                token_color(|c| c.status_danger)
            } else {
                token_color(|c| c.field_border)
            })
            .on_press(move |(): &()| {
                if !disabled {
                    open.set(!open.get_untracked());
                }
            })
            .child(
                text(shown)
                    .typography(tok.typography.body)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(
                icon(tokens::Icon::Calendar)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        let t = tok;

        let choose: Rc<dyn Fn(NaiveDate)> = Rc::new(move |day| {
            picked.set(Some(day));
            open.set(false);
            if let Some(cb) = &on_change {
                cb(Some(day));
            }
        });
        let in_sheet = input() == Input::Touch;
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
                allows: allows.clone(),
                previous_label: prev_lbl.clone(),
                next_label: next_lbl.clone(),
                in_sheet,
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

impl DateRangePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            min: None,
            max: None,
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
        let s = sizes();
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

        // Whether `date` can be pressed: inside `min..max`, and while an end is being chosen,
        // an end that makes the range as long as `min_length..max_length` asks.
        let pressable = move |date: NaiveDate| {
            if min.is_some_and(|lo| date < lo) || max.is_some_and(|hi| date > hi) {
                return false;
            }
            match (start.get(), end.get()) {
                (Some(from), None) if date >= from => {
                    is_long_enough(from, date, min_length, max_length)
                }
                _ => true,
            }
        };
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
                .disabled(move || !pressable(date))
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
                    if untracked(|| pressable(date)) {
                        press(date);
                    }
                })
                .child(
                    text(SharedString::from(date.day().to_string()))
                        .typography(t.typography.body)
                        .text_color(move || {
                            if !pressable(date) {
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
        let field = said
            .on_button(nsh_base::button(), shown.clone())
            .disabled(disabled)
            .expanded(move || Some(open.get()))
            .has_popup(true)
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s2))
            .w_full()
            .h(px(s.control_md))
            .px(px(t.space.s3))
            .rounded(px(t.radius.md))
            .bg(if disabled {
                token_color(|c| c.background_disabled)
            } else {
                token_color(|c| c.field_background)
            })
            .border_1()
            .border_color(if self.error.is_some() {
                token_color(|c| c.status_danger)
            } else {
                token_color(|c| c.field_border)
            })
            .on_press(move |(): &()| {
                if !disabled {
                    open.set(true);
                }
            })
            .child(
                text(shown)
                    .flex_1()
                    .truncate()
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_primary)),
            )
            .child(
                icon(tokens::Icon::Calendar)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );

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
                if start <= end && is_long_enough(start, end, min_length, max_length) {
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
                    start <= end && is_long_enough(start, end, min_length, max_length)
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
        if let Some(placeholder) = self.placeholder {
            start_picker = start_picker.placeholder(placeholder.clone());
            end_picker = end_picker.placeholder(placeholder);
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
        if let Some(val) = self.value {
            sel = sel.value(val);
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
    step: u32,
    use24_hour: bool,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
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
            step: DEFAULT_STEP,
            use24_hour: false,
            placeholder: None,
            description: None,
            error: None,
            disabled: false,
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
        dp = dp.said(said.named(part(&labels().date_field)));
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
            tp.on_change(move |time| {
                // A time chosen before any day is today's.
                let day = date_sig
                    .get_untracked()
                    .unwrap_or_else(|| chrono::Local::now().date_naive());
                if let Some(minutes) = parse_time(&time) {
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
            allows: None,
            previous_label: self.previous_label.unwrap_or(l.previous_month),
            next_label: self.next_label.unwrap_or(l.next_month),
            in_sheet: false,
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
