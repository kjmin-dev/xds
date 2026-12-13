//! Selection, date, time, and color picker components:
//! [`Select`], [`Combobox`], [`DatePicker`], [`DateRangePicker`], [`TimePicker`],
//! [`DateTimePicker`], [`ColorPicker`].
//!
//! `Select` and `Combobox` virtualize long option lists with `nsh_core::prelude::list`
//! so 10,000+ options mount only the visible viewport rows (`O(viewport)`).

use std::rc::Rc;

use acme_tokens as tokens;
use chrono::{Datelike as _, NaiveDate};
use nsh_core::prelude::*;
use unicode_normalization::UnicodeNormalization as _;

use crate::a11y::styled_root;
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, active_hsla, sizes, theme, token_color};

/// Folds diacritics via Unicode NFD for accent-insensitive Combobox filtering.
fn fold_search(input: &str) -> String {
    input
        .nfd()
        .filter(|ch| !unicode_normalization::char::is_combining_mark(*ch))
        .flat_map(char::to_lowercase)
        .collect()
}

/// An option inside [`Select`] or [`Combobox`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SelectOption {
    pub value: SharedString,
    pub label: SharedString,
    pub disabled: bool,
}

impl SelectOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            disabled: false,
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// Dropdown selector with native virtualized list rendering for large option sets.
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
    root: View,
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
            root: view(),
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
        let placeholder = self
            .placeholder
            .unwrap_or_else(|| SharedString::from("Select…"));
        let on_change = self.on_change;
        let on_values = self.on_values_change;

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

        let trigger = nsh_base::button()
            .disabled(disabled)
            .expanded(move || Some(open.get()))
            .has_popup(true)
            .flex_row()
            .items_center()
            .justify_between()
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

        let opts_for_list = options;
        let dropdown = when(
            move || open.get(),
            move || {
                let opts = opts_for_list.clone();
                let count = opts.len();
                let on_c = on_change.clone();
                let on_v = on_values.clone();
                let list_h = ((count as f32) * s.control_sm).min(240.0).max(s.control_sm);
                view()
                    .w_full()
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
                    .overflow_hidden()
                    .child(
                        list(count, move |pos: Position| {
                            let opt = &opts[pos.index()];
                            let val = opt.value.clone();
                            let val_check = opt.value.clone();
                            let lbl = opt.label.clone();
                            let opt_disabled = opt.disabled;
                            let on_c = on_c.clone();
                            let on_v = on_v.clone();
                            nsh_base::button()
                                .disabled(opt_disabled)
                                .flex_row()
                                .items_center()
                                .justify_between()
                                .w_full()
                                .h(px(s.control_sm))
                                .px(px(t.space.s3))
                                .hover(|st| st.bg(token_color(|c| c.control_hover)))
                                .on_press(move |(): &()| {
                                    if opt_disabled {
                                        return;
                                    }
                                    if multiple {
                                        let next = selected_multi.with_untracked(|cur| {
                                            let mut v = cur.clone();
                                            if let Some(pos) = v.iter().position(|x| x == &val) {
                                                v.remove(pos);
                                            } else {
                                                v.push(val.clone());
                                            }
                                            v
                                        });
                                        selected_multi.set(next.clone());
                                        if let Some(cb) = &on_v {
                                            cb(next);
                                        }
                                    } else {
                                        selected_single.set(Some(val.clone()));
                                        open.set(false);
                                        if let Some(cb) = &on_c {
                                            cb(val.clone());
                                        }
                                    }
                                })
                                .child(text(lbl).typography(t.typography.body).text_color(
                                    if opt_disabled {
                                        token_color(|c| c.text_disabled)
                                    } else {
                                        token_color(|c| c.text_primary)
                                    },
                                ))
                                .child(when(
                                    move || {
                                        if multiple {
                                            selected_multi.with(|v| v.contains(&val_check))
                                        } else {
                                            selected_single.with(|v| v.as_ref() == Some(&val_check))
                                        }
                                    },
                                    move || {
                                        icon(tokens::Icon::Check)
                                            .icon_size(IconSize::Sm)
                                            .text_color(token_color(|c| c.accent_default))
                                            .into_element()
                                    },
                                ))
                        })
                        .estimated_item_size(px(s.control_sm))
                        .w_full()
                        .h(px(list_h)),
                    )
                    .into_element()
            },
        );

        let mut col = self.root.flex_col().w_full().gap(px(t.space.s1));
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
        col.into_element()
    }
}

