//! Form selection and value controls:
//! [`Checkbox`], [`CheckboxGroup`], [`Switch`], [`RadioGroup`], [`SegmentedControl`],
//! [`Slider`], [`Rating`].

use std::cell::Cell;
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::Checked;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::buttons::ControlSize;
use crate::components::media::{IconSize, icon, icon_filled};
use crate::defaults::defaults;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};

/// Tri-state checkbox built on `nsh_base::checkbox`.
pub struct Checkbox {
    checked: bool,
    follows: Option<Rc<dyn Fn() -> bool>>,
    indeterminate: bool,
    label: Option<SharedString>,
    name: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

/// Creates a [`Checkbox`].
pub fn checkbox(checked: bool) -> Checkbox {
    Checkbox {
        checked,
        follows: None,
        indeterminate: false,
        label: None,
        name: None,
        disabled: false,
        on_change: None,
        style: StyleRefinement::default(),
    }
}

impl Checkbox {
    pub const fn indeterminate(mut self, indeterminate: bool) -> Self {
        self.indeterminate = indeterminate;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

impl Checkbox {
    /// A box that shows what `checked` reads, whoever changes it, instead of keeping its own
    /// state: a press only reports, and the handler changes what is read. For a component that
    /// holds the state of many boxes, as a table does of its rows.
    pub(crate) fn following(checked: impl Fn() -> bool + 'static) -> Self {
        Self {
            follows: Some(Rc::new(checked)),
            ..checkbox(false)
        }
    }

    /// What a screen reader calls a box that has no text beside it.
    pub(crate) fn name(mut self, name: impl Into<SharedString>) -> Self {
        self.name = Some(name.into());
        self
    }
}

styled_root!(Checkbox);

/// What a screen reader hears of a box or a switch.
const fn checked_state(checked: bool, indeterminate: bool) -> Checked {
    if indeterminate {
        Checked::Mixed
    } else if checked {
        Checked::True
    } else {
        Checked::False
    }
}

impl IntoElement for Checkbox {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let state = signal(self.checked);
        let follows = self.follows;
        let checked = computed(move || follows.as_ref().map_or_else(|| state.get(), |read| read()));
        let indeterminate = self.indeterminate;
        let disabled = self.disabled;
        let on_change = self.on_change;

        let indicator = view()
            .size(px(18.0))
            .rounded(px(t.radius.sm))
            .border_1()
            .border_color(if disabled {
                token_color(|c| c.border_default)
            } else {
                token_color(|c| c.border_strong)
            })
            .bg(token_color(|c| c.background_surface))
            .items_center()
            .justify_center()
            .style_when(
                move || checked.get() || indeterminate,
                |st| {
                    st.bg(token_color(|c| c.accent_default))
                        .border_color(token_color(|c| c.accent_default))
                },
            )
            .child(when(
                move || checked.get() || indeterminate,
                move || {
                    let glyph = if indeterminate {
                        tokens::Icon::Minus
                    } else {
                        tokens::Icon::Check
                    };
                    icon(glyph)
                        .icon_size(IconSize::Sm)
                        .text_color(token_color(|c| c.text_on_accent))
                        .into_element()
                },
            ));
        // A button to NSH, so that a toolbar has it among its controls.
        let mut cb = nsh_base::button()
            .role(Some(AccessibilityRole::Checkbox))
            .accessibility_state(move || AccessibilityState {
                checked: Some(checked_state(checked.get(), indeterminate)),
                ..AccessibilityState::default()
            })
            .accessibility_label(self.name)
            .disabled(disabled)
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .on_press(move |(): &()| {
                let next = indeterminate || !checked.get_untracked();
                state.set(next);
                if let Some(handler) = &on_change {
                    handler(next);
                }
            })
            .child(indicator);

        if let Some(lbl) = self.label {
            cb = cb.child(
                text(lbl)
                    .typography(t.typography.body)
                    .text_color(if disabled {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_primary)
                    }),
            );
        }

        apply_style(cb, self.style).into_element()
    }
}

/// One option inside a [`CheckboxGroup`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct CheckboxOption {
    pub value: SharedString,
    pub label: SharedString,
    pub description: Option<SharedString>,
    #[prop(default)]
    pub disabled: bool,
}

