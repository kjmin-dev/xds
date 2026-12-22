//! Action and toggle components:
//! [`Button`], [`IconButton`], [`CopyButton`], [`ToggleGroup`].

use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::feedback::{SpinnerSize, spinner};
use crate::components::media::{IconSize, icon};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};
use crate::variants::ButtonVariantStyle;

/// Visual variant for [`Button`] and [`IconButton`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ButtonVariant {
    #[default]
    Primary,
    Secondary,
    Ghost,
    Danger,
}

/// Control size for buttons, inputs, ratings, and toggle groups.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ControlSize {
    Sm,
    #[default]
    Md,
    Lg,
}

impl ControlSize {
    #[must_use]
    pub fn height(self) -> f32 {
        let s = sizes();
        match self {
            Self::Sm => s.control_sm,
            Self::Md => s.control_md,
            Self::Lg => s.control_lg,
        }
    }

    #[must_use]
    pub fn padding_x(self) -> f32 {
        let t = theme();
        match self {
            Self::Sm => t.space.s2 + 2.0,
            Self::Md => t.space.s3 + 2.0,
            Self::Lg => t.space.s4 + 2.0,
        }
    }

    #[must_use]
    pub const fn icon_size(self) -> IconSize {
        match self {
            Self::Sm => IconSize::Sm,
            Self::Md => IconSize::Md,
            Self::Lg => IconSize::Lg,
        }
    }
}

struct ButtonColors {
    bg: AdaptiveColor,
    bg_hover: AdaptiveColor,
    bg_pressed: AdaptiveColor,
    fg: AdaptiveColor,
    border: AdaptiveColor,
    disabled_bg: AdaptiveColor,
    disabled_fg: AdaptiveColor,
    disabled_border: AdaptiveColor,
    has_border: bool,
}

fn button_colors(variant: ButtonVariantStyle, selected: bool) -> ButtonColors {
    match variant {
        ButtonVariantStyle::BuiltIn(ButtonVariant::Primary) => ButtonColors {
            bg: token_color(|c| c.button_primary_background),
            bg_hover: token_color(|c| c.button_primary_background_hover),
            bg_pressed: token_color(|c| c.button_primary_background_pressed),
            fg: token_color(|c| c.button_primary_text),
            border: AdaptiveColor::TRANSPARENT,
            disabled_bg: token_color(|c| c.button_disabled_background),
            disabled_fg: token_color(|c| c.button_disabled_text),
            disabled_border: AdaptiveColor::TRANSPARENT,
            has_border: false,
        },
        ButtonVariantStyle::BuiltIn(ButtonVariant::Secondary) => {
            if selected {
                ButtonColors {
                    bg: token_color(|c| c.button_selected_background),
                    bg_hover: token_color(|c| c.button_selected_background_hover),
                    bg_pressed: token_color(|c| c.button_selected_background_pressed),
                    fg: token_color(|c| c.button_selected_text),
                    border: token_color(|c| c.button_selected_border),
                    disabled_bg: token_color(|c| c.button_disabled_background),
                    disabled_fg: token_color(|c| c.button_disabled_text),
                    disabled_border: token_color(|c| c.border_default),
                    has_border: true,
                }
            } else {
                ButtonColors {
                    bg: token_color(|c| c.button_secondary_background),
                    bg_hover: token_color(|c| c.button_secondary_background_hover),
                    bg_pressed: token_color(|c| c.button_secondary_background_pressed),
                    fg: token_color(|c| c.button_secondary_text),
                    border: token_color(|c| c.button_secondary_border),
                    disabled_bg: token_color(|c| c.button_disabled_background),
                    disabled_fg: token_color(|c| c.button_disabled_text),
                    disabled_border: token_color(|c| c.border_default),
                    has_border: true,
                }
            }
        }
        ButtonVariantStyle::BuiltIn(ButtonVariant::Ghost) => {
            if selected {
                ButtonColors {
                    bg: token_color(|c| c.button_selected_background),
                    bg_hover: token_color(|c| c.button_selected_background_hover),
                    bg_pressed: token_color(|c| c.button_selected_background_pressed),
                    fg: token_color(|c| c.button_selected_text),
                    border: AdaptiveColor::TRANSPARENT,
                    disabled_bg: AdaptiveColor::TRANSPARENT,
                    disabled_fg: token_color(|c| c.button_disabled_text),
                    disabled_border: AdaptiveColor::TRANSPARENT,
                    has_border: false,
                }
            } else {
                ButtonColors {
                    bg: AdaptiveColor::TRANSPARENT,
                    bg_hover: token_color(|c| c.button_ghost_background_hover),
                    bg_pressed: token_color(|c| c.button_ghost_background_pressed),
                    fg: token_color(|c| c.button_ghost_text),
                    border: AdaptiveColor::TRANSPARENT,
                    disabled_bg: AdaptiveColor::TRANSPARENT,
                    disabled_fg: token_color(|c| c.button_disabled_text),
                    disabled_border: AdaptiveColor::TRANSPARENT,
                    has_border: false,
                }
            }
        }
        ButtonVariantStyle::BuiltIn(ButtonVariant::Danger) => ButtonColors {
            bg: token_color(|c| c.button_danger_background),
            bg_hover: token_color(|c| c.button_danger_background_hover),
            bg_pressed: token_color(|c| c.button_danger_background_pressed),
            fg: token_color(|c| c.button_danger_text),
            border: AdaptiveColor::TRANSPARENT,
            disabled_bg: token_color(|c| c.button_disabled_background),
            disabled_fg: token_color(|c| c.button_disabled_text),
            disabled_border: AdaptiveColor::TRANSPARENT,
            has_border: false,
        },
        ButtonVariantStyle::Custom(custom) => {
            let app = custom.appearance;
            if selected && let Some(sel) = app.selected {
                ButtonColors {
                    bg: sel.background.resolve(),
                    bg_hover: sel.background_hover.resolve(),
                    bg_pressed: sel.background_pressed.resolve(),
                    fg: sel.foreground.resolve(),
                    border: sel.border_color.resolve(),
                    disabled_bg: app.disabled.background.resolve(),
                    disabled_fg: app.disabled.foreground.resolve(),
                    disabled_border: app.disabled.border_color.resolve(),
                    has_border: !matches!(
                        app.border_width,
                        crate::variants::ButtonBorderWidthRef::None
                    ),
                }
            } else {
                ButtonColors {
                    bg: app.background.resolve(),
                    bg_hover: app.hover.background.resolve(),
                    bg_pressed: app.pressed.background.resolve(),
                    fg: app.foreground.resolve(),
                    border: app.border_color.resolve(),
                    disabled_bg: app.disabled.background.resolve(),
                    disabled_fg: app.disabled.foreground.resolve(),
                    disabled_border: app.disabled.border_color.resolve(),
                    has_border: !matches!(
                        app.border_width,
                        crate::variants::ButtonBorderWidthRef::None
                    ),
                }
            }
        }
    }
}