/// Filterable autocomplete dropdown with Unicode NFD accent-insensitive search and
/// native `list()` virtualization.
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
    root: View,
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
            root: view(),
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
        let empty_lbl = self.empty_label.unwrap_or(l.no_matches);
        let on_change = self.on_change;
        let on_values = self.on_values_change;

        let mut search_input = nsh_base::input()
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
        if let Some(ph) = self.placeholder {
            search_input = search_input.placeholder(ph.to_string());
        }

        let input_frame = view()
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
            .border_color(if self.error.is_some() {
                token_color(|c| c.status_danger)
            } else {
                token_color(|c| c.field_border)
            })
            .child(search_input)
            .child(
                nsh_base::button()
                    .disabled(disabled)
                    .size(px(20.0))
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
            );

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

        let opts_ref = folded_options;
        let dropdown = when(
            move || open.get(),
            move || {
                let idxs = filtered.get();
                if idxs.is_empty() {
                    return view()
                        .w_full()
                        .p(px(t.space.s3))
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.background_raised))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .child(
                            text(empty_lbl.clone())
                                .typography(t.typography.detail)
                                .text_color(token_color(|c| c.text_secondary)),
                        )
                        .into_element();
                }
                let count = idxs.len();
                let list_h = ((count as f32) * s.control_sm).min(240.0).max(s.control_sm);
                let opts = opts_ref.clone();
                let on_c = on_change.clone();
                let on_v = on_values.clone();
                view()
                    .w_full()
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
                    .overflow_hidden()
                    .child(
                        list(count, move |pos: Position| {
                            let (opt, _) = &opts[idxs[pos.index()]];
                            let val = opt.value.clone();
                            let val_check = opt.value.clone();
                            let lbl = opt.label.clone();
                            let lbl_fill = opt.label.clone();
                            let opt_disabled = opt.disabled;
                            let on_c = on_c.clone();
                            let on_v = on_v.clone();
                            nsh_base::button()
                                .disabled(opt_disabled)
                                .flex_row()
                                .items_center()
                                .justify_between()
                                .w_full()
                                .h(px(s.control_sm))
                                .px(px(t.space.s3))
                                .hover(|st| st.bg(token_color(|c| c.control_hover)))
                                .on_press(move |(): &()| {
                                    if opt_disabled {
                                        return;
                                    }
                                    if multiple {
                                        let next = selected_multi.with_untracked(|cur| {
                                            let mut v = cur.clone();
                                            if let Some(pos) = v.iter().position(|x| x == &val) {
                                                v.remove(pos);
                                            } else {
                                                v.push(val.clone());
                                            }
                                            v
                                        });
                                        selected_multi.set(next.clone());
                                        if let Some(cb) = &on_v {
                                            cb(next);
                                        }
                                    } else {
                                        selected_single.set(Some(val.clone()));
                                        query.set(lbl_fill.clone());
                                        open.set(false);
                                        if let Some(cb) = &on_c {
                                            cb(val.clone());
                                        }
                                    }
                                })
                                .child(text(lbl).typography(t.typography.body).text_color(
                                    if opt_disabled {
                                        token_color(|c| c.text_disabled)
                                    } else {
                                        token_color(|c| c.text_primary)
                                    },
                                ))
                                .child(when(
                                    move || {
                                        if multiple {
                                            selected_multi.with(|v| v.contains(&val_check))
                                        } else {
                                            selected_single.with(|v| v.as_ref() == Some(&val_check))
                                        }
                                    },
                                    move || {
                                        icon(tokens::Icon::Check)
                                            .icon_size(IconSize::Sm)
                                            .text_color(token_color(|c| c.accent_default))
                                            .into_element()
                                    },
                                ))
                        })
                        .estimated_item_size(px(s.control_sm))
                        .w_full()
                        .h(px(list_h)),
                    )
                    .into_element()
            },
        );

        let mut col = self.root.flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(input_frame).child(dropdown);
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
        col.into_element()
    }
}

/// Date picker with calendar grid popover.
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
    root: View,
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
            root: view(),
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

styled_root!(DatePicker);