impl CheckboxOption {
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

/// Group of checkboxes sharing a label, description, error message, and selected value list.
pub struct CheckboxGroup {
    label: Option<SharedString>,
    options: Vec<CheckboxOption>,
    values: Vec<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_values_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl CheckboxGroup {
    pub fn new(options: impl IntoIterator<Item = CheckboxOption>) -> Self {
        Self {
            label: None,
            options: options.into_iter().collect(),
            values: Vec::new(),
            description: None,
            error: None,
            disabled: false,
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

    pub fn on_values_change(mut self, handler: impl Fn(Vec<SharedString>) + 'static) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(CheckboxGroup);

impl IntoElement for CheckboxGroup {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let selected = signal(self.values);
        let on_change = self.on_values_change;
        let group_disabled = self.disabled;

        let mut col = view()
            .flex_col()
            .gap(px(t.space.s2))
            .role(AccessibilityRole::Group);

        if let Some(lbl) = self.label {
            col = col.label(lbl.clone()).child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        if let Some(desc) = self.description {
            col = col.child(
                text(desc)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }

        for opt in self.options {
            let val = opt.value.clone();
            let initially_checked = selected.with_untracked(|v| v.contains(&val));
            let on_cb = on_change.clone();
            let mut item_col = view().flex_col().gap(px(2.0)).child(
                checkbox(initially_checked)
                    .label(opt.label)
                    .disabled(group_disabled || opt.disabled)
                    .on_change(move |checked| {
                        let next = selected.with_untracked(|cur| {
                            let mut v = cur.clone();
                            if checked {
                                if !v.contains(&val) {
                                    v.push(val.clone());
                                }
                            } else {
                                v.retain(|x| x != &val);
                            }
                            v
                        });
                        selected.set(next.clone());
                        if let Some(cb) = &on_cb {
                            cb(next);
                        }
                    }),
            );
            if let Some(desc) = opt.description {
                item_col = item_col.child(
                    text(desc)
                        .ps(px(26.0))
                        .typography(t.typography.detail)
                        .text_color(token_color(|c| c.text_secondary)),
                );
            }
            col = col.child(item_col);
        }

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

/// On/off toggle switch built on `nsh_base::switch`.
pub struct Switch {
    checked: bool,
    label: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

/// Creates a [`Switch`].
pub fn switch(checked: bool) -> Switch {
    Switch {
        checked,
        label: None,
        disabled: false,
        on_change: None,
        style: StyleRefinement::default(),
    }
}

impl Switch {
    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Switch);

impl IntoElement for Switch {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let state = signal(self.checked);
        let disabled = self.disabled;
        let on_change = self.on_change;

        let track = view()
            .style_when(true, move |st| {
                st.w(px(36.0))
                    .h(px(20.0))
                    .p(px(2.0))
                    .rounded(px(t.radius.full))
                    .bg(move || {
                        if state.get() {
                            token_color(|c| c.accent_default)
                        } else {
                            token_color(|c| c.control_default)
                        }
                    })
                    .border_1()
                    .border_color(token_color(|c| c.border_control))
                    .flex_row()
                    .items_center()
            })
            .child(
                view()
                    .size(px(14.0))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.background_surface))
                    .ms(move || if state.get() { px(16.0) } else { px(0.0) }),
            );
        // A button to NSH, so that a toolbar has it among its controls.
        let mut sw = nsh_base::button()
            .role(Some(AccessibilityRole::Switch))
            .accessibility_state(move || AccessibilityState {
                checked: Some(checked_state(state.get(), false)),
                ..AccessibilityState::default()
            })
            .disabled(disabled)
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .on_press(move |(): &()| {
                let next = !state.get_untracked();
                state.set(next);
                if let Some(cb) = &on_change {
                    cb(next);
                }
            })
            .child(track);

        if let Some(lbl) = self.label {
            sw = sw.child(
                text(lbl)
                    .typography(t.typography.body)
                    .text_color(if disabled {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_primary)
                    }),
            );
        }

        apply_style(sw, self.style).into_element()
    }
}

/// One option inside a [`RadioGroup`].
#[derive(Debug, Clone, PartialEq, Eq, Default, JsObject)]
pub struct RadioOption {
    pub value: SharedString,
    pub label: SharedString,
    pub description: Option<SharedString>,
    #[prop(default)]
    pub disabled: bool,
}

impl RadioOption {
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

/// Exclusive single-choice radio group built on `nsh_base::radio_group`.
pub struct RadioGroup {
    label: Option<SharedString>,
    options: Vec<RadioOption>,
    value: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl RadioGroup {
    pub fn new(options: impl IntoIterator<Item = RadioOption>) -> Self {
        Self {
            label: None,
            options: options.into_iter().collect(),
            value: None,
            error: None,
            disabled: false,
            on_change: None,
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
}

styled_root!(RadioGroup);

impl IntoElement for RadioGroup {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let current = signal(self.value.unwrap_or_default());
        let on_change = self.on_change;
        let disabled = self.disabled;

        let mut group = nsh_base::radio_group().flex_col().gap(px(t.space.s2));

        if let Some(lbl) = &self.label {
            group = group.accessibility_label(Some(lbl.clone()));
        }

        for opt in self.options {
            let opt_val = opt.value.clone();
            let opt_val_dot = opt.value.clone();
            let opt_val_select = opt.value;
            let opt_disabled = disabled || opt.disabled;
            let on_cb = on_change.clone();
            let mut item =
                nsh_base::radio()
                    .checked(move || current.get() == opt_val)
                    .disabled(opt_disabled)
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .on_change(move |checked: &bool| {
                        if *checked && !opt_disabled {
                            current.set(opt_val_select.clone());
                            if let Some(cb) = &on_cb {
                                cb(opt_val_select.clone());
                            }
                        }
                    })
                    .child(
                        view()
                            .size(px(18.0))
                            .rounded(px(t.radius.full))
                            .border_1()
                            .border_color(token_color(|c| c.border_strong))
                            .bg(token_color(|c| c.background_surface))
                            .items_center()
                            .justify_center()
                            .child(when(
                                move || current.get() == opt_val_dot,
                                move || {
                                    view()
                                        .size(px(8.0))
                                        .rounded(px(t.radius.full))
                                        .bg(token_color(|c| c.accent_default))
                                        .into_element()
                                },
                            )),
                    )
                    .child(text(opt.label).typography(t.typography.body).text_color(
                        if opt_disabled {
                            token_color(|c| c.text_disabled)
                        } else {
                            token_color(|c| c.text_primary)
                        },
                    ));
            if let Some(desc) = opt.description {
                item = item.child(text(desc).typography(t.typography.detail).text_color(
                    if opt_disabled {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_secondary)
                    },
                ));
            }
            group = group.child(item);
        }

        let mut wrapper = view().flex_col().gap(px(t.space.s2));
        if let Some(lbl) = self.label {
            wrapper = wrapper.child(
                text(lbl)
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        wrapper = wrapper.child(group);
        if let Some(err) = self.error {
            wrapper = wrapper.child(
                text(err)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.status_danger)),
            );
        }
        apply_style(wrapper, self.style).into_element()
    }
}

/// Compact segmented control for switching between a small set of views or modes.
pub struct SegmentedControl {
    labels: Vec<SharedString>,
    selected: usize,
    full_width: bool,
    label: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(usize)>>,
    style: StyleRefinement,
}

impl SegmentedControl {
    pub fn new(labels: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        Self {
            labels: labels.into_iter().map(Into::into).collect(),
            selected: 0,
            full_width: false,
            label: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn selected(mut self, index: usize) -> Self {
        self.selected = index;
        self
    }

    pub const fn full_width(mut self, full_width: bool) -> Self {
        self.full_width = full_width;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn on_change(mut self, handler: impl Fn(usize) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(SegmentedControl);

impl IntoElement for SegmentedControl {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let active = signal(self.selected);
        let on_change = self.on_change;
        let full_width = self.full_width;

        let mut track = view()
            .flex_row()
            .items_center()
            .p(px(2.0))
            .gap(px(2.0))
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.control_default))
            .role(AccessibilityRole::Radiogroup);

        if full_width {
            track = track.w_full();
        }
        if let Some(lbl) = self.label {
            track = track.label(lbl);
        }

        for (idx, item_label) in self.labels.into_iter().enumerate() {
            let on_cb = on_change.clone();
            let mut seg = nsh_base::button()
                .selected(move || active.get() == idx)
                .h(px((s.control_sm).max(24.0)))
                .px(px(t.space.s3))
                .rounded(px(t.radius.sm))
                .items_center()
                .justify_center()
                .bg(move || {
                    if active.get() == idx {
                        token_color(|c| c.background_surface)
                    } else {
                        AdaptiveColor::TRANSPARENT
                    }
                })
                .on_press(move |(): &()| {
                    active.set(idx);
                    if let Some(cb) = &on_cb {
                        cb(idx);
                    }
                })
                .child(
                    text(item_label)
                        .typography(t.typography.label)
                        .text_color(move || {
                            if active.get() == idx {
                                token_color(|c| c.text_primary)
                            } else {
                                token_color(|c| c.text_secondary)
                            }
                        }),
                );
            if full_width {
                seg = seg.flex_1();
            }
            track = track.child(seg);
        }

        apply_style(track, self.style).into_element()
    }
}

type RangeChangeHandler = Rc<dyn Fn((f64, f64))>;

/// Single-value or dual-thumb range slider built on `nsh_base::slider`.
pub struct Slider {
    label: Option<SharedString>,
    value: f64,
    values: Option<(f64, f64)>,
    min: f64,
    max: f64,
    step: f64,
    disabled: bool,
    show_value: bool,
    range: bool,
    on_change: Option<Rc<dyn Fn(f64)>>,
    on_values_change: Option<RangeChangeHandler>,
    on_change_end: Option<Rc<dyn Fn(f64)>>,
    on_values_change_end: Option<RangeChangeHandler>,
    style: StyleRefinement,
}

impl Slider {
    pub fn new(value: f64) -> Self {
        Self {
            label: None,
            value,
            values: None,
            min: 0.0,
            max: 100.0,
            step: 1.0,
            disabled: false,
            show_value: false,
            range: false,
            on_change: None,
            on_values_change: None,
            on_change_end: None,
            on_values_change_end: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn values(mut self, values: (f64, f64)) -> Self {
        self.values = Some(values);
        self.range = true;
        self
    }

    pub const fn min(mut self, min: f64) -> Self {
        self.min = min;
        self
    }

    pub const fn max(mut self, max: f64) -> Self {
        self.max = max;
        self
    }

    pub const fn step(mut self, step: f64) -> Self {
        self.step = step;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn show_value(mut self, show: bool) -> Self {
        self.show_value = show;
        self
    }

    pub const fn range(mut self, range: bool) -> Self {
        self.range = range;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(f64) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    pub fn on_values_change(mut self, handler: impl Fn((f64, f64)) + 'static) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }

    /// Called with the value once the person is done with a change: as a press or a drag ends, as
    /// a key comes up, and after a step of a screen reader, where that changed it.
    pub fn on_change_end(mut self, handler: impl Fn(f64) + 'static) -> Self {
        self.on_change_end = Some(Rc::new(handler));
        self
    }

    /// The same as `on_change_end`, for the bounds of a range.
    pub fn on_values_change_end(mut self, handler: impl Fn((f64, f64)) + 'static) -> Self {
        self.on_values_change_end = Some(Rc::new(handler));
        self
    }
}

styled_root!(Slider);

impl IntoElement for Slider {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let initial = if self.range {
            let (a, b) = self.values.unwrap_or((self.min, self.value));
            nsh_base::SliderValue::Range(a, b)
        } else {
            nsh_base::SliderValue::Single(self.value)
        };
        let state = signal(initial);
        let on_change = self.on_change;
        let on_values = self.on_values_change;
        let (on_change_end, on_values_end) = (self.on_change_end, self.on_values_change_end);
        // NSH tells of the end of a press on the track that moved nothing, too.
        let changed = Rc::new(Cell::new(false));

        let mut sl = nsh_base::slider()
            .value(move || Some(state.get()))
            .min(self.min)
            .max(self.max)
            .step(self.step)
            .disabled(self.disabled)
            .track_style(move |st| {
                st.w_full()
                    .h(px(4.0))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.progress_track))
            })
            .range_style(move |st| {
                st.h(px(4.0))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.accent_default))
            })
            .thumb_style(move |st| {
                st.size(px(16.0))
                    .rounded(px(t.radius.full))
                    .bg(token_color(|c| c.background_surface))
                    .border_2()
                    .border_color(token_color(|c| c.accent_default))
            })
            .w_full()
            .h(px(24.0))
            .on_change_end({
                let changed = changed.clone();
                move |val: &nsh_base::SliderValue| {
                    if !changed.take() {
                        return;
                    }
                    match *val {
                        nsh_base::SliderValue::Single(v) => {
                            if let Some(cb) = &on_change_end {
                                cb(v);
                            }
                        }
                        nsh_base::SliderValue::Range(a, b) => {
                            if let Some(cb) = &on_values_end {
                                cb((a, b));
                            }
                        }
                    }
                }
            })
            .on_change(move |val: &nsh_base::SliderValue| {
                changed.set(true);
                state.set(*val);
                match *val {
                    nsh_base::SliderValue::Single(v) => {
                        if let Some(cb) = &on_change {
                            cb(v);
                        }
                    }
                    nsh_base::SliderValue::Range(a, b) => {
                        if let Some(cb) = &on_values {
                            cb((a, b));
                        }
                    }
                }
            });

        if let Some(lbl) = &self.label {
            sl = sl.accessibility_label(Some(lbl.clone()));
        }

        let mut col = view().flex_col().w_full().gap(px(t.space.s1));
        if self.label.is_some() || self.show_value {
            let mut header = view().flex_row().items_center().justify_between();
            if let Some(lbl) = self.label {
                header = header.child(
                    text(lbl)
                        .typography(t.typography.label)
                        .text_color(token_color(|c| c.text_primary)),
                );
            } else {
                header = header.child(view());
            }
            if self.show_value {
                header = header.child(
                    text(move || match state.get() {
                        nsh_base::SliderValue::Single(v) => SharedString::from(format!("{v:.0}")),
                        nsh_base::SliderValue::Range(a, b) => {
                            SharedString::from(format!("{a:.0} – {b:.0}"))
                        }
                    })
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
                );
            }
            col = col.child(header);
        }
        apply_style(col.child(sl), self.style).into_element()
    }
}

/// Star rating input supporting whole or half-star increments.
pub struct Rating {
    label: Option<SharedString>,
    value: f32,
    max: u8,
    allow_half: bool,
    control_size: Option<ControlSize>,
    read_only: bool,
    disabled: bool,
    on_change: Option<Rc<dyn Fn(f32)>>,
    style: StyleRefinement,
}

impl Rating {
    pub fn new(value: f32) -> Self {
        Self {
            label: None,
            value,
            max: 5,
            allow_half: false,
            control_size: None,
            read_only: false,
            disabled: false,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn max(mut self, max: u8) -> Self {
        self.max = max;
        self
    }

    pub const fn allow_half(mut self, allow: bool) -> Self {
        self.allow_half = allow;
        self
    }

    pub const fn control_size(mut self, size: ControlSize) -> Self {
        self.control_size = Some(size);
        self
    }

    pub const fn read_only(mut self, read_only: bool) -> Self {
        self.read_only = read_only;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(f32) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Rating);

impl IntoElement for Rating {
    fn into_element(self) -> AnyElement {
        let size = self
            .control_size
            .or_else(|| defaults().rating.size)
            .unwrap_or(ControlSize::Md);
        let t = theme();
        let current = signal(self.value);
        let on_change = self.on_change;
        let interactive = !self.disabled && !self.read_only;
        let allow_half = self.allow_half;

        let mut row = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .role(AccessibilityRole::Adjustable);

        if let Some(lbl) = self.label {
            row = row.label(lbl);
        }

        for idx in 1..=self.max {
            let star_val = f32::from(idx);
            let on_cb = on_change.clone();
            let star_btn = nsh_base::button()
                .disabled(!interactive)
                .p(px(2.0))
                .rounded(px(t.radius.sm))
                .on_press(move |(): &()| {
                    if interactive {
                        let cur = current.get_untracked();
                        let next = if allow_half && (cur - star_val).abs() < 0.01 {
                            star_val - 0.5
                        } else {
                            star_val
                        };
                        current.set(next);
                        if let Some(cb) = &on_cb {
                            cb(next);
                        }
                    }
                })
                .child(
                    when(
                        move || current.get() >= star_val - 0.25,
                        move || {
                            icon_filled(tokens::Icon::Star)
                                .icon_size(size.icon_size())
                                .text_color(token_color(|c| c.status_warning))
                                .into_element()
                        },
                    )
                    .otherwise(move || {
                        icon(tokens::Icon::Star)
                            .icon_size(size.icon_size())
                            .text_color(token_color(|c| c.border_strong))
                            .into_element()
                    }),
                );
            row = row.child(star_btn);
        }

        apply_style(row, self.style).into_element()
    }
}