/// Action button built directly over `nsh_base::button` with native hover/active/focus states.
pub struct Button {
    label: SharedString,
    variant: Option<ButtonVariantStyle>,
    control_size: Option<ControlSize>,
    disabled: bool,
    loading: bool,
    selected: bool,
    icon_start: Option<tokens::Icon>,
    icon_end: Option<tokens::Icon>,
    on_press: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

/// Creates a [`Button`].
pub fn button(label: impl Into<SharedString>) -> Button {
    Button {
        label: label.into(),
        variant: None,
        control_size: None,
        disabled: false,
        loading: false,
        selected: false,
        icon_start: None,
        icon_end: None,
        on_press: None,
        style: StyleRefinement::default(),
    }
}

impl Button {
    pub fn variant(mut self, variant: impl Into<ButtonVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    pub const fn control_size(mut self, control_size: ControlSize) -> Self {
        self.control_size = Some(control_size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn loading(mut self, loading: bool) -> Self {
        self.loading = loading;
        self
    }

    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }

    pub const fn icon_start(mut self, icon_start: tokens::Icon) -> Self {
        self.icon_start = Some(icon_start);
        self
    }

    pub const fn icon_end(mut self, icon_end: tokens::Icon) -> Self {
        self.icon_end = Some(icon_end);
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(Button);

impl IntoElement for Button {
    fn into_element(self) -> AnyElement {
        let d = defaults().button;
        let variant = self
            .variant
            .or_else(|| d.resolved_variant())
            .unwrap_or(ButtonVariantStyle::BuiltIn(ButtonVariant::Primary));
        let size = self.control_size.or(d.size).unwrap_or(ControlSize::Md);
        let t = theme();
        let s = sizes();
        let c = button_colors(variant, self.selected);
        let effective_disabled = self.disabled || self.loading;

        let fg = if effective_disabled {
            c.disabled_fg
        } else {
            c.fg
        };
        let bg = if effective_disabled {
            c.disabled_bg
        } else {
            c.bg
        };
        let border = if effective_disabled {
            c.disabled_border
        } else {
            c.border
        };

        let mut btn = nsh_base::button()
            .disabled(effective_disabled)
            .selected(self.selected)
            .busy(self.loading)
            .flex_row()
            .items_center()
            .justify_center()
            .gap(px(t.space.s2))
            .h(px(size.height()))
            .px(px(size.padding_x()))
            .rounded(px(s.button_radius))
            .bg(bg)
            .text_color(fg);

        if c.has_border {
            btn = btn.border_1().border_color(border);
        }
        if !effective_disabled {
            btn = btn
                .hover(move |st| st.bg(c.bg_hover))
                .active(move |st| st.bg(c.bg_pressed))
                .focus_visible(|st| st.border_2().border_color(token_color(|c| c.border_focus)));
        }

        if self.loading {
            btn = btn.child(spinner().spinner_size(SpinnerSize::Sm).color(fg));
        } else if let Some(ic) = self.icon_start {
            btn = btn.child(icon(ic).icon_size(size.icon_size()).text_color(fg));
        }

        btn = btn.child(
            text(self.label)
                .typography(t.typography.label)
                .text_color(fg),
        );

        if let Some(ic) = self.icon_end {
            btn = btn.child(icon(ic).icon_size(size.icon_size()).text_color(fg));
        }

        if let Some(cb) = self.on_press {
            btn = btn.on_press(move |(): &()| {
                if !effective_disabled {
                    cb();
                }
            });
        }

        apply_style(btn, self.style).into_element()
    }
}

/// Square icon-only button with required accessible label.
pub struct IconButton {
    icon: tokens::Icon,
    label: SharedString,
    variant: Option<ButtonVariantStyle>,
    control_size: Option<ControlSize>,
    selected: bool,
    disabled: bool,
    loading: bool,
    on_press: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

/// Creates an [`IconButton`].
pub fn icon_button(icon: tokens::Icon, label: impl Into<SharedString>) -> IconButton {
    IconButton {
        icon,
        label: label.into(),
        variant: None,
        control_size: None,
        selected: false,
        disabled: false,
        loading: false,
        on_press: None,
        style: StyleRefinement::default(),
    }
}

impl IconButton {
    pub fn variant(mut self, variant: impl Into<ButtonVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    pub const fn control_size(mut self, control_size: ControlSize) -> Self {
        self.control_size = Some(control_size);
        self
    }

    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn loading(mut self, loading: bool) -> Self {
        self.loading = loading;
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

styled_root!(IconButton);

impl IntoElement for IconButton {
    fn into_element(self) -> AnyElement {
        let d = defaults().icon_button;
        let variant = self
            .variant
            .or_else(|| d.resolved_variant())
            .unwrap_or(ButtonVariantStyle::BuiltIn(ButtonVariant::Ghost));
        let size = self.control_size.or(d.size).unwrap_or(ControlSize::Md);
        let s = sizes();
        let c = button_colors(variant, self.selected);
        let effective_disabled = self.disabled || self.loading;

        let fg = if effective_disabled {
            c.disabled_fg
        } else {
            c.fg
        };
        let bg = if effective_disabled {
            c.disabled_bg
        } else {
            c.bg
        };
        let border = if effective_disabled {
            c.disabled_border
        } else {
            c.border
        };

        let dim = size.height();
        let mut btn = nsh_base::button()
            .disabled(effective_disabled)
            .selected(self.selected)
            .busy(self.loading)
            .accessibility_label(Some(self.label))
            .size(px(dim))
            .items_center()
            .justify_center()
            .rounded(px(s.button_radius))
            .bg(bg);

        if c.has_border {
            btn = btn.border_1().border_color(border);
        }
        if !effective_disabled {
            btn = btn
                .hover(move |st| st.bg(c.bg_hover))
                .active(move |st| st.bg(c.bg_pressed))
                .focus_visible(|st| st.border_2().border_color(token_color(|c| c.border_focus)));
        }

        if self.loading {
            btn = btn.child(spinner().spinner_size(SpinnerSize::Sm).color(fg));
        } else {
            btn = btn.child(icon(self.icon).icon_size(size.icon_size()).text_color(fg));
        }

        if let Some(cb) = self.on_press {
            btn = btn.on_press(move |(): &()| {
                if !effective_disabled {
                    cb();
                }
            });
        }

        apply_style(btn, self.style).into_element()
    }
}

/// Visual variant for [`CopyButton`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum CopyButtonVariant {
    #[default]
    Ghost,
    Secondary,
}

/// Size for [`CopyButton`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum CopyButtonSize {
    #[default]
    Sm,
    Md,
}

/// Copies a string value to the clipboard and shows transient copied confirmation.
pub struct CopyButton {
    value: SharedString,
    label: Option<SharedString>,
    copied_label: Option<SharedString>,
    variant: Option<CopyButtonVariant>,
    size: Option<CopyButtonSize>,
    disabled: bool,
    copied_duration: u64,
    on_copy: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl CopyButton {
    pub fn new(value: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: None,
            copied_label: None,
            variant: None,
            size: None,
            disabled: false,
            copied_duration: 2000,
            on_copy: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn copied_label(mut self, label: impl Into<SharedString>) -> Self {
        self.copied_label = Some(label.into());
        self
    }

    pub const fn variant(mut self, variant: CopyButtonVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub const fn size(mut self, size: CopyButtonSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// How long it says that it copied, in milliseconds, before it takes its label back.
    pub const fn copied_duration(mut self, millis: u64) -> Self {
        self.copied_duration = millis;
        self
    }

    pub fn on_copy(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_copy = Some(Rc::new(handler));
        self
    }
}

styled_root!(CopyButton);

impl IntoElement for CopyButton {
    fn into_element(self) -> AnyElement {
        let def = defaults().copy_button;
        let lbls = labels();
        let variant = self.variant.or(def.variant).unwrap_or_default();
        let size = self.size.or(def.size).unwrap_or_default();
        let btn_variant = match variant {
            CopyButtonVariant::Ghost => ButtonVariant::Ghost,
            CopyButtonVariant::Secondary => ButtonVariant::Secondary,
        };
        let btn_size = match size {
            CopyButtonSize::Sm => ControlSize::Sm,
            CopyButtonSize::Md => ControlSize::Md,
        };
        let copied = signal(false);
        let value = self.value;
        let label = self.label.unwrap_or(lbls.copy);
        let copied_label = self.copied_label.unwrap_or(lbls.copied);
        let on_copy = self.on_copy;
        let tok = theme();
        let sz = sizes();
        let colors = button_colors(ButtonVariantStyle::BuiltIn(btn_variant), false);

        let mut btn = nsh_base::button()
            .disabled(self.disabled)
            .flex_row()
            .items_center()
            .gap(px(tok.space.s1))
            .h(px(btn_size.height()))
            .px(px(btn_size.padding_x()))
            .rounded(px(sz.button_radius))
            .bg(if self.disabled {
                colors.disabled_bg
            } else {
                colors.bg
            });

        if colors.has_border {
            btn = btn.border_1().border_color(if self.disabled {
                colors.disabled_border
            } else {
                colors.border
            });
        }
        if !self.disabled {
            btn = btn
                .hover(move |st| st.bg(colors.bg_hover))
                .active(move |st| st.bg(colors.bg_pressed))
                .focus_visible(|st| st.border_2().border_color(token_color(|c| c.border_focus)));
        }

        let fg = if self.disabled {
            colors.disabled_fg
        } else {
            colors.fg
        };
        let shown = Duration::from_millis(self.copied_duration);
        // The pending way back: a second copy starts its time again.
        let back = stored(None::<Spawned<()>>);
        let said = copied_label.clone();
        btn = btn
            .on_press(move |(): &()| {
                if !self.disabled {
                    drop(set_clipboard_text(value.as_str()));
                    copied.set(true);
                    // The label changes on a control the focus is already on, which a screen
                    // reader does not read again by itself.
                    announce_for_accessibility(said.as_str());
                    if let Some(pending) =
                        back.replace(Some(set_timeout(shown, move || copied.set(false))))
                    {
                        pending.cancel();
                    }
                    if let Some(cb) = &on_copy {
                        cb();
                    }
                }
            })
            .child(
                text(move || {
                    if copied.get() {
                        copied_label.clone()
                    } else {
                        label.clone()
                    }
                })
                .typography(tok.typography.label)
                .text_color(fg),
            );

        apply_style(btn, self.style).into_element()
    }
}

/// One option inside a [`ToggleGroup`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToggleGroupOption {
    pub value: SharedString,
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub disabled: bool,
}

impl ToggleGroupOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            icon: None,
            disabled: false,
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// Group of pressable toggle buttons supporting single or multiple selection.
pub struct ToggleGroup {
    label: Option<SharedString>,
    options: Vec<ToggleGroupOption>,
    values: Vec<SharedString>,
    multiple: bool,
    control_size: Option<ControlSize>,
    disabled: bool,
    on_values_change: Option<Rc<dyn Fn(Vec<SharedString>)>>,
    style: StyleRefinement,
}

impl ToggleGroup {
    pub fn new(options: impl IntoIterator<Item = ToggleGroupOption>) -> Self {
        Self {
            label: None,
            options: options.into_iter().collect(),
            values: Vec::new(),
            multiple: false,
            control_size: None,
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

    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    pub const fn control_size(mut self, size: ControlSize) -> Self {
        self.control_size = Some(size);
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

styled_root!(ToggleGroup);

impl IntoElement for ToggleGroup {
    fn into_element(self) -> AnyElement {
        let d = defaults().toggle_group;
        let size = self.control_size.or(d.size).unwrap_or(ControlSize::Md);
        let t = theme();
        let selected = signal(self.values);
        let on_change = self.on_values_change;
        let multiple = self.multiple;

        let mut group = nsh_base::toggle_group()
            .disabled(self.disabled)
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .p(px(2.0))
            .rounded(px(t.radius.md))
            .border_1()
            .border_color(token_color(|c| c.border_control))
            .bg(token_color(|c| c.background_surface));

        let label = self.label;

        for opt in self.options {
            let val = opt.value.clone();
            let val_click = opt.value.clone();
            let is_disabled = self.disabled || opt.disabled;
            let on_change_cb = on_change.clone();
            let is_pressed = move || selected.with(|v| v.contains(&val));

            let mut item = nsh_base::toggle()
                .pressed(is_pressed)
                .disabled(is_disabled)
                .pressed_style(|st| {
                    st.bg(token_color(|c| c.accent_subtle))
                        .text_color(token_color(|c| c.text_accent))
                })
                .flex_row()
                .items_center()
                .gap(px(t.space.s1))
                .h(px((size.height() - 4.0).max(20.0)))
                .px(px(size.padding_x()))
                .rounded(px(t.radius.sm))
                .hover(|st| st.bg(token_color(|c| c.control_hover)))
                .on_change(move |&next: &bool| {
                    let updated = selected.with_untracked(|cur| {
                        let mut next_vals = cur.clone();
                        if multiple {
                            if next {
                                if !next_vals.contains(&val_click) {
                                    next_vals.push(val_click.clone());
                                }
                            } else {
                                next_vals.retain(|v| v != &val_click);
                            }
                        } else if next {
                            next_vals = vec![val_click.clone()];
                        } else {
                            next_vals.clear();
                        }
                        next_vals
                    });
                    selected.set(updated.clone());
                    if let Some(cb) = &on_change_cb {
                        cb(updated);
                    }
                });

            let val_icon = opt.value.clone();
            let val_text = opt.value.clone();
            if let Some(ic) = opt.icon {
                item = item.child(icon(ic).icon_size(size.icon_size()).text_color(move || {
                    if selected.with(|v| v.contains(&val_icon)) {
                        token_color(|c| c.text_accent)
                    } else {
                        token_color(|c| c.text_primary)
                    }
                }));
            }
            item = item.child(text(opt.label).typography(t.typography.label).text_color(
                move || {
                    if selected.with(|v| v.contains(&val_text)) {
                        token_color(|c| c.text_accent)
                    } else {
                        token_color(|c| c.text_primary)
                    }
                },
            ));
            group = group.child(item);
        }

        let mut host = view().child(group);
        if let Some(lbl) = label {
            host = host.label(lbl);
        }
        apply_style(host, self.style).into_element()
    }
}

/// Layout axis of a [`ButtonGroup`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum ButtonGroupOrientation {
    /// Arranges buttons side by side in a row.
    #[default]
    Horizontal,
    /// Stacks buttons in a column.
    Vertical,
}

/// Groups related buttons in a row or column with shared spacing or joined borders.
pub struct ButtonGroup {
    label: Option<SharedString>,
    orientation: ButtonGroupOrientation,
    attached: bool,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl Default for ButtonGroup {
    fn default() -> Self {
        Self::new()
    }
}

impl ButtonGroup {
    #[must_use]
    pub fn new() -> Self {
        Self {
            label: None,
            orientation: ButtonGroupOrientation::Horizontal,
            attached: false,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn orientation(mut self, orientation: ButtonGroupOrientation) -> Self {
        self.orientation = orientation;
        self
    }

    pub const fn attached(mut self, attached: bool) -> Self {
        self.attached = attached;
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }
}

styled_root!(ButtonGroup);

impl IntoElement for ButtonGroup {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let mut host = view().role(AccessibilityRole::Group);
        host = match self.orientation {
            ButtonGroupOrientation::Horizontal => host.flex_row().items_center(),
            ButtonGroupOrientation::Vertical => host.flex_col().items_stretch(),
        };
        if self.attached {
            host = host
                .rounded(px(t.radius.md))
                .border_1()
                .border_color(token_color(|c| c.border_default))
                .overflow_hidden();
        } else {
            host = host.gap(px(t.space.s2));
        }
        if let Some(lbl) = self.label {
            host = host.label(lbl);
        }
        host = host.children(self.children);
        apply_style(host, self.style).into_element()
    }
}

/// Visual variant of a [`SplitButton`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum SplitButtonVariant {
    /// Filled accent action style.
    Primary,
    /// Subtle surface action style with border.
    #[default]
    Secondary,
}

/// One secondary action in a [`SplitButton`]'s dropdown menu.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct SplitButtonItem {
    /// Stable identifier reported to `onSelect`.
    pub id: SharedString,
    /// Visible menu item label.
    pub label: SharedString,
    /// Whether this menu item is disabled.
    pub disabled: Option<bool>,
    /// Whether this menu item represents a destructive action.
    pub danger: Option<bool>,
}

impl SplitButtonItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            disabled: None,
            danger: None,
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = Some(disabled);
        self
    }

    pub const fn danger(mut self, danger: bool) -> Self {
        self.danger = Some(danger);
        self
    }
}

/// Primary action button paired with an attached menu trigger for related secondary actions.
pub struct SplitButton {
    label: SharedString,
    items: Vec<SplitButtonItem>,
    variant: Option<SplitButtonVariant>,
    size: Option<ControlSize>,
    disabled: bool,
    menu_label: Option<SharedString>,
    on_press: Option<Rc<dyn Fn()>>,
    on_select: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl SplitButton {
    pub fn new(
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = SplitButtonItem>,
    ) -> Self {
        Self {
            label: label.into(),
            items: items.into_iter().collect(),
            variant: None,
            size: None,
            disabled: false,
            menu_label: None,
            on_press: None,
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn variant(mut self, variant: SplitButtonVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub const fn size(mut self, size: ControlSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn menu_label(mut self, label: impl Into<SharedString>) -> Self {
        self.menu_label = Some(label.into());
        self
    }

    pub fn on_press(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }

    pub fn on_select(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

styled_root!(SplitButton);

impl IntoElement for SplitButton {
    fn into_element(self) -> AnyElement {
        use crate::components::overlays::{Menu, MenuAlign, MenuItem};

        let t = theme();
        let d = defaults().split_button;
        let l = labels();
        let variant = match self.variant.or(d.variant).unwrap_or_default() {
            SplitButtonVariant::Primary => ButtonVariant::Primary,
            SplitButtonVariant::Secondary => ButtonVariant::Secondary,
        };
        let size = self.size.or(d.size).unwrap_or(ControlSize::Md);
        let menu_label = self.menu_label.unwrap_or(l.more_actions);

        let mut primary = button(self.label)
            .variant(variant)
            .control_size(size)
            .disabled(self.disabled);
        if let Some(cb) = self.on_press {
            primary = primary.on_press(move || cb());
        }

        let trigger = icon_button(tokens::Icon::ChevronDown, menu_label.clone())
            .variant(variant)
            .control_size(size)
            .disabled(self.disabled);

        let mut menu = Menu::new(trigger).label(menu_label).align(MenuAlign::End);
        for item in self.items {
            let mut mi = MenuItem::new(item.label)
                .disabled(self.disabled || item.disabled.unwrap_or(false))
                .danger(item.danger.unwrap_or(false));
            if let Some(on_select) = self.on_select.clone() {
                let id = item.id;
                mi = mi.on_select(move || on_select(id.clone()));
            }
            menu = menu.item(mi);
        }

        let host = view()
            .role(AccessibilityRole::Group)
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .child(primary)
            .child(menu);

        apply_style(host, self.style).into_element()
    }
}