impl IntoElement for DatePicker {
    fn into_element(self) -> AnyElement {
        let tok = theme();
        let sz = sizes();
        let lbls = labels();
        let picked = signal(self.value);
        let open = signal(false);
        let fallback_today = self
            .value
            .unwrap_or_else(|| chrono::Local::now().date_naive());
        let cursor_month = signal((fallback_today.year(), fallback_today.month()));
        let placeholder = self
            .placeholder
            .unwrap_or_else(|| SharedString::from("YYYY-MM-DD"));
        let disabled = self.disabled;
        let min = self.min;
        let max = self.max;
        let on_change = self.on_change;
        let prev_lbl = self.previous_label.unwrap_or(lbls.previous_month);
        let next_lbl = self.next_label.unwrap_or(lbls.next_month);

        let trigger = nsh_base::button()
            .disabled(disabled)
            .expanded(move || Some(open.get()))
            .flex_row()
            .items_center()
            .justify_between()
            .w_full()
            .h(px(sz.control_md))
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
                text(move || {
                    picked.get().map_or_else(
                        || placeholder.clone(),
                        |d| SharedString::from(d.to_string()),
                    )
                })
                .typography(tok.typography.body)
                .text_color(token_color(|c| c.text_primary)),
            )
            .child(
                icon(tokens::Icon::Calendar)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        let t = tok;

        let cal = when(
            move || open.get(),
            move || {
                let (yr, mo) = cursor_month.get();
                let first = NaiveDate::from_ymd_opt(yr, mo, 1).unwrap_or(fallback_today);
                let next_first = if mo == 12 {
                    NaiveDate::from_ymd_opt(yr + 1, 1, 1)
                } else {
                    NaiveDate::from_ymd_opt(yr, mo + 1, 1)
                }
                .unwrap_or(first);
                let days_in_month = (next_first - first).num_days().max(28) as u32;
                let mut grid = view().flex_row().flex_wrap().gap(px(4.0)).w(px(236.0));
                for day in 1..=days_in_month {
                    let Some(date) = NaiveDate::from_ymd_opt(yr, mo, day) else {
                        continue;
                    };
                    let out_of_range =
                        min.is_some_and(|lo| date < lo) || max.is_some_and(|hi| date > hi);
                    let on_c = on_change.clone();
                    grid = grid.child(
                        nsh_base::button()
                            .disabled(out_of_range)
                            .size(px(30.0))
                            .items_center()
                            .justify_center()
                            .rounded(px(t.radius.sm))
                            .bg(move || {
                                if picked.get() == Some(date) {
                                    token_color(|c| c.accent_default)
                                } else {
                                    AdaptiveColor::TRANSPARENT
                                }
                            })
                            .hover(|st| st.bg(token_color(|c| c.control_hover)))
                            .on_press(move |(): &()| {
                                if !out_of_range {
                                    picked.set(Some(date));
                                    open.set(false);
                                    if let Some(cb) = &on_c {
                                        cb(Some(date));
                                    }
                                }
                            })
                            .child(
                                text(SharedString::from(day.to_string()))
                                    .typography(t.typography.detail)
                                    .text_color(move || {
                                        if out_of_range {
                                            token_color(|c| c.text_disabled)
                                        } else if picked.get() == Some(date) {
                                            token_color(|c| c.text_on_accent)
                                        } else {
                                            token_color(|c| c.text_primary)
                                        }
                                    }),
                            ),
                    );
                }

                view()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .p(px(t.space.s3))
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .justify_between()
                            .child(
                                nsh_base::button()
                                    .accessibility_label(Some(prev_lbl.clone()))
                                    .size(px(26.0))
                                    .items_center()
                                    .justify_center()
                                    .on_press(move |(): &()| {
                                        let (y, m) = cursor_month.get_untracked();
                                        cursor_month.set(if m == 1 {
                                            (y - 1, 12)
                                        } else {
                                            (y, m - 1)
                                        });
                                    })
                                    .child(icon(tokens::Icon::ChevronLeft).icon_size(IconSize::Sm)),
                            )
                            .child(
                                text(SharedString::from(format!("{yr}-{mo:02}")))
                                    .typography(t.typography.label)
                                    .text_color(token_color(|c| c.text_primary)),
                            )
                            .child(
                                nsh_base::button()
                                    .accessibility_label(Some(next_lbl.clone()))
                                    .size(px(26.0))
                                    .items_center()
                                    .justify_center()
                                    .on_press(move |(): &()| {
                                        let (y, m) = cursor_month.get_untracked();
                                        cursor_month.set(if m == 12 {
                                            (y + 1, 1)
                                        } else {
                                            (y, m + 1)
                                        });
                                    })
                                    .child(
                                        icon(tokens::Icon::ChevronRight).icon_size(IconSize::Sm),
                                    ),
                            ),
                    )
                    .child(grid)
                    .into_element()
            },
        );

        let mut col = self.root.flex_col().w_full().gap(px(t.space.s1));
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
        col.into_element()
    }
}

/// Start/end date span for [`DateRangePicker`].
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct DateRange {
    pub start: NaiveDate,
    pub end: NaiveDate,
}

/// Date range selector.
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
    disabled: bool,
    on_change: Option<Rc<dyn Fn(Option<DateRange>)>>,
    root: View,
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
            disabled: false,
            on_change: None,
            root: view(),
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

