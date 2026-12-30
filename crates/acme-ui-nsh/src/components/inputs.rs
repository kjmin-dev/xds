//! Text, numeric, PIN, tag, file, and form container inputs:
//! [`TextField`], [`SearchField`], [`NumberField`], [`PinInput`], [`TagInput`],
//! [`FormField`], [`Fieldset`], [`FileUpload`].

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::LiveRegion;
use nsh_core::element::StyleRefinement;
use nsh_core::file_dialog::FileFilter;
use nsh_core::keymap::When;
use nsh_core::picker::FilePickRequest;
use nsh_core::prelude::*;

use crate::a11y::{Said, apply_style, format_remove_label, styled_root};
use crate::components::buttons::{ButtonVariant, button};
use crate::components::feedback::ProgressBar;
use crate::components::media::{IconSize, icon};
use crate::components::pickers::fold_search;
use crate::components::tier3::Items;
use crate::defaults::defaults;
use crate::formats::{locale_tag, number, parse_number};
use crate::labels::labels;
use crate::theme::{Input, TypographyExt as _, active_hsla, input, sizes, theme, token_color};

/// Validation state for [`TextField`] and [`SearchField`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash)]
pub enum FieldState {
    #[default]
    Default,
    Error,
}

/// Native text input field (single-line or multiline) with label, description, error, and slots.
pub struct TextField {
    label: Option<SharedString>,
    value: SharedString,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    leading: Option<AnyElement>,
    trailing: Option<AnyElement>,
    multiline: bool,
    rows: u32,
    max_length: Option<u32>,
    disabled: bool,
    read_only: bool,
    state: FieldState,
    secure: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_submit: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl TextField {
    pub fn new() -> Self {
        Self {
            label: None,
            value: SharedString::from(""),
            placeholder: None,
            description: None,
            error: None,
            leading: None,
            trailing: None,
            multiline: false,
            rows: 3,
            max_length: None,
            disabled: false,
            read_only: false,
            state: FieldState::Default,
            secure: false,
            on_change: None,
            on_submit: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = value.into();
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

    pub fn leading(mut self, leading: impl IntoElement) -> Self {
        self.leading = Some(leading.into_element());
        self
    }

    pub fn trailing(mut self, trailing: impl IntoElement) -> Self {
        self.trailing = Some(trailing.into_element());
        self
    }

    pub const fn multiline(mut self, multiline: bool) -> Self {
        self.multiline = multiline;
        self
    }

    pub const fn rows(mut self, rows: u32) -> Self {
        self.rows = rows;
        self
    }

    pub const fn max_length(mut self, max_length: u32) -> Self {
        self.max_length = Some(max_length);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn read_only(mut self, read_only: bool) -> Self {
        self.read_only = read_only;
        self
    }

    pub const fn state(mut self, state: FieldState) -> Self {
        self.state = state;
        self
    }

    pub const fn secure(mut self, secure: bool) -> Self {
        self.secure = secure;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_submit(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_submit = Some(Rc::new(handler));
        self
    }
}

impl Default for TextField {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(TextField);

impl IntoElement for TextField {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let invalid = self.error.is_some() || self.state == FieldState::Error;
        let border = if invalid {
            token_color(|c| c.field_border_invalid)
        } else {
            token_color(|c| c.field_border)
        };
        let bg = if self.disabled {
            token_color(|c| c.background_disabled)
        } else {
            token_color(|c| c.field_background)
        };

        let said = Said {
            invalid,
            ..Said::of(
                self.label.as_ref(),
                self.description.as_ref(),
                self.error.as_ref(),
            )
        };
        let mut field = said
            .on(nsh_base::input())
            .default_value(self.value.to_string())
            .multiline(self.multiline)
            .masked(self.secure)
            .readonly(self.read_only || self.disabled)
            .flex_1()
            .typography(t.typography.body)
            .text_color(if self.disabled {
                token_color(|c| c.text_disabled)
            } else {
                token_color(|c| c.text_primary)
            })
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .caret_color(move || active_hsla(|c| c.text_primary));

        if self.read_only && !self.disabled {
            // NSH leaves an input that takes no text out of the way of the Tab key.
            field = field.focusable(true);
        }
        if let Some(ph) = self.placeholder {
            field = field.placeholder(ph.to_string());
        }
        if let Some(max) = self.max_length {
            field = field.max_length(max);
        }
        if let Some(cb) = self.on_change {
            field = field.on_change(move |val: &str| cb(SharedString::from(val.to_owned())));
        }
        if let Some(cb) = self.on_submit {
            field = field.on_submit(move |val: &str| cb(SharedString::from(val.to_owned())));
        }

        let mut frame = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .w_full()
            .min_h(px(if self.multiline {
                f32::from(self.rows.min(20) as u16) * 20.0 + t.space.s3
            } else {
                s.control_md
            }))
            .px(px(t.space.s3))
            .py(px(if self.multiline { t.space.s2 } else { 0.0 }))
            .rounded(px(t.radius.md))
            .bg(bg)
            .border_1()
            .border_color(border);

        if let Some(leading) = self.leading {
            frame = frame.child(leading);
        }
        frame = frame.child(field);
        if let Some(trailing) = self.trailing {
            frame = frame.child(trailing);
        }

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(frame);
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

/// Search input with leading magnifying glass icon and trailing clear button.
pub struct SearchField {
    label: Option<SharedString>,
    value: SharedString,
    placeholder: Option<SharedString>,
    clear_label: Option<SharedString>,
    disabled: bool,
    read_only: bool,
    state: FieldState,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_submit: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl SearchField {
    pub fn new() -> Self {
        Self {
            label: None,
            value: SharedString::from(""),
            placeholder: None,
            clear_label: None,
            disabled: false,
            read_only: false,
            state: FieldState::Default,
            on_change: None,
            on_submit: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = value.into();
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn clear_label(mut self, label: impl Into<SharedString>) -> Self {
        self.clear_label = Some(label.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// The query can be selected and copied, and neither changed nor emptied.
    pub const fn read_only(mut self, read_only: bool) -> Self {
        self.read_only = read_only;
        self
    }

    pub const fn state(mut self, state: FieldState) -> Self {
        self.state = state;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_submit(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_submit = Some(Rc::new(handler));
        self
    }
}

impl Default for SearchField {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(SearchField);

impl IntoElement for SearchField {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let query = signal(self.value);
        let on_change = self.on_change;
        let on_clear = on_change.clone();
        let clear_lbl = self.clear_label.unwrap_or(l.clear);
        let disabled = self.disabled;
        let editable = !disabled && !self.read_only;

        // The magnifying glass shows what the field is for, so its label is only said.
        let said = Said {
            name: self.label,
            message: None,
            invalid: self.state == FieldState::Error,
        };
        let mut field = said
            .on(nsh_base::input())
            .value(move || query.get().to_string())
            .readonly(!editable)
            .flex_1()
            .typography(t.typography.body)
            .text_color(token_color(|c| c.text_primary))
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .on_change(move |val: &str| {
                let s = SharedString::from(val.to_owned());
                query.set(s.clone());
                if let Some(cb) = &on_change {
                    cb(s);
                }
            });
        if self.read_only && !disabled {
            field = field.focusable(true);
        }
        if let Some(ph) = self.placeholder {
            field = field.placeholder(ph.to_string());
        }
        if let Some(cb) = self.on_submit {
            field = field.on_submit(move |val: &str| cb(SharedString::from(val.to_owned())));
        }

        let border = if self.state == FieldState::Error {
            token_color(|c| c.status_danger)
        } else {
            token_color(|c| c.field_border)
        };

        let frame = view()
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
            .border_color(border)
            .child(
                icon(tokens::Icon::Search)
                    .icon_size(IconSize::Sm)
                    .text_color(token_color(|c| c.text_tertiary)),
            )
            .child(field)
            .child(when(
                move || editable && !query.get().is_empty(),
                move || {
                    let on_clear = on_clear.clone();
                    nsh_base::button()
                        .accessibility_label(Some(clear_lbl.clone()))
                        .size(px(20.0))
                        .items_center()
                        .justify_center()
                        .rounded(px(t.radius.full))
                        .hover(|st| st.bg(token_color(|c| c.control_hover)))
                        .on_press(move |(): &()| {
                            query.set(SharedString::from(""));
                            if let Some(cb) = &on_clear {
                                cb(SharedString::from(""));
                            }
                        })
                        .child(
                            icon(tokens::Icon::X)
                                .icon_size(IconSize::Sm)
                                .text_color(token_color(|c| c.text_secondary)),
                        )
                        .into_element()
                },
            ));

        apply_style(frame, self.style).into_element()
    }
}

/// The number a step of `by` from `from`, or 0 from an empty field, in the digits an `f64` holds:
/// 0.1 and 0.2 make 0.3, not 0.30000000000000004.
fn stepped(from: Option<f64>, by: f64) -> f64 {
    let raw = from.map_or(0.0, |from| from + by);
    let scale = 10_f64.powf((14.0 - raw.abs().max(1.0).log10().floor()).clamp(0.0, 15.0));
    (raw * scale).round() / scale
}

/// Numeric input with decrement/increment step buttons. `on_change` hears each number typed as
/// it is; leaving the field or Return brings it between `min` and `max`, and `on_commit` hears
/// that one.
pub struct NumberField {
    label: Option<SharedString>,
    value: f64,
    min: Option<f64>,
    max: Option<f64>,
    step: f64,
    locale: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    increment_label: Option<SharedString>,
    decrement_label: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(f64)>>,
    on_commit: Option<Rc<dyn Fn(f64)>>,
    style: StyleRefinement,
}

impl NumberField {
    pub fn new(value: f64) -> Self {
        Self {
            label: None,
            value,
            min: None,
            max: None,
            step: 1.0,
            locale: None,
            description: None,
            error: None,
            disabled: false,
            increment_label: None,
            decrement_label: None,
            on_change: None,
            on_commit: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn min(mut self, min: f64) -> Self {
        self.min = Some(min);
        self
    }

    pub const fn max(mut self, max: f64) -> Self {
        self.max = Some(max);
        self
    }

    pub const fn step(mut self, step: f64) -> Self {
        self.step = step;
        self
    }

    /// The BCP 47 locale whose decimal mark the field writes and reads: the device's unless set.
    pub fn locale(mut self, locale: impl Into<SharedString>) -> Self {
        self.locale = Some(locale.into());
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

    pub fn increment_label(mut self, label: impl Into<SharedString>) -> Self {
        self.increment_label = Some(label.into());
        self
    }

    pub fn decrement_label(mut self, label: impl Into<SharedString>) -> Self {
        self.decrement_label = Some(label.into());
        self
    }

    pub fn on_change(mut self, handler: impl Fn(f64) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_commit(mut self, handler: impl Fn(f64) + 'static) -> Self {
        self.on_commit = Some(Rc::new(handler));
        self
    }
}

styled_root!(NumberField);

impl IntoElement for NumberField {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let step = self.step;
        let disabled = self.disabled;
        let on_change = self.on_change;
        let on_commit = self.on_commit;
        let (min, max) = (self.min, self.max);
        let tag = locale_tag(self.locale.as_ref());

        // The text is the person's until they are done with it: `2` is on the way to `25` where
        // the least is 10, and `1.` to `1.5`. What the app heard last is kept beside it.
        let draft = signal(number(self.value, &tag));
        let told = signal(Some(self.value));
        let committed = signal(Some(self.value));
        let tell: Rc<dyn Fn(f64)> = Rc::new(move |next| {
            if told.get_untracked() != Some(next) {
                told.set(Some(next));
                if let Some(cb) = &on_change {
                    cb(next);
                }
            }
        });
        let typed_tag = tag.clone();
        // `None` while the field is empty. What is no number stands for the last one.
        let entered = move || {
            let text = draft.get_untracked();
            if text.trim().is_empty() {
                return None;
            }
            parse_number(&text, &typed_tag).or_else(|| told.get_untracked())
        };
        let shown_tag = tag.clone();
        let told_done = tell.clone();
        let done: Rc<dyn Fn(f64)> = Rc::new(move |value| {
            let value = min.map_or(value, |min| value.max(min));
            let value = max.map_or(value, |max| value.min(max));
            // Not a zero with a sign.
            let value = if value == 0.0 { 0.0 } else { value };
            draft.set(number(value, &shown_tag));
            told_done(value);
            if committed.get_untracked() != Some(value) {
                committed.set(Some(value));
                if let Some(cb) = &on_commit {
                    cb(value);
                }
            }
        });
        let finish: Rc<dyn Fn()> = {
            let (entered, done) = (entered.clone(), done.clone());
            Rc::new(move || {
                if !disabled && let Some(value) = entered() {
                    done(value);
                }
            })
        };
        let move_by: Rc<dyn Fn(f64)> = Rc::new(move |by| {
            if !disabled {
                done(stepped(entered(), by));
            }
        });

        let decrease = move_by.clone();
        let dec_btn = nsh_base::button()
            .disabled(disabled)
            .accessibility_label(Some(self.decrement_label.unwrap_or(l.decrement)))
            .size(px(s.control_md))
            .items_center()
            .justify_center()
            .hover(|st| st.bg(token_color(|c| c.control_hover)))
            .on_press(move |(): &()| decrease(-step))
            .child(icon(tokens::Icon::Minus).icon_size(IconSize::Sm));

        let inc_btn = nsh_base::button()
            .disabled(disabled)
            .accessibility_label(Some(self.increment_label.unwrap_or(l.increment)))
            .size(px(s.control_md))
            .items_center()
            .justify_center()
            .hover(|st| st.bg(token_color(|c| c.control_hover)))
            .on_press(move |(): &()| move_by(step))
            .child(icon(tokens::Icon::Plus).icon_size(IconSize::Sm));

        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let submit = finish.clone();
        let input_el = said
            .on(nsh_base::input())
            .value(move || draft.get())
            .readonly(disabled)
            .flex_1()
            .px(px(t.space.s2))
            .typography(t.typography.body)
            .text_color(token_color(|c| c.text_primary))
            .on_change(move |raw: &str| {
                draft.set(raw.to_owned());
                if let Some(value) = parse_number(raw, &tag) {
                    tell(value);
                }
            })
            .on_submit(move |_: &str| submit())
            .on_blur(move || finish());

        let frame = view()
            .flex_row()
            .items_center()
            .w_full()
            .h(px(s.control_md))
            .rounded(px(t.radius.md))
            .overflow_hidden()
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
            .child(dec_btn)
            .child(input_el)
            .child(inc_btn);

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(frame);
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

/// Allowed character set for [`PinInput`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum PinInputType {
    #[default]
    Numeric,
    Alphanumeric,
}

/// The characters of `text` a code of `length` takes: what separates the groups of a pasted one
/// is passed over.
fn code_of(text: &str, length: usize, input_type: PinInputType) -> String {
    text.chars()
        .filter(|c| match input_type {
            PinInputType::Numeric => c.is_ascii_digit(),
            PinInputType::Alphanumeric => c.is_ascii_alphanumeric(),
        })
        .take(length)
        .collect()
}

/// Fixed-length one-time-code / PIN input: one text field, so a code is typed, pasted, selected
/// and corrected as any text is.
pub struct PinInput {
    label: Option<SharedString>,
    value: SharedString,
    length: usize,
    input_type: PinInputType,
    mask: bool,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    on_complete: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl PinInput {
    pub fn new(length: usize) -> Self {
        Self {
            label: None,
            value: SharedString::from(""),
            length: length.max(1),
            input_type: PinInputType::Numeric,
            mask: false,
            description: None,
            error: None,
            disabled: false,
            on_change: None,
            on_complete: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = value.into();
        self
    }

    pub const fn input_type(mut self, input_type: PinInputType) -> Self {
        self.input_type = input_type;
        self
    }

    pub const fn mask(mut self, mask: bool) -> Self {
        self.mask = mask;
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

    pub fn on_complete(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_complete = Some(Rc::new(handler));
        self
    }
}

styled_root!(PinInput);

impl IntoElement for PinInput {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let (length, input_type) = (self.length, self.input_type);
        let code = signal(code_of(&self.value, length, input_type));
        // What the field holds: the code, or for a moment what was typed.
        let held = signal(code.get_untracked());
        let on_change = self.on_change;
        let on_complete = self.on_complete;
        let disabled = self.disabled;

        let field = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        )
        .on(nsh_base::input())
        // No `max_length`, which would cut a pasted code before what separates its groups is out.
        .value(move || held.get())
        .masked(self.mask)
        .readonly(disabled)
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
        .typography(t.typography.body)
        .text_color(token_color(|c| c.text_primary))
        .on_change(move |raw: &str| {
            let next = code_of(raw, length, input_type);
            if next == raw || next != held.get_untracked() {
                held.set(next.clone());
            } else {
                // The field was told this code last, and is told only what differs: what was
                // typed first, then the code in a run of its own.
                held.set(raw.to_owned());
                spawn(async move { held.set(code.get_untracked()) });
            }
            if next == code.get_untracked() {
                return;
            }
            code.set(next.clone());
            let complete = next.len() == length;
            let next = SharedString::from(next);
            if let Some(cb) = &on_change {
                cb(next.clone());
            }
            if complete && let Some(cb) = &on_complete {
                cb(next);
            }
        });

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(field);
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

/// Size token for [`TagInput`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum TagInputSize {
    Sm,
    #[default]
    Md,
}

/// How many of a [`TagInput`]'s suggestions show before their list scrolls.
const SUGGESTIONS_SHOWN: f32 = 6.0;

/// Multi-tag token input with removable chips. While it has the focus it lists the suggestions
/// that match what is typed, and a press on one adds it.
pub struct TagInput {
    label: Option<SharedString>,
    values: Vec<SharedString>,
    default_values: Vec<SharedString>,
    suggestions: Vec<SharedString>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    max_tags: Option<usize>,
    allow_duplicates: bool,
    disabled: bool,
    size: Option<TagInputSize>,
    remove_label: Option<SharedString>,
    on_values_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl TagInput {
    pub fn new() -> Self {
        Self {
            label: None,
            values: Vec::new(),
            default_values: Vec::new(),
            suggestions: Vec::new(),
            placeholder: None,
            description: None,
            error: None,
            max_tags: None,
            allow_duplicates: false,
            disabled: false,
            size: None,
            remove_label: None,
            on_values_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self
    }

    pub fn default_values(
        mut self,
        values: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.default_values = values.into_iter().map(Into::into).collect();
        self
    }

    pub fn suggestions(
        mut self,
        suggestions: impl IntoIterator<Item = impl Into<SharedString>>,
    ) -> Self {
        self.suggestions = suggestions.into_iter().map(Into::into).collect();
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

    pub const fn max_tags(mut self, max: usize) -> Self {
        self.max_tags = Some(max);
        self
    }

    pub const fn allow_duplicates(mut self, allow: bool) -> Self {
        self.allow_duplicates = allow;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn size(mut self, size: TagInputSize) -> Self {
        self.size = Some(size);
        self
    }

    pub fn remove_label(mut self, label: impl Into<SharedString>) -> Self {
        self.remove_label = Some(label.into());
        self
    }

    pub fn on_values_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }
}

impl Default for TagInput {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(TagInput);

/// Whether the tag is among them, whatever its case.
fn holds_tag(tags: &[SharedString], tag: &str) -> bool {
    let folded = tag.to_lowercase();
    tags.iter().any(|known| known.to_lowercase() == folded)
}

/// A chosen value in a field, with a button that takes it out, named by `remove_label`.
pub(crate) fn tag_pill(
    label: SharedString,
    remove_label: &str,
    disabled: bool,
    on_remove: impl Fn() + 'static,
) -> View {
    let t = theme();
    let remove = SharedString::from(format_remove_label(remove_label, &label));
    view()
        .flex_row()
        .items_center()
        .gap(px(t.space.s1))
        .px(px(t.space.s2))
        .py(px(2.0))
        .rounded(px(t.radius.full))
        .bg(token_color(|c| c.accent_subtle))
        .child(
            text(label)
                .typography(t.typography.detail)
                .text_color(token_color(|c| c.text_accent)),
        )
        .child(
            nsh_base::button()
                .disabled(disabled)
                .accessibility_label(Some(remove))
                .size(px(16.0))
                .items_center()
                .justify_center()
                .on_press(move |(): &()| {
                    if !disabled {
                        on_remove();
                    }
                })
                .child(
                    icon(tokens::Icon::X)
                        .icon_size(IconSize::Sm)
                        .text_color(token_color(|c| c.text_accent)),
                ),
        )
}

/// How a key is heard while a field of the component has the focus.
pub(crate) fn from_field() -> KeyOptions {
    KeyOptions {
        when: When::Always,
        ..KeyOptions::default()
    }
}

impl IntoElement for TagInput {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let sz = self
            .size
            .or_else(|| defaults().tag_input.size)
            .unwrap_or_default();
        let initial = if self.values.is_empty() {
            self.default_values
        } else {
            self.values
        };
        let tags = signal(initial);
        let draft = signal(SharedString::from(""));
        let on_change = self.on_values_change;
        let remove_tpl = self.remove_label.unwrap_or(l.remove_item);
        let disabled = self.disabled;
        let max_tags = self.max_tags;
        let allow_dups = self.allow_duplicates;
        let suggestions = self.suggestions;
        let focused = signal(false);
        // The suggestion the arrow keys reached, and whether Escape closed them.
        let reached = signal(None::<SharedString>);
        let closed = signal(false);

        let min_h = match sz {
            TagInputSize::Sm => s.control_sm,
            TagInputSize::Md => s.control_md,
        };

        let on_add = on_change.clone();
        let add: Rc<dyn Fn(SharedString)> = Rc::new(move |tag| {
            let updated = tags.with_untracked(|cur| {
                if max_tags.is_some_and(|m| cur.len() >= m) {
                    return None;
                }
                if !allow_dups && holds_tag(cur, &tag) {
                    return None;
                }
                let mut v = cur.clone();
                v.push(tag);
                Some(v)
            });
            if let Some(updated) = updated {
                tags.set(updated.clone());
                draft.set(SharedString::from(""));
                reached.set(None);
                if let Some(cb) = &on_add {
                    cb(updated);
                }
            }
        });
        let (submit, typed) = (add.clone(), add.clone());
        let field = element_ref();
        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let mut input_el = said
            .on(nsh_base::input())
            .element_ref(&field)
            .value(move || draft.get().to_string())
            .readonly(disabled)
            // For the next tag.
            .submit_behavior(SubmitBehavior::Submit)
            .flex_1()
            .min_w(px(80.0))
            .typography(t.typography.body)
            .text_color(token_color(|c| c.text_primary))
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .on_change(move |raw: &str| {
                reached.set(None);
                closed.set(false);
                // A comma ends a tag, and is not a part of one.
                match raw.strip_suffix(',') {
                    Some(tag) if !tag.trim().is_empty() => {
                        draft.set(SharedString::from(tag.to_owned()));
                        typed(SharedString::from(tag.trim().to_owned()));
                    }
                    _ => draft.set(SharedString::from(raw.to_owned())),
                }
            })
            .on_submit(move |raw: &str| {
                if let Some(tag) = reached.get_untracked() {
                    submit(tag);
                    return;
                }
                let trimmed = raw.trim();
                if trimmed.is_empty() || disabled {
                    return;
                }
                submit(SharedString::from(trimmed.to_owned()));
            });
        if let Some(ph) = self.placeholder {
            input_el = input_el.placeholder(ph.to_string());
        }

        let remove_last = {
            let on_change = on_change.clone();
            move || {
                let mut left = tags.get_untracked();
                left.pop();
                tags.set(left.clone());
                if let Some(cb) = &on_change {
                    cb(left);
                }
            }
        };
        let pills = each(
            // By their places too: with `allow_duplicates` a tag may be there twice.
            move || tags.with(|tags| tags.iter().cloned().enumerate().collect::<Vec<_>>()),
            |item: &(usize, SharedString)| item.clone(),
            move |item, _| {
                let (at, text_val) = item.get();
                let on_rm = on_change.clone();
                tag_pill(text_val, &remove_tpl, disabled, move || {
                    let updated = tags.with_untracked(|cur| {
                        let mut v = cur.clone();
                        if at < v.len() {
                            v.remove(at);
                        }
                        v
                    });
                    tags.set(updated.clone());
                    if let Some(cb) = &on_rm {
                        cb(updated);
                    }
                })
            },
        );

        let frame = view()
            .flex_row()
            .flex_wrap()
            .items_center()
            .gap(px(t.space.s1))
            .w_full()
            .min_h(px(min_h))
            .px(px(t.space.s2))
            .py(px(t.space.s1))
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
            .child(pills)
            .child(input_el);

        let around = element_ref();
        around.on_focus_in(move || focused.set(true));
        around.on_focus_out(move || {
            focused.set(false);
            closed.set(false);
            reached.set(None);
        });
        // While there is nothing in the field for the key to remove.
        let last = when(
            move || {
                !disabled
                    && focused.get()
                    && draft.with(|text| text.is_empty())
                    && tags.with(|tags| !tags.is_empty())
            },
            move || {
                let remove_last = remove_last.clone();
                on_key_with("backspace", from_field(), move |_| remove_last());
                view().into_element()
            },
        );
        let suggested = (!suggestions.is_empty() && !disabled).then(|| {
            let touch = input() == Input::Touch;
            // The pointer resting on the list keeps it, since a press on it may take the focus
            // from the field before it lifts. A finger rests on nothing, so there the text does.
            let over = signal(false);
            let shown = move || {
                (focused.get() || over.get() || (touch && !draft.with(|text| text.is_empty())))
                    && !closed.get()
                    && max_tags.is_none_or(|most| tags.with(|tags| tags.len() < most))
            };
            let row_height = if touch { s.list_row } else { s.control_sm };
            let folded: Vec<(SharedString, String)> = suggestions
                .into_iter()
                .map(|tag| (tag.clone(), fold_search(&tag)))
                .collect();
            let matching = computed(move || {
                let needle = draft.with(|text| fold_search(text.trim()));
                tags.with(|tags| {
                    folded
                        .iter()
                        .filter(|(tag, folded)| {
                            folded.contains(&needle) && (allow_dups || !holds_tag(tags, tag))
                        })
                        .map(|(tag, _)| tag.clone())
                        .collect::<Vec<_>>()
                })
            });
            let name = self.label.clone();
            when(
                move || shown() && !matching.with(Vec::is_empty),
                move || {
                    let add = add.clone();
                    for (key, back) in [("down", false), ("up", true)] {
                        let options = KeyOptions {
                            repeat: true,
                            ..from_field()
                        };
                        on_key_with(key, options, move |_| {
                            let tags = matching.get_untracked();
                            let at = reached
                                .get_untracked()
                                .and_then(|tag| tags.iter().position(|known| *known == tag));
                            let next = match (at, back) {
                                (None, false) => 0,
                                (None, true) => tags.len() - 1,
                                (Some(at), false) => (at + 1) % tags.len(),
                                (Some(at), true) => (at + tags.len() - 1) % tags.len(),
                            };
                            reached.set(tags.get(next).cloned());
                        });
                    }
                    on_key_with("escape", from_field(), move |_| {
                        closed.set(true);
                        reached.set(None);
                    });
                    // Gone from under the pointer, the list hears no leave.
                    cleanup(move || {
                        over.try_set(false);
                    });
                    view()
                        .role(AccessibilityRole::Listbox)
                        .optional_label(name.clone())
                        .w_full()
                        .rounded(px(t.radius.md))
                        .bg(token_color(|c| c.background_raised))
                        .border_1()
                        .border_color(token_color(|c| c.border_default))
                        .overflow_hidden()
                        .on_mouse_enter(move |_: &MouseEvent| over.set(true))
                        .on_mouse_leave(move |_: &MouseEvent| over.set(false))
                        .child(
                            scroll()
                                .w_full()
                                .max_h(px(row_height * SUGGESTIONS_SHOWN))
                                .keyboard_taps(KeyboardTaps::Always)
                                .child(each(
                                    move || matching.get(),
                                    |tag: &SharedString| tag.clone(),
                                    move |tag, _| {
                                        let add = add.clone();
                                        let tag = tag.get();
                                        let shown = tag.clone();
                                        let at = tag.clone();
                                        let active =
                                            computed(move || reached.get().as_ref() == Some(&at));
                                        nsh_base::button()
                                            .role(Some(AccessibilityRole::Option))
                                            .selected(move || active.get())
                                            .style_when(
                                                move || active.get(),
                                                |st| st.bg(token_color(|c| c.control_hover)),
                                            )
                                            .flex_row()
                                            .items_center()
                                            .w_full()
                                            .h(px(row_height))
                                            .px(px(t.space.s3))
                                            .hover(|st| st.bg(token_color(|c| c.control_hover)))
                                            .on_press(move |(): &()| {
                                                add(tag.clone());
                                                // For the next one.
                                                field.focus();
                                            })
                                            .child(
                                                text(shown)
                                                    .typography(t.typography.body)
                                                    .text_color(token_color(|c| c.text_primary)),
                                            )
                                    },
                                )),
                        )
                        .into_element()
                },
            )
        });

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
        col = col.child(frame).child(last);
        if let Some(suggested) = suggested {
            col = col.child(suggested);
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

/// Labeled form field wrapper with optional required indicator, description, and error.
pub struct FormField {
    label: SharedString,
    description: Option<SharedString>,
    error: Option<SharedString>,
    required: bool,
    disabled: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl FormField {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            description: None,
            error: None,
            required: false,
            disabled: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }

    pub const fn required(mut self, required: bool) -> Self {
        self.required = required;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

styled_root!(FormField);

impl IntoElement for FormField {
    fn into_element(self) -> AnyElement {
        let t = theme();
        // The control is the app's, and made already: the group around it says the label.
        let said = Said::of(
            Some(&self.label),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let mut label_row = view().flex_row().items_center().gap(px(t.space.s1)).child(
            text(self.label)
                .typography(t.typography.label)
                .text_color(if self.disabled {
                    token_color(|c| c.text_disabled)
                } else {
                    token_color(|c| c.text_primary)
                }),
        );
        if self.required {
            label_row = label_row.child(
                text(SharedString::from("*"))
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.status_danger)),
            );
        }

        let mut col = said
            .on(view().role(AccessibilityRole::Group))
            .flex_col()
            .w_full()
            .gap(px(t.space.s1))
            .child(label_row)
            .children(self.children);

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

/// Logical grouping of related form controls with a legend, description, and error.
pub struct Fieldset {
    legend: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Fieldset {
    pub fn new() -> Self {
        Self {
            legend: None,
            description: None,
            error: None,
            disabled: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn legend(mut self, legend: impl Into<SharedString>) -> Self {
        self.legend = Some(legend.into());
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

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

impl Default for Fieldset {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(Fieldset);

impl IntoElement for Fieldset {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let mut col = view()
            .flex_col()
            .w_full()
            .gap(px(t.space.s3))
            .p(px(t.space.s4))
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(if self.error.is_some() {
                token_color(|c| c.status_danger)
            } else {
                token_color(|c| c.border_default)
            })
            .role(AccessibilityRole::Group);

        if let Some(legend) = self.legend {
            col = col.label(legend.clone()).child(
                text(legend)
                    .typography(t.typography.heading)
                    .text_color(if self.disabled {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_primary)
                    }),
            );
        }
        if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        col = col.children(self.children);
        if let Some(err) = self.error {
            col = col.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        }
        apply_style(col, self.style).into_element()
    }
}

/// Where the upload of an [`UploadFile`] is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PropEnum)]
pub enum UploadStatus {
    Uploading,
    Uploaded,
    Failed,
}

/// File metadata displayed in [`FileUpload`].
#[derive(Debug, Clone, PartialEq, Default, JsObject)]
pub struct UploadFile {
    pub name: SharedString,
    pub size: u64,
    /// Where its upload is, which the app says as it sends the file: a bar shows under the name
    /// while it goes on, a check once it is there, and `error` where it failed. Without one the
    /// file is only chosen.
    pub status: Option<UploadStatus>,
    /// How far its upload is, from 0 to 1. Without it the bar is one of unknown length.
    pub progress: Option<f32>,
    /// What went wrong with it, in place of the word for an error, while `status` is `failed`.
    pub error: Option<SharedString>,
}

impl UploadFile {
    pub fn new(name: impl Into<SharedString>, size: u64) -> Self {
        Self {
            name: name.into(),
            size,
            status: None,
            progress: None,
            error: None,
        }
    }

    pub const fn status(mut self, status: UploadStatus) -> Self {
        self.status = Some(status);
        self
    }

    pub const fn progress(mut self, progress: f32) -> Self {
        self.progress = Some(progress);
        self
    }

    pub fn error(mut self, error: impl Into<SharedString>) -> Self {
        self.error = Some(error.into());
        self
    }
}

/// Formats a byte count into a human-readable string (`B`, `KB`, `MB`, `GB`).
#[must_use]
pub fn format_file_size(bytes: u64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = KB * 1024.0;
    const GB: f64 = MB * 1024.0;
    let b = bytes as f64;
    if b >= GB {
        format!("{:.1} GB", b / GB)
    } else if b >= MB {
        format!("{:.1} MB", b / MB)
    } else if b >= KB {
        format!("{:.1} KB", b / KB)
    } else {
        format!("{bytes} B")
    }
}

/// File drop zone and file list with browse trigger and per-file remove button.
///
/// Give the files as a signal or a closure while they are being sent: made again for each step of
/// an upload, the list would lose the focus that is in it.
pub struct FileUpload {
    label: Option<SharedString>,
    files: Items<UploadFile>,
    accept: Option<SharedString>,
    multiple: bool,
    max_files: Option<usize>,
    max_file_size: Option<u64>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    browse_label: Option<SharedString>,
    drop_label: Option<SharedString>,
    remove_label: Option<SharedString>,
    on_files_change: Option<Rc<dyn Fn(Vec<UploadFile>)>>,
    on_pick: Option<PickFiles>,
    style: StyleRefinement,
}

/// What adds the files a picker gave to an upload's list.
type AddFiles = Rc<dyn Fn(Vec<UploadFile>)>;
/// An app's own picker: called with what adds the files it gives.
type PickFiles = Rc<dyn Fn(AddFiles)>;

/// The file types the system's picker offers for an `accept` list (`".pdf, .png"`): its
/// extensions. A media type (`image/*`) names no extension, so it offers every file.
fn accepted(accept: &str) -> Option<FileFilter> {
    let extensions: Vec<&str> = accept
        .split(',')
        .map(str::trim)
        .filter(|kind| kind.starts_with('.') && kind.len() > 1)
        .collect();
    (!extensions.is_empty()).then(|| FileFilter::new(accept, extensions))
}

/// `files` with `picked` added, as the upload's limits allow: a file larger than
/// `max_file_size` or already listed is left out, one file replaces the other unless
/// `multiple`, and no more than `max_files` are kept.
fn with_picked(
    mut files: Vec<UploadFile>,
    picked: Vec<UploadFile>,
    multiple: bool,
    max_files: Option<usize>,
    max_file_size: Option<u64>,
) -> Vec<UploadFile> {
    for file in picked {
        if max_file_size.is_some_and(|most| file.size > most) {
            continue;
        }
        if !multiple {
            files = vec![file];
        } else if !files.iter().any(|listed| listed.name == file.name) {
            files.push(file);
        }
    }
    if let Some(most) = max_files {
        files.truncate(most);
    }
    files
}

impl FileUpload {
    pub fn new() -> Self {
        Self {
            label: None,
            files: Items::from([]),
            accept: None,
            multiple: false,
            max_files: None,
            max_file_size: None,
            description: None,
            error: None,
            disabled: false,
            browse_label: None,
            drop_label: None,
            remove_label: None,
            on_files_change: None,
            on_pick: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn files(mut self, files: impl Into<Items<UploadFile>>) -> Self {
        self.files = files.into();
        self
    }

    pub fn accept(mut self, accept: impl Into<SharedString>) -> Self {
        self.accept = Some(accept.into());
        self
    }

    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    pub const fn max_files(mut self, max: usize) -> Self {
        self.max_files = Some(max);
        self
    }

    pub const fn max_file_size(mut self, bytes: u64) -> Self {
        self.max_file_size = Some(bytes);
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

    pub fn browse_label(mut self, label: impl Into<SharedString>) -> Self {
        self.browse_label = Some(label.into());
        self
    }

    pub fn drop_label(mut self, label: impl Into<SharedString>) -> Self {
        self.drop_label = Some(label.into());
        self
    }

    pub fn remove_label(mut self, label: impl Into<SharedString>) -> Self {
        self.remove_label = Some(label.into());
        self
    }

    pub fn on_files_change(mut self, handler: impl Fn(Vec<UploadFile>) + 'static) -> Self {
        self.on_files_change = Some(Rc::new(handler));
        self
    }

    /// The app's own picker, in place of the system's: called when the picker button is
    /// pressed, with what adds the files it gives to the list, at once or once they are
    /// chosen.
    pub fn on_pick(mut self, handler: impl Fn(Rc<dyn Fn(Vec<UploadFile>)>) + 'static) -> Self {
        self.on_pick = Some(Rc::new(handler));
        self
    }
}

/// The row of the file at `at`. It stays as its file goes on: what it says follows the file, and
/// the control that removes it is made once, with the focus it may have.
fn file_row(
    files: Signal<Vec<UploadFile>>,
    at: Position,
    disabled: bool,
    remove_label: SharedString,
    remove: impl Fn() + 'static,
) -> View {
    let t = theme();
    let l = labels();
    let file = computed(move || files.with(|files| files.get(at.index()).cloned()));
    let status = computed(move || file.with(|file| file.as_ref()?.status));
    let name = computed(move || {
        file.with(|file| file.as_ref().map(|file| file.name.clone()))
            .unwrap_or_default()
    });
    let info = view()
        .flex_row()
        .items_center()
        .gap(px(t.space.s2))
        .child(
            text(move || name.get())
                .typography(t.typography.body)
                .text_color(token_color(|c| c.text_primary)),
        )
        .child(
            text(move || {
                SharedString::from(format_file_size(
                    file.with(|file| file.as_ref().map_or(0, |file| file.size)),
                ))
            })
            .typography(t.typography.detail)
            .text_color(token_color(|c| c.text_tertiary)),
        )
        .child(dynamic(move || {
            (status.get() == Some(UploadStatus::Uploaded)).then(|| {
                icon(tokens::Icon::Check)
                    .icon_size(IconSize::Sm)
                    .label(l.status_success.clone())
                    .text_color(token_color(|c| c.status_success))
            })
        }));
    let progress = computed(move || file.with(|file| file.as_ref()?.progress));
    let failure = computed(move || file.with(|file| file.as_ref()?.error.clone()));
    let under = dynamic(move || match status.get() {
        Some(UploadStatus::Uploading) => Some(
            ProgressBar::new(progress.get())
                .label(name.get())
                .into_element(),
        ),
        Some(UploadStatus::Failed) => Some(
            text(failure.get().unwrap_or_else(|| l.status_error.clone()))
                .typography(t.typography.detail)
                .text_color(token_color(|c| c.status_danger))
                .accessibility_live_region(|| LiveRegion::Polite)
                .into_element(),
        ),
        Some(UploadStatus::Uploaded) | None => None,
    });
    view()
        .flex_row()
        .items_center()
        .gap(px(t.space.s2))
        .w_full()
        .px(px(t.space.s3))
        .py(px(t.space.s2))
        .rounded(px(t.radius.sm))
        .bg(token_color(|c| c.background_surface))
        .border_1()
        .border_color(token_color(|c| c.border_default))
        .child(
            icon(tokens::Icon::FileText)
                .icon_size(IconSize::Sm)
                .text_color(move || {
                    if status.get() == Some(UploadStatus::Failed) {
                        token_color(|c| c.status_danger)
                    } else {
                        token_color(|c| c.text_secondary)
                    }
                }),
        )
        .child(
            view()
                .flex_col()
                .flex_1()
                .gap(px(t.space.s1))
                .child(info)
                .child(under),
        )
        .child(
            nsh_base::button()
                .disabled(disabled)
                .accessibility_label(move || {
                    Some(SharedString::from(format_remove_label(
                        remove_label.as_str(),
                        name.get().as_str(),
                    )))
                })
                // The mark stays small; the area a finger reaches is the target.
                .hit_slop(EdgeInsets::all(px((sizes().target_min - sizes().icon_lg)
                    .max(0.0)
                    / 2.0)))
                .size(px(sizes().icon_lg))
                .items_center()
                .justify_center()
                .on_press(move |(): &()| remove())
                .child(
                    icon(tokens::Icon::X)
                        .icon_size(IconSize::Sm)
                        .text_color(token_color(|c| c.text_secondary)),
                ),
        )
}

impl Default for FileUpload {
    fn default() -> Self {
        Self::new()
    }
}

styled_root!(FileUpload);

impl IntoElement for FileUpload {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        // What the app gives, and then what a pick or a removal makes of it.
        let given = self.files;
        let given = computed(move || given.get());
        let files = signal(given.get_untracked());
        effect(move || {
            let given = given.get();
            untracked(|| {
                if files.with(|files| *files != given) {
                    files.set(given);
                }
            });
        });
        let on_change = self.on_files_change;
        let disabled = self.disabled;
        let browse = self.browse_label.unwrap_or(l.browse_files);
        let drop_txt = self.drop_label.unwrap_or(l.drop_files);
        let remove_tpl = self.remove_label.unwrap_or(l.remove_item);
        let (multiple, max_files, max_file_size) =
            (self.multiple, self.max_files, self.max_file_size);

        // Adds what a picker gave to the list, within the upload's limits.
        let on_added = on_change.clone();
        let add: AddFiles = Rc::new(move |picked| {
            if picked.is_empty() {
                return;
            }
            let next_files = files.with_untracked(|cur| {
                with_picked(cur.clone(), picked, multiple, max_files, max_file_size)
            });
            files.set(next_files.clone());
            if let Some(on_change) = &on_added {
                on_change(next_files);
            }
        });
        // The app's picker when it gave one, else the system's: the open dialog of a
        // desktop, the document picker of iOS and Android. The pick outlives the press, so
        // the task is kept here.
        let picking = stored(None::<Spawned<()>>);
        let on_pick = self.on_pick;
        let accept = self.accept;
        let pick = move || {
            if disabled {
                return;
            }
            let add = add.clone();
            if let Some(on_pick) = &on_pick {
                on_pick(add);
                return;
            }
            let room = max_files.map_or(0, |most| u32::try_from(most).unwrap_or(u32::MAX));
            let mut request = FilePickRequest::new(multiple, room);
            if let Some(filter) = accept.as_deref().and_then(accepted) {
                request = request.filter(filter);
            }
            // Only the names and sizes are listed, so nothing is read into memory.
            let answer = pick_files(request.max_size(0));
            picking.replace(Some(spawn(async move {
                let picked = answer.await;
                add(picked
                    .into_iter()
                    .map(|file| UploadFile::new(file.name, file.len))
                    .collect());
            })));
        };

        // A zone to drop files on where a pointer drags them there, with the picker's button
        // in it; a finger has nothing to drag, so it gets the button alone.
        let picker = if input() == Input::Touch {
            button(browse)
                .variant(ButtonVariant::Secondary)
                .icon_start(tokens::Icon::CloudUpload)
                .disabled(disabled)
                .w_full()
                .on_press(pick)
                .into_element()
        } else {
            view()
                .flex_col()
                .items_center()
                .justify_center()
                .gap(px(t.space.s2))
                .w_full()
                .p(px(t.space.s5))
                .rounded(px(t.radius.md))
                .border_1()
                .border_color(if self.error.is_some() {
                    token_color(|c| c.status_danger)
                } else {
                    token_color(|c| c.border_strong)
                })
                .bg(if disabled {
                    token_color(|c| c.background_disabled)
                } else {
                    token_color(|c| c.background_surface)
                })
                .child(
                    icon(tokens::Icon::CloudUpload)
                        .icon_size(IconSize::Lg)
                        .text_color(token_color(|c| c.text_secondary)),
                )
                .child(
                    text(drop_txt)
                        .typography(t.typography.body)
                        .text_color(token_color(|c| c.text_secondary)),
                )
                .child(
                    nsh_base::button()
                        .disabled(disabled)
                        .px(px(t.space.s3))
                        .py(px(t.space.s1))
                        .rounded(px(t.radius.md))
                        .border_1()
                        .border_color(token_color(|c| c.border_control))
                        .bg(token_color(|c| c.button_secondary_background))
                        .hover(|st| st.bg(token_color(|c| c.button_secondary_background_hover)))
                        .on_press(move |(): &()| pick())
                        .child(
                            text(browse)
                                .typography(t.typography.label)
                                .text_color(token_color(|c| c.button_secondary_text)),
                        ),
                )
                .into_element()
        };

        let row_h = s.list_row;
        // How high the rows are together, once they are drawn: one whose file is being sent, or was
        // not, has a line more.
        let tall = signal(None::<f32>);
        let file_rows = list(
            move || files.with(Vec::len),
            move |at: Position| {
                let on_removed = on_change.clone();
                let remove = move || {
                    if disabled {
                        return;
                    }
                    let mut left = files.get_untracked();
                    let removed = untracked(|| at.index());
                    if removed < left.len() {
                        left.remove(removed);
                    }
                    files.set(left.clone());
                    if let Some(on_change) = &on_removed {
                        on_change(left);
                    }
                };
                file_row(files, at, disabled, remove_tpl.clone(), remove)
                    .min_h(px(row_h))
                    .into_element()
            },
        )
        .estimated_item_size(px(row_h))
        .on_content_size_change(move |size: &Size<Points>| tall.set(Some(size.height.0)))
        .w_full()
        .h(move || {
            let rows = tall
                .get()
                .unwrap_or_else(|| files.with(Vec::len) as f32 * row_h);
            px(rows.min(360.0))
        })
        .style_when(move || files.with(Vec::is_empty), |st| st.hidden());

        let said = Said::of(
            self.label.as_ref(),
            self.description.as_ref(),
            self.error.as_ref(),
        );
        let mut col = said
            .on(view().role(AccessibilityRole::Region))
            .flex_col()
            .w_full()
            .gap(px(t.space.s2));
        if let Some(lbl) = self.label {
            col = col.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        col = col.child(picker).child(file_rows);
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

/// Wraps an input control with attached leading and/or trailing text addons inside a shared border.
pub struct InputGroup {
    start_addon: Option<SharedString>,
    end_addon: Option<SharedString>,
    disabled: bool,
    invalid: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Default for InputGroup {
    fn default() -> Self {
        Self::new()
    }
}

impl InputGroup {
    #[must_use]
    pub fn new() -> Self {
        Self {
            start_addon: None,
            end_addon: None,
            disabled: false,
            invalid: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn start_addon(mut self, addon: impl Into<SharedString>) -> Self {
        self.start_addon = Some(addon.into());
        self
    }

    pub fn end_addon(mut self, addon: impl Into<SharedString>) -> Self {
        self.end_addon = Some(addon.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn invalid(mut self, invalid: bool) -> Self {
        self.invalid = invalid;
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

styled_root!(InputGroup);

impl IntoElement for InputGroup {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let border_c = if self.invalid {
            token_color(|c| c.field_border_invalid)
        } else {
            token_color(|c| c.field_border)
        };
        let bg = if self.disabled {
            token_color(|c| c.background_disabled)
        } else {
            token_color(|c| c.field_background)
        };
        let addon_fg = if self.disabled {
            token_color(|c| c.text_disabled)
        } else {
            token_color(|c| c.text_secondary)
        };

        let mut host = view()
            .flex_row()
            .items_stretch()
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(border_c)
            .bg(bg)
            .overflow_hidden();

        if let Some(addon) = self.start_addon {
            host = host.child(
                view()
                    .items_center()
                    .justify_center()
                    .px(px(t.space.s3))
                    .bg(token_color(|c| c.background_surface))
                    .border_r_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(
                        text(addon)
                            .typography(t.typography.detail)
                            .text_color(addon_fg),
                    ),
            );
        }

        host = host.child(
            view()
                .flex_1()
                .flex_row()
                .items_center()
                .children(self.children),
        );

        if let Some(addon) = self.end_addon {
            host = host.child(
                view()
                    .items_center()
                    .justify_center()
                    .px(px(t.space.s3))
                    .bg(token_color(|c| c.background_surface))
                    .border_l_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(
                        text(addon)
                            .typography(t.typography.detail)
                            .text_color(addon_fg),
                    ),
            );
        }

        apply_style(host, self.style).into_element()
    }
}