impl IntoElement for DateRangePicker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let l = labels();
        let start_val = signal(self.value.map(|r| r.start));
        let end_val = signal(self.value.map(|r| r.end));
        let on_change = self.on_change;
        let on_start = on_change.clone();
        let _constraints = (self.min_length, self.max_length, self.placeholder);

        let mut start_picker = DatePicker::new()
            .label(self.start_label.unwrap_or(l.start))
            .value(self.value.map(|r| r.start))
            .disabled(self.disabled)
            .on_change(move |d| {
                start_val.set(d);
                if let (Some(s), Some(e)) = (d, end_val.get_untracked()) {
                    let (a, b) = if s <= e { (s, e) } else { (e, s) };
                    if let Some(cb) = &on_start {
                        cb(Some(DateRange { start: a, end: b }));
                    }
                }
            });
        let mut end_picker = DatePicker::new()
            .label(self.end_label.unwrap_or(l.end))
            .value(self.value.map(|r| r.end))
            .disabled(self.disabled)
            .on_change(move |d| {
                end_val.set(d);
                if let (Some(s), Some(e)) = (start_val.get_untracked(), d) {
                    let (a, b) = if s <= e { (s, e) } else { (e, s) };
                    if let Some(cb) = &on_change {
                        cb(Some(DateRange { start: a, end: b }));
                    }
                }
            });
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

        let mut col = self.root.flex_col().w_full().gap(px(t.space.s1));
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
        col.into_element()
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
    root: View,
}

impl TimePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            min: None,
            max: None,
            step: 15,
            placeholder: None,
            description: None,
            error: None,
            locale: None,
            disabled: false,
            on_change: None,
            root: view(),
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

impl IntoElement for TimePicker {
    fn into_element(self) -> AnyElement {
        let step = self.step.clamp(1, 60);
        let mut options = Vec::new();
        let mut mins = 0u32;
        while mins < 24 * 60 {
            let formatted = SharedString::from(format!("{:02}:{:02}", mins / 60, mins % 60));
            let in_min = self
                .min
                .as_ref()
                .is_none_or(|lo| formatted.as_str() >= lo.as_str());
            let in_max = self
                .max
                .as_ref()
                .is_none_or(|hi| formatted.as_str() <= hi.as_str());
            if in_min && in_max {
                options.push(SelectOption::new(formatted.clone(), formatted));
            }
            mins += step;
        }
        let _locale = self.locale;
        let mut sel = Select::new(options)
            .placeholder(
                self.placeholder
                    .unwrap_or_else(|| SharedString::from("HH:MM")),
            )
            .disabled(self.disabled);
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
        self.root.w_full().child(sel).into_element()
    }
}

/// Size token for [`DateTimePicker`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash)]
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
    root: View,
}

impl DateTimePicker {
    pub fn new() -> Self {
        Self {
            label: None,
            value: None,
            default_value: None,
            min: None,
            max: None,
            step: 15,
            use24_hour: true,
            placeholder: None,
            description: None,
            error: None,
            disabled: false,
            size: None,
            on_value_change: None,
            root: view(),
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

impl IntoElement for DateTimePicker {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let _sz = self
            .size
            .or_else(|| defaults().date_time_picker.size)
            .unwrap_or_default();
        let _cfg = (self.min, self.max, self.use24_hour, self.placeholder);
        let initial = self.value.or(self.default_value).unwrap_or_default();
        let (init_date, init_time) = initial.split_once('T').map_or((None, None), |(d, tm)| {
            (
                NaiveDate::parse_from_str(d, "%Y-%m-%d").ok(),
                Some(SharedString::from(tm.to_owned())),
            )
        });

        let date_sig = signal(init_date);
        let time_sig = signal(
            init_time
                .clone()
                .unwrap_or_else(|| SharedString::from("09:00")),
        );
        let on_change = self.on_value_change;
        let on_date = on_change.clone();

        let dp = DatePicker::new()
            .value(init_date)
            .disabled(self.disabled)
            .on_change(move |d| {
                date_sig.set(d);
                if let Some(d) = d
                    && let Some(cb) = &on_date
                {
                    cb(SharedString::from(format!(
                        "{d}T{}",
                        time_sig.get_untracked()
                    )));
                }
            });

        let mut tp = TimePicker::new().step(self.step).disabled(self.disabled);
        if let Some(tm) = init_time {
            tp = tp.value(tm);
        }
        tp = tp.on_change(move |tm| {
            time_sig.set(tm.clone());
            if let Some(d) = date_sig.get_untracked()
                && let Some(cb) = &on_change
            {
                cb(SharedString::from(format!("{d}T{tm}")));
            }
        });

        let mut col = self.root.flex_col().w_full().gap(px(t.space.s1));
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
                .child(dp.flex_1())
                .child(tp.w(px(120.0))),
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
        col.into_element()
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

/// Hex color picker with swatch buttons and hex text input.
pub struct ColorPicker {
    label: Option<SharedString>,
    value: SharedString,
    swatches: Vec<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_commit: Option<Rc<dyn Fn(SharedString)>>,
    root: View,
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
            root: view(),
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

        let mut col = self.root.flex_col().w_full().gap(px(t.space.s2));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(row);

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
                        .size(px(22.0))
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
            col = col.child(swatch_row);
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
        col.into_element()
    }
}
