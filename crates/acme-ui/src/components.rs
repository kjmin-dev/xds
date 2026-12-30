//! Acme's general-purpose components for GPUI.
//!
//! They take the same variants, sizes and tones as the web components in `@acme/ui` and the
//! React Native ones in `@acme/ui-native`, and draw them from the same design tokens.
//! Interactive parts come from GPUI Component, which supplies focus, keyboard and input-method
//! handling; this module gives them Acme's sizes and wraps what GPUI Component lacks.

use std::cell::Cell;
use std::ops::Range;
use std::panic::Location;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::base::Button as BaseButton;
use gpui_kit::component::{
    Sizable as _, Size, ThemeStyled as _,
    input::{
        Enter, Escape, Input, InputEditsEvent, InputEvent, InputState, Textarea, TextareaState,
    },
};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AccessibleAction, AnyElement, App, Bounds, BoxShadow, ClickEvent, ContentMask, Corners, Div,
    ElementId, Entity, EntityInputHandler as _, Focusable as _, Hsla, ImageSource,
    InteractiveElement as _, IntoElement, MouseButton, ObjectFit, ParentElement, Pixels,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, StyledImage as _, Subscription, Window, accesskit, canvas, div, fill,
    img, point, px, relative, size,
};

use crate::ButtonVariantStyle;
use crate::CardVariant;
use crate::CardVariantStyle;
use crate::a11y::{
    NodeFlags, a11y_flags, a11y_live, caller_id, collect_card_text, labelled_from_text,
    take_trigger_a11y,
};
use crate::base::described;
use crate::base::ext::*;
use crate::button_variants::resolve_card_appearance;

use crate::choices::clear_control;
use crate::controls::{
    ClickHandler, IconSize, SpinnerSize, composes, focus_handle, icon, icon_filled, spinner,
};
use crate::defaults::defaults;
use crate::direction::{Direction, DirectionalExt as _, along_line, direction};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};

// ---------------------------------------------------------------- button

/// `Primary` is the one action a view is for; use it once per view. `Secondary` is any other
/// action, `Ghost` an action that should stay out of the way, `Danger` one that destroys.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum ButtonVariant {
    Primary,
    #[default]
    Secondary,
    Ghost,
    Danger,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum ControlSize {
    Sm,
    #[default]
    Md,
    Lg,
}

impl ControlSize {
    /// The height of a control of this size in `theme`. The desktop is used with a pointer.
    pub const fn height(self, t: &tokens::Theme) -> Pixels {
        px(match self {
            Self::Sm => t.pointer.control_sm,
            Self::Md => t.pointer.control_md,
            Self::Lg => t.pointer.control_lg,
        })
    }

    pub const fn padding(self, t: &tokens::Theme) -> Pixels {
        px(match self {
            Self::Sm => t.space.s3,
            Self::Md => t.space.s4,
            Self::Lg => t.space.s6,
        })
    }
}

/// Converts a token shadow into GPUI's.
pub fn shadow(shadow: tokens::Shadow) -> Vec<BoxShadow> {
    vec![BoxShadow {
        color: color(shadow.color),
        offset: point(px(shadow.offset_x), px(shadow.offset_y)),
        blur_radius: px(shadow.blur),
        spread_radius: px(shadow.spread),
        inset: false,
    }]
}

/// A button in one of Acme's variants and sizes: `.variant` and `.control_size` choose them,
/// and without them it takes the registered [`Defaults`](crate::Defaults), or else a secondary
/// button of the middle size. Add `.on_click`, `.disabled`, `.loading`, `.icon_start`,
/// `.icon_end` or `.selected` to it, and size it like any element (`.w_full()`).
pub fn button(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Button {
    Button {
        id: id.into(),
        style: StyleRefinement::default(),
        on_click: None,
        label: label.into(),
        variant: None,
        size: None,
        icon_start: None,
        icon_end: None,
        icon_only: false,
        selected: None,
        disabled: false,
        loading: false,
        name: None,
    }
}

/// A button that holds only an icon. The label is not drawn: it names the button for assistive
/// technology. It is a ghost button of the middle size unless `.variant` and `.control_size`, or
/// the registered [`Defaults`](crate::Defaults), say otherwise, and takes `.selected`,
/// `.disabled`, `.loading` and `.on_click` as a button does.
pub fn icon_button(
    id: impl Into<ElementId>,
    icon: tokens::Icon,
    label: impl Into<SharedString>,
) -> Button {
    let mut button = button(id, label);
    button.icon_start = Some(icon);
    button.icon_only = true;
    button
}

/// What [`button`] and [`icon_button`] return. GPUI Component's button draws it and supplies
/// focus and keyboard handling; this holds the options that decide what goes inside it,
/// because the icons, the spinner and the selected look depend on each other.
#[derive(IntoElement)]
pub struct Button {
    id: ElementId,
    style: StyleRefinement,
    on_click: Option<ClickHandler>,
    label: SharedString,
    variant: Option<ButtonVariantStyle>,
    size: Option<ControlSize>,
    icon_start: Option<tokens::Icon>,
    icon_end: Option<tokens::Icon>,
    icon_only: bool,
    selected: Option<bool>,
    disabled: bool,
    loading: bool,
    /// What assistive technology calls the button when the label drawn is its value.
    name: Option<SharedString>,
}

impl crate::base::ButtonBaseExt for Button {
    /// Names the button for assistive technology and reports the label drawn as its value: a
    /// trigger that shows what was chosen is called by what it chooses.
    fn named(mut self, name: impl Into<SharedString>) -> Self {
        self.name = Some(name.into());
        self
    }
}

impl Button {
    pub fn variant(mut self, variant: impl Into<ButtonVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    /// Named apart from `Styled::size`, which sets a width and a height.
    pub const fn control_size(mut self, size: ControlSize) -> Self {
        self.size = Some(size);
        self
    }

    /// An icon in front of the label, in the label's color.
    pub const fn icon_start(mut self, icon: tokens::Icon) -> Self {
        self.icon_start = Some(icon);
        self
    }

    /// An icon after the label, in the label's color.
    pub const fn icon_end(mut self, icon: tokens::Icon) -> Self {
        self.icon_end = Some(icon);
        self
    }

    /// Makes the button a toggle that reports its state to assistive technology. While it is
    /// `true` a secondary or ghost button is tinted and outlined and its start icon is filled,
    /// so the state does not depend on color; a primary or danger button only reports it.
    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = Some(selected);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Shows a spinner and ignores clicks. The spinner takes the place of the start icon, so
    /// the button keeps its width.
    pub const fn loading(mut self, loading: bool) -> Self {
        self.loading = loading;
        self
    }

    pub fn on_click(
        mut self,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_click = Some(Rc::new(handler));
        self
    }
}

impl Styled for Button {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Button {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let (variant, size) = if self.icon_only {
            let given = defaults(cx).icon_button;
            (
                self.variant
                    .or_else(|| given.resolved_variant())
                    .unwrap_or(ButtonVariantStyle::BuiltIn(ButtonVariant::Ghost)),
                self.size.or(given.size).unwrap_or_default(),
            )
        } else {
            let given = defaults(cx).button;
            (
                self.variant
                    .or_else(|| given.resolved_variant())
                    .unwrap_or_default(),
                self.size.or(given.size).unwrap_or_default(),
            )
        };
        let appearance = crate::button_variants::resolve_button_appearance(
            variant,
            t,
            c,
            crate::mode(cx),
            crate::contrast(cx),
        );
        // A disabled button looks disabled whether or not it is selected.
        let selected_spec = appearance.selected.as_ref();
        let tinted = self.selected == Some(true) && !self.disabled && selected_spec.is_some();
        let fill_icon = tinted && selected_spec.is_some_and(|spec| spec.fill_icon);
        let (icon_size, label_style) = match size {
            ControlSize::Lg => (IconSize::Md, t.typography.body_strong),
            _ => (IconSize::Sm, t.typography.label),
        };
        // Alone in its square the icon has the room to follow the size of the control.
        let icon_size = match (self.icon_only, size) {
            (false, _) => icon_size,
            (true, ControlSize::Sm) => IconSize::Sm,
            (true, ControlSize::Md) => IconSize::Md,
            (true, ControlSize::Lg) => IconSize::Lg,
        };

        let (
            bg,
            bg_hover,
            bg_pressed,
            fg,
            fg_hover,
            fg_pressed,
            border,
            border_hover,
            border_pressed,
            shadow_token,
            shadow_hover,
            shadow_pressed,
        ) = if self.disabled {
            (
                appearance.disabled_background,
                appearance.disabled_background,
                appearance.disabled_background,
                appearance.disabled_foreground,
                appearance.disabled_foreground,
                appearance.disabled_foreground,
                appearance.disabled_border_color,
                appearance.disabled_border_color,
                appearance.disabled_border_color,
                None,
                None,
                None,
            )
        } else if let Some(sel) = selected_spec.filter(|_| tinted) {
            (
                sel.background,
                sel.background_hover,
                sel.background_pressed,
                sel.foreground,
                sel.foreground,
                sel.foreground,
                sel.border_color,
                sel.border_color,
                sel.border_color,
                sel.shadow,
                sel.shadow,
                sel.shadow,
            )
        } else {
            let rest_border = appearance.border_color.or_else(|| {
                (appearance.reserve_border_when_selectable && self.selected.is_some())
                    .then(gpui_kit::transparent_black)
            });
            (
                appearance.background,
                appearance.hover.background,
                appearance.pressed.background,
                appearance.foreground,
                appearance.hover.foreground,
                appearance.pressed.foreground,
                rest_border,
                appearance.hover.border_color,
                appearance.pressed.border_color,
                appearance.shadow,
                appearance.hover.shadow,
                appearance.pressed.shadow,
            )
        };
        let border_width = if appearance.border_width > 0.0 {
            appearance.border_width
        } else {
            t.border.width_thin
        };

        let focus = focus_handle(&self.id, window, cx);
        let focused = focus.is_focused(window);
        let interactive = !self.disabled && !self.loading;
        let loading = self.loading;
        let height = size.height(t);
        let gap = match size {
            ControlSize::Sm => px(t.space.s1),
            ControlSize::Md | ControlSize::Lg => px(t.space.s2),
        };
        let mut base = BaseButton::new(self.id)
            .flex_shrink_0()
            .gap(gap)
            .h(height)
            .min_w(height)
            .px(size.padding(t))
            .rounded(px(appearance.radius))
            .bg(bg)
            .text_color(fg)
            .when_some(border, |base, border| {
                base.border(px(border_width)).border_color(border)
            })
            .when_some(shadow_token, |base, token| base.shadow(shadow(token)))
            .when(interactive, |base| {
                base.hover(move |style| {
                    let mut style = style.bg(bg_hover).text_color(fg_hover);
                    if let Some(hover_border) = border_hover {
                        style = style.border_color(hover_border);
                    }
                    if let Some(token) = shadow_hover {
                        style = style.shadow(shadow(token));
                    }
                    style
                })
                .active(move |style| {
                    let mut style = style.bg(bg_pressed).text_color(fg_pressed);
                    if let Some(pressed_border) = border_pressed {
                        style = style.border_color(pressed_border);
                    }
                    if let Some(token) = shadow_pressed {
                        style = style.shadow(shadow(token));
                    }
                    style
                })
            })
            .when(loading && !self.disabled, |base| base.opacity(0.8));
        if self.icon_only {
            // A square, and never smaller than the least a pointer can be asked to hit.
            let side = height.max(px(t.pointer.target_min));
            base = base.px(px(0.0)).size(side);
        }
        base.style().refine(&self.style);
        let base = if interactive {
            match self.on_click {
                Some(handler) => {
                    let a11y_handler = handler.clone();
                    base.on_click(move |event, window, cx| handler(event, window, cx))
                        .on_a11y_action(AccessibleAction::Click, move |_, window, cx| {
                            a11y_handler(&ClickEvent::default(), window, cx);
                        })
                }
                None => base,
            }
        } else {
            base
        };
        let start = if self.loading {
            // In a box the size of the icon it replaces, so the label does not move.
            Some(
                div()
                    .flex()
                    .flex_none()
                    .items_center()
                    .justify_center()
                    .size(px(icon_size.side(t)))
                    .child(spinner().spinner_size(SpinnerSize::Sm))
                    .into_any_element(),
            )
        } else {
            self.icon_start.map(|name| {
                if fill_icon {
                    icon_filled(name).icon_size(icon_size).into_any_element()
                } else {
                    icon(name).icon_size(icon_size).into_any_element()
                }
            })
        };
        let label = (!self.icon_only).then(|| {
            div()
                .min_w_0()
                .whitespace_nowrap()
                .text_ellipsis()
                .typography(label_style)
                .child(self.label.clone())
        });
        let end = self.icon_end.map(|name| icon(name).icon_size(icon_size));

        let button = base
            // The label is drawn here as a child, so GPUI Base does not know it.
            .accessibility_label(self.name.clone().unwrap_or_else(|| self.label.clone()))
            .when_some(self.selected, |button, selected| {
                button.aria_toggled(if selected {
                    accesskit::Toggled::True
                } else {
                    accesskit::Toggled::False
                })
            })
            .disabled(self.disabled)
            .track_focus(&focus)
            .when(!self.disabled, |button| {
                button.on_mouse_down(MouseButton::Left, move |_, window, cx| {
                    if loading {
                        cx.stop_propagation();
                        return;
                    }
                    // A click does not move the focus here, so the focus ring shows only for
                    // keyboard navigation.
                    window.prevent_default();
                })
            })
            .when(loading, |button| {
                button.on_click(|_, _, cx| cx.stop_propagation())
            })
            .when(focused, |button| button.focus_ring_style(window, cx))
            // GPUI lays its button out from the left, so right to left the start icon goes last.
            .map(|button| match dir {
                Direction::Ltr => button.children(start).children(label).children(end),
                Direction::Rtl => button.children(end).children(label).children(start),
            });
        // Built on `gpui_base::Button` directly (whose `render` returns a concrete `Element`,
        // unlike `gpui_component::Button`) so `a11y_flags` and `described` write `busy`, trigger
        // `expanded`/`has_popup`, and any surrounding tooltip's description straight onto the
        // `Role::Button` AccessKit node.
        let trigger = take_trigger_a11y(cx);
        described(
            a11y_flags(
                button.render(window, cx).into_element(),
                NodeFlags {
                    busy: self.loading,
                    expanded: trigger.map(|info| info.expanded),
                    has_popup: trigger.map(|info| info.has_popup),
                    value: self.name.map(|_| self.label),
                    ..NodeFlags::default()
                },
            ),
            cx,
        )
    }
}

// ---------------------------------------------------------------- text field

/// The label above a field. A text field and a select share it, so they line up in a form.
pub fn field_label(
    label: SharedString,
    disabled: bool,
    t: &tokens::Theme,
    c: &tokens::Colors,
) -> Div {
    div()
        .typography(t.typography.label)
        .text_color(color(if disabled {
            c.text_secondary
        } else {
            c.text_primary
        }))
        .child(label)
}

/// The box of a field, without its contents or its height.
pub fn field_frame(
    invalid: bool,
    disabled: bool,
    focused: bool,
    radius: Pixels,
    window: &Window,
    cx: &App,
) -> Div {
    let t = theme(cx);
    let dir = direction(cx);
    let c = palette(cx);
    div()
        .flex()
        .flex_row_in(dir)
        .text_start_in(dir)
        .w_full()
        .rounded(radius)
        .border(px(t.border.width_thin))
        .border_color(color(if invalid {
            c.field_border_invalid
        } else {
            c.field_border
        }))
        .bg(color(if disabled {
            c.background_disabled
        } else {
            c.field_background
        }))
        .text_color(color(c.field_text))
        .when(focused, |frame| {
            let frame = frame.focus_ring_style(window, cx);
            if invalid {
                frame.border_color(color(c.field_border_invalid))
            } else {
                frame.border_color(color(c.field_border_focus))
            }
        })
}

/// What goes around the box of a field: an outline of its own when invalid, thicker than the
/// field's, so the state does not depend on telling red from grey.
pub fn field_outline(
    invalid: bool,
    radius: Pixels,
    t: &tokens::Theme,
    c: &tokens::Colors,
    frame: impl IntoElement,
) -> Div {
    div()
        .rounded(radius)
        .when(invalid, |outline| {
            outline
                .border(px(t.border.width_thin))
                .border_color(color(c.field_border_invalid))
        })
        .child(frame)
}

/// The line under a field: the error while there is one, the description otherwise.
pub fn field_note(
    id: ElementId,
    error: Option<SharedString>,
    description: Option<SharedString>,
    t: &tokens::Theme,
    c: &tokens::Colors,
) -> Option<AnyElement> {
    let invalid = error.is_some();
    error.or(description).map(|text| {
        let note = div()
            .id(id)
            .role(if invalid { Role::Alert } else { Role::Label })
            .aria_label(text.clone())
            .aria_value(text.clone())
            .flex_1()
            .typography(t.typography.detail)
            .text_color(color(if invalid {
                c.status_danger
            } else {
                c.text_secondary
            }))
            .child(text);
        if invalid {
            a11y_live(note, accesskit::Live::Assertive).into_any_element()
        } else {
            note.into_any_element()
        }
    })
}

/// Keeps `max_length` wired for one input entity across frames without mutating it during render.
struct MaxLengthWatch {
    limit: Rc<Cell<Option<usize>>>,
    installed: Cell<bool>,
    _subscription: Option<Subscription>,
}

/// Computes the UTF-8 byte range to delete from `text` so it fits within `max` characters.
///
/// When `edit` names the single inserted byte span `(start, end)` and the text outside it already
/// fits, only the excess suffix of the edit is removed so surrounding text and the mid-text caret
/// stay intact (`targeted = true`). Otherwise the tail past `max` characters is removed
/// (`targeted = false`).
fn trim_range_for_max_length(
    text: &str,
    max: usize,
    edit: Option<(usize, usize)>,
) -> Option<(Range<usize>, bool)> {
    if text.chars().count() <= max {
        return None;
    }
    if let Some((start, end)) = edit
        && start <= end
        && end <= text.len()
        && text.is_char_boundary(start)
        && text.is_char_boundary(end)
    {
        let outside = text[..start].chars().count() + text[end..].chars().count();
        if outside <= max {
            let allowed = max - outside;
            let keep_end = start
                + text[start..end]
                    .char_indices()
                    .nth(allowed)
                    .map_or(end - start, |(offset, _)| offset);
            if keep_end < end {
                return Some((keep_end..end, true));
            }
        }
    }
    let cut = text
        .char_indices()
        .nth(max)
        .map_or(text.len(), |(offset, _)| offset);
    Some((cut..text.len(), false))
}

fn byte_range_to_utf16(text: &str, range: Range<usize>) -> Range<usize> {
    let start = text[..range.start].encode_utf16().count();
    let len = text[range.start..range.end].encode_utf16().count();
    start..(start + len)
}

#[derive(Clone)]
enum FieldState {
    Line(Entity<InputState>),
    Area(Entity<TextareaState>),
}

/// A labelled text field: one line, or several with [`TextField::multiline`]. The label is
/// always visible; a placeholder is not a label. `error` replaces `description` while there
/// is one.
#[derive(IntoElement)]
pub struct TextField {
    style: StyleRefinement,
    label: SharedString,
    state: FieldState,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    read_only: bool,
    leading: Option<AnyElement>,
    trailing: Option<AnyElement>,
    rows: usize,
    max_length: Option<usize>,
    secure: Option<bool>,
    label_hidden: bool,
    pill: bool,
    role: Option<Role>,
    below: Option<AnyElement>,
}

impl TextField {
    pub fn new(label: impl Into<SharedString>, state: &Entity<InputState>) -> Self {
        Self::with_state(label, FieldState::Line(state.clone()))
    }

    /// A text area. It is `rows` lines tall and scrolls beyond that.
    pub fn multiline(label: impl Into<SharedString>, state: &Entity<TextareaState>) -> Self {
        Self::with_state(label, FieldState::Area(state.clone()))
    }

    fn with_state(label: impl Into<SharedString>, state: FieldState) -> Self {
        Self {
            style: StyleRefinement::default(),
            label: label.into(),
            state,
            description: None,
            error: None,
            disabled: false,
            read_only: false,
            leading: None,
            trailing: None,
            rows: 3,
            max_length: None,
            secure: None,
            label_hidden: false,
            pill: false,
            role: None,
            below: None,
        }
    }

    /// Leaves the label to assistive technology and draws the box as a pill: what a search
    /// field is, whose icon says what the label would.
    const fn search(mut self) -> Self {
        self.label_hidden = true;
        self.pill = true;
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn error(mut self, error: Option<impl Into<SharedString>>) -> Self {
        self.error = error.map(Into::into);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// The text can be selected and copied, and not changed. The field takes the focus.
    pub const fn read_only(mut self, read_only: bool) -> Self {
        self.read_only = read_only;
        self
    }

    /// Inside the box, in front of the text: an icon or a unit. It takes the placeholder
    /// color unless it sets its own.
    pub fn leading(mut self, element: impl IntoElement) -> Self {
        self.leading = Some(element.into_any_element());
        self
    }

    /// Inside the box, after the text: an icon, a unit or a small button.
    pub fn trailing(mut self, element: impl IntoElement) -> Self {
        self.trailing = Some(element.into_any_element());
        self
    }

    /// How many lines tall a multiline field is. Three unless set.
    pub const fn rows(mut self, rows: usize) -> Self {
        self.rows = rows;
        self
    }

    /// The field takes no more characters than this, and counts them under its end edge.
    /// On a one-line field this replaces the validator of the input state.
    pub const fn max_length(mut self, max_length: usize) -> Self {
        self.max_length = Some(max_length);
        self
    }

    /// Masks typed characters as a password field on a one-line input.
    pub const fn secure(mut self, secure: bool) -> Self {
        self.secure = Some(secure);
        self
    }
}

impl TextField {
    fn draw(self, window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let dir = direction(cx);
        let colors = palette(cx);
        let invalid = self.error.is_some();
        let multiline = matches!(self.state, FieldState::Area(_));
        let line = px(t.typography.body.line_height_px());
        let radius = px(if self.pill {
            t.radius.full
        } else {
            t.radius.md
        });

        match &self.state {
            FieldState::Line(state) => {
                // Only touch the input entity when `secure` was explicitly set and differs, so
                // render never schedules extra frames or clobbers states masked by `PinInput`.
                if let Some(secure) = self.secure
                    && state.read(cx).presentation().is_masked() != secure
                {
                    state.update(cx, |state, cx| state.set_masked(secure, window, cx));
                }
                let watch =
                    window.use_keyed_state(("text-field-max", state.entity_id()), cx, |_, _| {
                        MaxLengthWatch {
                            limit: Rc::new(Cell::new(None)),
                            installed: Cell::new(false),
                            _subscription: None,
                        }
                    });
                let watch = watch.read(cx);
                watch.limit.set(self.max_length);
                // Install the validator once per entity rather than mutating state every frame,
                // and leave any caller-installed validator alone when `max_length` is never set.
                if self.max_length.is_some() && !watch.installed.replace(true) {
                    let limit = watch.limit.clone();
                    state.update(cx, |state, cx| {
                        state.set_validator(
                            move |text, _| {
                                limit.get().is_none_or(|max| text.chars().count() <= max)
                            },
                            cx,
                        );
                    });
                }
            }
            // GPUI Component validates one-line inputs only, so a text area trims excess characters
            // when edits commit rather than during render, preserving IME composition and the
            // mid-text caret position.
            FieldState::Area(state) => {
                let watch = window.use_keyed_state(
                    ("text-field-max", state.entity_id()),
                    cx,
                    |window, cx| {
                        let limit: Rc<Cell<Option<usize>>> = Rc::new(Cell::new(None));
                        let limit_for_sub = limit.clone();
                        let subscription = cx.subscribe_in(
                            state,
                            window,
                            move |_: &mut MaxLengthWatch,
                                  state,
                                  event: &InputEditsEvent,
                                  window,
                                  cx| {
                                let Some(max) = limit_for_sub.get() else {
                                    return;
                                };
                                let single_edit = match event.edits() {
                                    [(edit, _)] => Some((edit.start_byte, edit.new_end_byte)),
                                    _ => None,
                                };
                                state.update(cx, |state, cx| {
                                    if state.marked_text_range(window, cx).is_some() {
                                        return;
                                    }
                                    let value = state.value();
                                    let Some((trim, targeted)) =
                                        trim_range_for_max_length(&value, max, single_edit)
                                    else {
                                        return;
                                    };
                                    let previous_selection = state.selected_range();
                                    let utf16 = byte_range_to_utf16(&value, trim.clone());
                                    state.replace_text_in_range(Some(utf16), "", window, cx);
                                    if !targeted {
                                        let kept_len = trim.start;
                                        let start = previous_selection.start.min(kept_len);
                                        let end = previous_selection.end.min(kept_len);
                                        state.set_selected_range(start..end, cx);
                                    }
                                });
                            },
                        );
                        MaxLengthWatch {
                            limit,
                            installed: Cell::new(true),
                            _subscription: Some(subscription),
                        }
                    },
                );
                watch.read(cx).limit.set(self.max_length);
            }
        }
        let (entity_id, length, focus) = match &self.state {
            FieldState::Line(state) => {
                let id = state.entity_id();
                let state = state.read(cx);
                (id, state.value().chars().count(), state.focus_handle(cx))
            }
            FieldState::Area(state) => {
                let id = state.entity_id();
                let state = state.read(cx);
                (id, state.value().chars().count(), state.focus_handle(cx))
            }
        };
        let focused = !self.disabled && focus.is_focused(window);

        // The text control keeps this much room of its own around the text; the frame and
        // the slots add the rest of `space.3` to the edge and leave `space.2` to the text.
        let inset = px(t.space.s2);
        // A text area's lines start this far below its top edge, so the slots start there too.
        let area_inset = Size::Small.input_py();
        let slot = |element: AnyElement| {
            div()
                .flex()
                .flex_none()
                .items_center()
                .h(line)
                .when(multiline, |slot| slot.mt(area_inset))
                .typography(t.typography.body)
                .text_color(color(colors.field_placeholder))
                .child(element)
        };
        let control = match &self.state {
            FieldState::Line(state) => {
                // GPUI Component takes the alignment of one line's text from the input's style,
                // and leaves a text area's on the left.
                let input = Input::new(state)
                    .text_start_in(dir)
                    .appearance(false)
                    .when_some(self.role, |input, role| input.role(role))
                    .aria_label(self.label.clone())
                    .disabled(self.disabled)
                    .readonly(self.read_only)
                    .flex_1()
                    .min_w_0()
                    .px(inset)
                    .py(px(0.0))
                    .typography(t.typography.body);
                // `Input::h` sets the height of a text area only.
                Styled::h(input, line).into_any_element()
            }
            FieldState::Area(state) => Textarea::new(state)
                .appearance(false)
                // The size whose inset around the text is `space.2`.
                .with_size(Size::Small)
                .aria_label(self.label.clone())
                .disabled(self.disabled)
                .readonly(self.read_only)
                .h(line * self.rows.max(1) as f32 + area_inset * 2.0)
                .flex_1()
                .min_w_0()
                .typography(t.typography.body)
                .into_any_element(),
        };
        let focus_text = {
            let state = self.state.clone();
            move |_: &gpui_kit::MouseDownEvent, window: &mut Window, cx: &mut App| {
                // A button in a slot keeps the press for itself.
                if window.default_prevented() {
                    return;
                }
                match &state {
                    FieldState::Line(state) => {
                        state.update(cx, |state, cx| state.focus(window, cx));
                    }
                    FieldState::Area(state) => {
                        state.update(cx, |state, cx| state.focus(window, cx));
                    }
                }
                window.prevent_default();
            }
        };
        let frame = field_frame(invalid, self.disabled, focused, radius, window, cx)
            .px(px(t.space.s1))
            .map(|frame| {
                if multiline {
                    frame.items_start().py(px(t.space.s1))
                } else {
                    frame.items_center().h(ControlSize::Md.height(t))
                }
            })
            .when(!self.disabled, |frame| {
                // The whole box takes the caret, not only the text inside it.
                frame.on_mouse_down(MouseButton::Left, focus_text)
            })
            .children(
                self.leading
                    .map(|element| slot(element).ms_in(dir, px(t.space.s2))),
            )
            .child(control)
            .children(
                self.trailing
                    .map(|element| slot(element).me_in(dir, px(t.space.s2))),
            );

        let note = field_note(
            ("field-note", entity_id).into(),
            self.error,
            self.description,
            t,
            colors,
        );
        let counter = self.max_length.map(|max| {
            let text: SharedString = format!("{length}/{max}").into();
            div()
                .id(("field-counter", entity_id))
                .role(Role::Label)
                .aria_label(text.clone())
                .aria_value(text.clone())
                .flex_none()
                .typography(t.typography.footnote)
                .text_color(color(colors.text_secondary))
                .child(text)
        });
        let footer = (note.is_some() || counter.is_some()).then(|| {
            div()
                .flex()
                .flex_row_in(dir)
                .items_start()
                // Keeps the counter at the end edge when there is no note beside it.
                .justify_end()
                .gap(px(t.space.s3))
                .children(note)
                .children(counter)
        });

        div()
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .when(!self.label_hidden, |field| {
                field.child(field_label(self.label, self.disabled, t, colors))
            })
            .child(
                div()
                    .flex()
                    .flex_col()
                    .child(field_outline(invalid, radius, t, colors, frame))
                    .children(self.below.map(|below| div().h_0().child(below))),
            )
            .children(footer)
    }
}

impl crate::base::TextFieldBaseExt for TextField {
    fn role(mut self, role: Role) -> Self {
        self.role = Some(role);
        self
    }

    fn below(mut self, element: impl IntoElement) -> Self {
        self.below = Some(element.into_any_element());
        self
    }
}

impl Styled for TextField {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for TextField {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

// ---------------------------------------------------------------- search field

type SubmitHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Listens to the input for Enter on behalf of a search field, which is rebuilt every frame
/// and so cannot hold a subscription itself.
struct SubmitWatch {
    handler: Option<SubmitHandler>,
    _subscription: Subscription,
}

/// A text field for a query: a pill with a search icon and, while there is a value, a control
/// that clears it. The label is not drawn; it names the field for assistive technology.
///
/// As with [`TextField`], the value and the placeholder live in the input state: read the
/// value from it, and subscribe to it to hear of changes.
#[derive(IntoElement)]
pub struct SearchField {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    state: Entity<InputState>,
    disabled: bool,
    read_only: bool,
    clear_label: Option<SharedString>,
    on_submit: Option<SubmitHandler>,
}

impl SearchField {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        state: &Entity<InputState>,
    ) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            label: label.into(),
            state: state.clone(),
            disabled: false,
            read_only: false,
            clear_label: None,
            on_submit: None,
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// The query can be selected and copied, and neither changed nor emptied. The field takes the
    /// focus.
    pub const fn read_only(mut self, read_only: bool) -> Self {
        self.read_only = read_only;
        self
    }

    /// Names the clear control for assistive technology: the `clear` of the registered
    /// [`Labels`](crate::Labels) unless set.
    pub fn clear_label(mut self, label: impl Into<SharedString>) -> Self {
        self.clear_label = Some(label.into());
        self
    }

    /// Called with the query when Enter is pressed in the field.
    pub fn on_submit(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_submit = Some(Rc::new(handler));
        self
    }
}

impl SearchField {
    fn draw(self, window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let input = self.state.clone();
        let watch = window.use_keyed_state((self.id.clone(), "submit"), cx, |window, cx| {
            let subscription = cx.subscribe_in(
                &input,
                window,
                |watch: &mut SubmitWatch, input, event: &InputEvent, window, cx| {
                    if let InputEvent::PressEnter { .. } = event
                        && let Some(handler) = watch.handler.clone()
                    {
                        let query = input.read(cx).value();
                        handler(&query, window, cx);
                    }
                },
            );
            SubmitWatch {
                handler: None,
                _subscription: subscription,
            }
        });
        // The handler is new every frame; the subscription keeps the latest.
        watch.update(cx, |watch, _| watch.handler = self.on_submit);

        let has_value = !self.state.read(cx).value().is_empty();
        let clear_label = self.clear_label.unwrap_or_else(|| labels(cx).clear);
        let editable = !self.disabled && !self.read_only;
        let clear = (has_value && editable).then(|| {
            let id: ElementId = (self.id.clone(), "clear").into();
            let state = self.state.clone();
            let empty = move |window: &mut Window, cx: &mut App| {
                state.update(cx, |state, cx| {
                    // An edit, so the field reports the change and Undo brings the query back.
                    state.replace_all("", window, cx);
                    state.focus(window, cx);
                });
            };
            clear_control(id, clear_label, empty, window, cx)
        });
        let field = TextField::new(self.label, &self.state)
            .search()
            .role(Role::SearchInput)
            .disabled(self.disabled)
            .read_only(self.read_only)
            .leading(icon(tokens::Icon::Search).icon_size(IconSize::Sm));
        let field = match clear {
            Some(clear) => field.trailing(clear),
            None => field,
        };
        let state = self.state;
        div()
            .w_full()
            .capture_action({
                let state = state.clone();
                move |_: &Enter, window, cx| {
                    if composes(&state, window, cx) {
                        cx.stop_propagation();
                    }
                }
            })
            .capture_action(move |_: &Escape, window, cx| {
                if composes(&state, window, cx) {
                    state.update(cx, |state, cx| state.unmark_text(window, cx));
                    cx.stop_propagation();
                    return;
                }
                if !editable || state.read(cx).value().is_empty() {
                    cx.propagate();
                    return;
                }
                cx.stop_propagation();
                state.update(cx, |state, cx| {
                    state.replace_all("", window, cx);
                });
            })
            .child(field)
    }
}

impl Styled for SearchField {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for SearchField {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

// ---------------------------------------------------------------- badge

/// `Overlay` is for a badge that sits on a picture; the others sit on a surface.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum BadgeTone {
    #[default]
    Neutral,
    Accent,
    Success,
    Warning,
    Danger,
    Overlay,
}

/// A short status or category. The words carry the meaning; the color only reinforces it.
/// `dot` adds a small mark for live states such as "connected".
#[derive(IntoElement)]
pub struct Badge {
    style: StyleRefinement,
    caller: &'static Location<'static>,
    label: SharedString,
    tone: Option<crate::BadgeToneStyle>,
    dot: bool,
    icon: Option<tokens::Icon>,
}

impl Badge {
    #[track_caller]
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            caller: Location::caller(),
            label: label.into(),
            tone: None,
            dot: false,
            icon: None,
        }
    }

    pub fn tone(mut self, tone: impl Into<crate::BadgeToneStyle>) -> Self {
        self.tone = Some(tone.into());
        self
    }

    pub const fn dot(mut self) -> Self {
        self.dot = true;
        self
    }

    /// An icon in front of the label, in the label's color.
    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }
}

impl Badge {
    fn draw(self, window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let tone = self
            .tone
            .or_else(|| defaults(cx).badge.resolved_tone())
            .unwrap_or_default();
        let appearance = crate::button_variants::resolve_badge_appearance(
            tone,
            t,
            c,
            crate::mode(cx),
            crate::contrast(cx),
        );
        div()
            .id(caller_id(self.caller, window, cx))
            .role(Role::Label)
            .aria_label(self.label.clone())
            .aria_value(self.label.clone())
            .flex()
            .flex_row_in(dir)
            .flex_none()
            .items_center()
            .gap(px(t.space.s1_5))
            .h(px(t.pointer.badge))
            .px(px(t.space.s2_5))
            .rounded_full()
            .bg(appearance.background)
            .text_color(appearance.foreground)
            .when_some(appearance.border_color, |badge, border| {
                badge
                    .border(px(appearance.border_width))
                    .border_color(border)
            })
            .typography(t.typography.footnote)
            .when(self.dot, |badge| {
                badge.child(
                    div()
                        .flex_none()
                        .size(px(t.space.s1_5))
                        .rounded_full()
                        .bg(appearance.foreground),
                )
            })
            .children(self.icon.map(|name| icon(name).icon_size(IconSize::Xs)))
            .child(self.label)
    }
}

impl Styled for Badge {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Badge {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

/// A count on an icon, an avatar or a button: unread messages, items in a cart. A count of
/// zero or less draws nothing but the child.
#[derive(IntoElement)]
pub struct CountBadge {
    style: StyleRefinement,
    id: ElementId,
    count: i64,
    max: i64,
    label: Option<SharedString>,
    child: Option<AnyElement>,
}

impl CountBadge {
    /// GPUI reports an element to assistive technology only when it has an id, so the badge
    /// takes one.
    pub fn new(id: impl Into<ElementId>, count: i64) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            count,
            max: 99,
            label: None,
            child: None,
        }
    }

    /// The largest count shown as a number; a larger one shows as `99+`. 99 unless set.
    pub const fn max(mut self, max: i64) -> Self {
        self.max = max;
        self
    }

    /// What is counted, for assistive technology: "3 unread notifications". Without it the
    /// number is read.
    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// What the count is about. The badge sits on its top end corner.
    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.child = Some(child.into_any_element());
        self
    }
}

/// What a count badge shows: the count, or `max` and a plus sign when it is larger.
pub fn count_text(count: i64, max: i64) -> String {
    if count > max {
        format!("{max}+")
    } else {
        count.to_string()
    }
}

impl CountBadge {
    fn draw(self, _window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let side = t.pointer.count_badge;
        let pill = (self.count > 0).then(|| {
            let shown: SharedString = count_text(self.count, self.max).into();
            let accessible = self.label.unwrap_or_else(|| shown.clone());
            div()
                .id(self.id)
                .role(Role::Label)
                .aria_label(accessible.clone())
                .aria_value(accessible)
                .flex()
                .flex_none()
                .items_center()
                .justify_center()
                .h(px(side))
                .min_w(px(side))
                .px(px(t.space.s1))
                .rounded_full()
                .bg(color(c.badge_count_background))
                .text_color(color(c.badge_count_text))
                .typography(t.typography.footnote)
                .child(shown)
        });
        let Some(child) = self.child else {
            return div().flex().flex_none().children(pill);
        };
        // Outward from the corner by a quarter of its height, so it overlaps the corner
        // without covering what it counts.
        let offset = px(-side / 4.0);
        // The inner box is as large as the child, wherever the outer one is stretched to,
        // so the corner is the child's.
        div().flex().flex_none().child(
            div()
                .relative()
                .flex()
                .flex_none()
                .child(child)
                .children(pill.map(|pill| pill.absolute().top(offset).end_in(dir, offset))),
        )
    }
}

impl Styled for CountBadge {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for CountBadge {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

// ---------------------------------------------------------------- banner

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum BannerTone {
    #[default]
    Info,
    Success,
    Warning,
    Danger,
}

/// A message about the whole view or a section of it. Each tone has its own mark, so the tone
/// does not depend on color.
#[derive(IntoElement)]
pub struct Banner {
    style: StyleRefinement,
    id: Option<ElementId>,
    caller: &'static Location<'static>,
    tone: Option<crate::BannerToneStyle>,
    title: Option<SharedString>,
    message: SharedString,
    action: Option<(SharedString, ClickHandler)>,
    on_dismiss: Option<ClickHandler>,
    dismiss_label: Option<SharedString>,
}

impl Banner {
    /// A banner in the tone `.tone` gives, or else the registered
    /// [`Defaults`](crate::Defaults), or else `Info`.
    #[track_caller]
    pub fn new(message: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: None,
            caller: Location::caller(),
            tone: None,
            title: None,
            message: message.into(),
            action: None,
            on_dismiss: None,
            dismiss_label: None,
        }
    }

    pub fn tone(mut self, tone: impl Into<crate::BannerToneStyle>) -> Self {
        self.tone = Some(tone.into());
        self
    }

    /// Tells this banner apart from another banner beside it. Set it when more than one banner
    /// with the same message share a parent.
    pub fn id(mut self, id: impl Into<ElementId>) -> Self {
        self.id = Some(id.into());
        self
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    /// One thing to do about the message, as a button under it.
    pub fn action(
        mut self,
        label: impl Into<SharedString>,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.action = Some((label.into(), Rc::new(handler)));
        self
    }

    /// Shows a close control. The banner does not hide itself: the handler decides.
    pub fn on_dismiss(
        mut self,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_dismiss = Some(Rc::new(handler));
        self
    }

    /// Names the close control for assistive technology: the `dismiss` of the registered
    /// [`Labels`](crate::Labels) unless set.
    pub fn dismiss_label(mut self, label: impl Into<SharedString>) -> Self {
        self.dismiss_label = Some(label.into());
        self
    }
}

impl Banner {
    fn draw(self, window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let tone = self
            .tone
            .or_else(|| defaults(cx).banner.resolved_tone())
            .unwrap_or_default();
        let appearance = crate::button_variants::resolve_banner_appearance(
            tone,
            t,
            c,
            crate::mode(cx),
            crate::contrast(cx),
        );
        let (role, live) = match appearance.base {
            BannerTone::Info | BannerTone::Success => (Role::Status, accesskit::Live::Polite),
            BannerTone::Warning | BannerTone::Danger => (Role::Alert, accesskit::Live::Assertive),
        };
        let accessible_name: SharedString = match &self.title {
            Some(title) => format!("{title}: {}", self.message).into(),
            None => self.message.clone(),
        };
        let id = self
            .id
            .unwrap_or_else(|| caller_id(self.caller, window, cx));
        let action = self.action.map(|(label, handler)| {
            // In a row of its own, so the button keeps the width of its label.
            div().flex().flex_row_in(dir).pt(px(t.space.s2)).child(
                button((id.clone(), "action"), label)
                    .variant(ButtonVariant::Secondary)
                    .control_size(ControlSize::Sm)
                    .on_click(move |event, window, cx| handler(event, window, cx)),
            )
        });
        let dismiss_label = self.dismiss_label.unwrap_or_else(|| labels(cx).dismiss);
        let dismiss = self.on_dismiss.map(|handler| {
            icon_button((id.clone(), "dismiss"), tokens::Icon::X, dismiss_label)
                .variant(ButtonVariant::Ghost)
                .control_size(ControlSize::Sm)
                .on_click(move |event, window, cx| handler(event, window, cx))
        });
        a11y_live(
            div()
                .id(id)
                .role(role)
                .aria_label(accessible_name.clone())
                .aria_value(accessible_name)
                .flex()
                .flex_row_in(dir)
                .text_start_in(dir)
                .items_start()
                .gap(px(t.space.s3))
                .p(px(t.space.s3))
                .rounded(px(t.radius.md))
                .bg(appearance.background)
                .text_color(appearance.foreground)
                .when_some(appearance.border_color, |banner, border| {
                    banner
                        .border(px(appearance.border_width))
                        .border_color(border)
                })
                .child(tone_mark(
                    appearance.base,
                    appearance.accent,
                    appearance.background,
                    t,
                ))
                .child(
                    div()
                        .flex_1()
                        .flex()
                        .flex_col()
                        .gap(px(t.space.s0_5))
                        .children(
                            self.title
                                .map(|title| div().typography(t.typography.label).child(title)),
                        )
                        .child(div().typography(t.typography.detail).child(self.message))
                        .children(action),
                )
                .children(dismiss),
            live,
        )
    }
}

/// What a `Banner` and a `Toast` put before their message for its tone: `on` is the color of the
/// surface it is on, which its sign lets through. Each tone has its own mark, so the tone does not
/// depend on color. Assistive technology does not find it: the message says what happened.
pub fn tone_mark(tone: BannerTone, fill: Hsla, on: Hsla, t: &tokens::Theme) -> Div {
    div()
        .flex()
        .flex_none()
        .items_center()
        .justify_center()
        .size(px(t.pointer.icon_md))
        .rounded_full()
        .bg(fill)
        .text_color(on)
        .typography(t.typography.footnote)
        .child(match tone {
            BannerTone::Info => "i",
            BannerTone::Success => "✓",
            BannerTone::Warning => "!",
            BannerTone::Danger => "×",
        })
}

impl Styled for Banner {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Banner {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

// ---------------------------------------------------------------- surfaces and text

/// A surface that groups related content. A hairline outline and a trace of shadow lift it off
/// the page; in dark mode, where shadows barely show, the lighter fill does that. Add the
/// content as children. For a card that holds a list, take the padding and the gap off and
/// clip it: `card(cx).p(px(0.0)).gap(px(0.0)).overflow_hidden()`.
pub fn card(_cx: &App) -> Card {
    Card {
        style: StyleRefinement::default(),
        children: Vec::new(),
        variant: None,
        media: None,
        selected: false,
        press: None,
    }
}

/// What [`card`] returns: a surface that takes children and styles like a `div`, and the
/// options below.
#[derive(IntoElement)]
pub struct Card {
    style: StyleRefinement,
    children: Vec<AnyElement>,
    variant: Option<CardVariantStyle>,
    /// The picture, given the radius of the card's top corners.
    media: Option<Box<dyn FnOnce(Pixels) -> AnyElement>>,
    selected: bool,
    press: Option<(ElementId, ClickHandler)>,
}

impl Card {
    /// Sets the card's visual surface variant (built-in [`CardVariant`] or a
    /// [`CustomCardVariant`](crate::CustomCardVariant)).
    pub fn variant(mut self, variant: impl Into<CardVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }
    /// A picture at the top of the card, edge to edge above the padding. GPUI clips to
    /// rectangles only, so the card rounds the top corners of the element it is given: pass
    /// the picture itself (an `img`, or a `div` with a background), not a wrapper around it.
    pub fn media(mut self, media: impl IntoElement + Styled + 'static) -> Self {
        self.media = Some(Box::new(move |radius| {
            media.rounded_t(radius).into_any_element()
        }));
        self
    }

    /// Makes the whole card one button. Put no other control inside it.
    pub fn on_press(
        mut self,
        id: impl Into<ElementId>,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.press = Some((id.into(), Rc::new(handler)));
        self
    }

    /// Outlines the card as the current choice. The outline is thick, so the state shows in
    /// the form and not in the color alone.
    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }
}

impl Styled for Card {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl ParentElement for Card {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl RenderOnce for Card {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let variant = self
            .variant
            .or_else(|| defaults(cx).card.resolved_variant())
            .unwrap_or(CardVariantStyle::BuiltIn(CardVariant::Standard));
        let resolved = resolve_card_appearance(variant, t, c, crate::mode(cx), crate::contrast(cx));
        let hairline = px(resolved.border_width);
        let radius = px(resolved.radius);
        let rest_bg = if self.selected {
            resolved.selected_background
        } else {
            resolved.background
        };
        let rest_shadow = if self.selected {
            resolved.selected_shadow
        } else {
            resolved.shadow
        };
        let mut surface = div()
            .relative()
            .flex()
            .flex_col()
            // What the card holds inherits it, so its text starts at the start of the line.
            .text_start_in(dir)
            .rounded(radius)
            .when(resolved.border_width > 0.0, |surface| {
                surface.border(hairline)
            })
            .when_some(resolved.border_color, |surface, bc| {
                surface.border_color(bc)
            })
            .bg(rest_bg)
            .when_some(rest_shadow, |surface, s| surface.shadow(shadow(s)));
        let mut body = div()
            .flex()
            .flex_col()
            .gap(px(t.space.s4))
            .p(px(t.space.s4));
        let surface = if let Some(media) = self.media {
            // The padding and the gap the caller set belong under the picture; the rest
            // of the caller's style belongs to the card as a whole.
            let mut outer = self.style;
            body.style()
                .padding
                .refine(&std::mem::take(&mut outer.padding));
            body.style().gap.refine(&std::mem::take(&mut outer.gap));
            surface.style().refine(&outer);
            // Inside the hairline, so the picture's corners follow the inner edge of the
            // outline.
            let media = media(px((resolved.radius - resolved.border_width).max(0.0)));
            surface.child(media).child(body.children(self.children))
        } else {
            surface.style().refine(body.style());
            surface.style().refine(&self.style);
            surface.children(self.children)
        };
        // Drawn over the hairline and over the picture rather than as a wider border, so
        // selecting does not change the size of the card.
        let surface = surface.when(self.selected, |surface| {
            surface.child(
                div()
                    .absolute()
                    .top(-hairline)
                    .left(-hairline)
                    .right(-hairline)
                    .bottom(-hairline)
                    .rounded(radius)
                    .border(px(t.border.width_thick))
                    .border_color(resolved.selected_border_color),
            )
        });
        let Some((id, handler)) = self.press else {
            return surface.into_any_element();
        };
        let focus = window
            .use_keyed_state(id.clone(), cx, |_, cx| cx.focus_handle())
            .read(cx)
            .clone();
        let focused = focus.is_focused(window);
        let hover_bg = resolved.hover_background;
        let pressed_bg = resolved.pressed_background;
        let hover_border = resolved.hover_border_color;
        let pressed_border = resolved.pressed_border_color;
        let hover_shadow = resolved.hover_shadow;
        let pressed_shadow = resolved.pressed_shadow;
        let card = surface
            .id(id)
            .role(Role::Button)
            .track_focus(&focus.tab_index(0).tab_stop(true))
            .hover(move |surface| {
                let mut s = surface.bg(hover_bg);
                if let Some(bc) = hover_border {
                    s = s.border_color(bc);
                }
                if let Some(sh) = hover_shadow {
                    s = s.shadow(shadow(sh));
                }
                s
            })
            .active(move |surface| {
                let mut s = surface.bg(pressed_bg);
                if let Some(bc) = pressed_border {
                    s = s.border_color(bc);
                }
                if let Some(sh) = pressed_shadow {
                    s = s.shadow(shadow(sh));
                }
                s
            })
            // A click does not move the focus here, as on a button, so the ring shows only
            // when the keyboard got there.
            .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
            .on_click(move |event, window, cx| handler(event, window, cx))
            .when(self.selected, |surface| surface.aria_selected(true))
            .when(focused, |surface| surface.focus_ring_style(window, cx));
        described(labelled_from_text(card), cx)
    }
}

// ---------------------------------------------------------------- thumbnail

/// The shape of a thumbnail, width to height. Rust names cannot start with a digit, so each
/// shape is named after its ratio: `Ratio16x9` is 16:9.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum ThumbnailRatio {
    /// 16:9, a video.
    #[default]
    Ratio16x9,
    /// 1:1, a product or an album.
    Ratio1x1,
    /// 4:3, a photograph or an article.
    Ratio4x3,
    /// 9:16, a short vertical video.
    Ratio9x16,
}

impl ThumbnailRatio {
    /// The width divided by the height.
    pub fn value(self) -> f32 {
        match self {
            Self::Ratio16x9 => 16.0 / 9.0,
            Self::Ratio1x1 => 1.0,
            Self::Ratio4x3 => 4.0 / 3.0,
            Self::Ratio9x16 => 9.0 / 16.0,
        }
    }
}

/// How much of a progress bar to draw: none for no progress or for zero, and never more than
/// the whole width.
fn watched(progress: Option<f32>) -> Option<f32> {
    progress
        .map(|progress| progress.clamp(0.0, 1.0))
        .filter(|progress| *progress > 0.0)
}

/// A picture in a fixed shape, for a video, an article or a product. It fills the width it is
/// given and takes its height from the ratio.
#[derive(IntoElement)]
pub struct Thumbnail {
    style: StyleRefinement,
    id: ElementId,
    src: Option<ImageSource>,
    alt: SharedString,
    ratio: Option<ThumbnailRatio>,
    badge: Option<SharedString>,
    progress: Option<f32>,
}

impl Thumbnail {
    /// GPUI reports an element to assistive technology only when it has an id, so the
    /// thumbnail takes one.
    pub fn new(id: impl Into<ElementId>) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            src: None,
            alt: SharedString::default(),
            ratio: None,
            badge: None,
            progress: None,
        }
    }

    /// The picture: a URL, a file path or an image in memory, loaded as for [`Avatar::src`].
    /// It is cropped to cover the shape. While it loads, when it fails and without one, the
    /// place shows a picture mark instead.
    ///
    /// [`Avatar::src`]: crate::Avatar::src
    pub fn src(mut self, src: impl Into<ImageSource>) -> Self {
        self.src = Some(src.into());
        self
    }

    /// What the picture shows, for assistive technology. Without it, or empty, the picture is
    /// decoration and is not announced.
    pub fn alt(mut self, alt: impl Into<SharedString>) -> Self {
        self.alt = alt.into();
        self
    }

    pub const fn ratio(mut self, ratio: ThumbnailRatio) -> Self {
        self.ratio = Some(ratio);
        self
    }

    /// Short text on the bottom end corner, such as a duration.
    pub fn badge(mut self, badge: impl Into<SharedString>) -> Self {
        self.badge = Some(badge.into());
        self
    }

    /// How much was watched, from 0 to 1, as a bar along the bottom edge. Zero draws nothing.
    pub const fn progress(mut self, progress: f32) -> Self {
        self.progress = Some(progress);
        self
    }
}

impl Thumbnail {
    fn draw(self, _window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let radius = px(t.radius.md);
        let watched = watched(self.progress);
        let inset = px(t.space.s2);
        let bar = px(t.space.s1);
        let (track, accent) = (color(c.overlay_background), color(c.overlay_accent));
        let progress = watched.map(|watched| {
            // GPUI clips to rectangles only, so the bar is the whole rounded shape painted
            // through a slit along the bottom edge: its ends follow the rounded corners, as a
            // bar clipped by the picture's corners would.
            canvas(
                |_, _, _| {},
                move |bounds, (), window, _| {
                    let shape =
                        |paint: Hsla| fill(bounds, paint).corner_radii(Corners::all(radius));
                    let slit = Bounds::new(
                        point(bounds.left(), bounds.bottom() - bar),
                        size(bounds.size.width, bar),
                    );
                    window.with_content_mask(Some(ContentMask { bounds: slit }), |window| {
                        window.paint_quad(shape(track));
                    });
                    let width = slit.size.width * watched;
                    // From the start of the line: right to left, from the right.
                    let from = match dir {
                        Direction::Ltr => slit.origin,
                        Direction::Rtl => point(slit.right() - width, slit.top()),
                    };
                    let done = Bounds::new(from, size(width, bar));
                    window.with_content_mask(Some(ContentMask { bounds: done }), |window| {
                        window.paint_quad(shape(accent));
                    });
                },
            )
            .absolute()
            .top_0()
            .left_0()
            .size_full()
        });
        let badge = self.badge.map(|label| {
            div()
                .absolute()
                .end_in(dir, inset)
                // Above the bar when there is one.
                .bottom(if watched.is_some() {
                    inset + bar
                } else {
                    inset
                })
                .child(Badge::new(label).tone(BadgeTone::Overlay))
        });
        let alt = self.alt;
        div()
            .id(self.id)
            .when(!alt.is_empty(), |frame| {
                frame.role(Role::Image).aria_label(alt)
            })
            .relative()
            .flex()
            .items_center()
            .justify_center()
            .w_full()
            .aspect_ratio(
                self.ratio
                    .or_else(|| defaults(cx).thumbnail.ratio)
                    .unwrap_or_default()
                    .value(),
            )
            .rounded(radius)
            .bg(color(c.thumbnail_background))
            .text_color(color(c.thumbnail_icon))
            .child(icon(tokens::Icon::Image).icon_size(IconSize::Lg))
            // Over the mark, and drawn only once it has loaded, so the mark is what shows
            // until then and when it fails.
            .children(self.src.map(|src| {
                img(src)
                    .absolute()
                    .inset_0()
                    .size_full()
                    .rounded(radius)
                    .object_fit(ObjectFit::Cover)
            }))
            .children(progress)
            .children(badge)
    }
}

impl Styled for Thumbnail {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Thumbnail {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

// ---------------------------------------------------------------- media card

/// `Vertical` puts the thumbnail on top, `Horizontal` at the start, at 40% of the width.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum MediaCardLayout {
    #[default]
    Vertical,
    Horizontal,
}

/// A thumbnail with its title and details: a video in a feed, an article in a list.
#[derive(IntoElement)]
pub struct MediaCard {
    style: StyleRefinement,
    id: ElementId,
    title: SharedString,
    layout: Option<MediaCardLayout>,
    thumbnail: Thumbnail,
    meta: Vec<SharedString>,
    leading: Option<AnyElement>,
    action: Option<AnyElement>,
    on_press: Option<ClickHandler>,
}

impl MediaCard {
    pub fn new(id: impl Into<ElementId>, title: impl Into<SharedString>) -> Self {
        let id = id.into();
        Self {
            style: StyleRefinement::default(),
            // A part of the card, so the app's defaults for a thumbnail do not reach it.
            thumbnail: Thumbnail::new((id.clone(), "thumbnail")).ratio(ThumbnailRatio::default()),
            id,
            title: title.into(),
            layout: None,
            meta: Vec::new(),
            leading: None,
            action: None,
            on_press: None,
        }
    }

    pub const fn layout(mut self, layout: MediaCardLayout) -> Self {
        self.layout = Some(layout);
        self
    }

    /// The picture, as for [`Thumbnail::src`].
    pub fn src(mut self, src: impl Into<ImageSource>) -> Self {
        self.thumbnail = self.thumbnail.src(src);
        self
    }

    /// What the picture shows, as for [`Thumbnail::alt`]. The title already names the card,
    /// so leave it out unless the picture says more.
    pub fn alt(mut self, alt: impl Into<SharedString>) -> Self {
        self.thumbnail = self.thumbnail.alt(alt);
        self
    }

    pub fn ratio(mut self, ratio: ThumbnailRatio) -> Self {
        self.thumbnail = self.thumbnail.ratio(ratio);
        self
    }

    /// Short text on the picture, as for [`Thumbnail::badge`].
    pub fn badge(mut self, badge: impl Into<SharedString>) -> Self {
        self.thumbnail = self.thumbnail.badge(badge);
        self
    }

    /// How much was watched, as for [`Thumbnail::progress`].
    pub fn progress(mut self, progress: f32) -> Self {
        self.thumbnail = self.thumbnail.progress(progress);
        self
    }

    /// Short lines under the title, such as a channel name and "3 days ago". Each stays on
    /// one line.
    pub fn meta(mut self, lines: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.meta = lines.into_iter().map(Into::into).collect();
        self
    }

    /// Before the text, in the vertical layout: an avatar. The horizontal layout leaves it
    /// out, since the picture is already there.
    pub fn leading(mut self, element: impl IntoElement) -> Self {
        self.leading = Some(element.into_any_element());
        self
    }

    /// At the end of the text: an icon button, or the trigger of a menu. It stays a control
    /// of its own: pressing it does not press the card.
    pub fn action(mut self, element: impl IntoElement) -> Self {
        self.action = Some(element.into_any_element());
        self
    }

    /// Makes the whole card one button, named by its title and its details.
    pub fn on_press(
        mut self,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_press = Some(Rc::new(handler));
        self
    }
}

/// What a pressable media card is called: its title, then its details.
fn media_name(title: &str, meta: &[SharedString]) -> String {
    std::iter::once(title)
        .chain(meta.iter().map(AsRef::as_ref))
        .collect::<Vec<_>>()
        .join(", ")
}

impl MediaCard {
    /// What the component draws, with the app's style on its root: the card, which is pressable
    /// or not.
    fn draw(self, window: &mut Window, cx: &mut App) -> AnyElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let gap = px(t.space.s3);
        let name = media_name(&self.title, &self.meta);
        let text = div()
            .flex_1()
            .min_w_0()
            .flex()
            .flex_col()
            .gap(px(t.space.s0_5))
            .child(
                div()
                    .typography(t.typography.body_strong)
                    .text_color(color(c.text_primary))
                    .line_clamp(2)
                    .text_ellipsis()
                    .child(self.title),
            )
            .children(self.meta.into_iter().map(|line| {
                div()
                    .typography(t.typography.detail)
                    .text_color(color(c.text_secondary))
                    .truncate()
                    .child(line)
            }));
        let action = self.action.map(|action| {
            div()
                .flex()
                .flex_none()
                // The card hears of a press after the controls inside it, so a press that the
                // action took stops here and does not press the card too.
                .on_mouse_down(MouseButton::Left, |_, _, cx| cx.stop_propagation())
                .child(action)
        });
        let body = match self
            .layout
            .or_else(|| defaults(cx).media_card.layout)
            .unwrap_or_default()
        {
            MediaCardLayout::Vertical => div()
                .flex()
                .flex_col()
                .gap(gap)
                .child(self.thumbnail)
                .child(
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .items_start()
                        .gap(gap)
                        .children(self.leading)
                        .child(text)
                        .children(action),
                ),
            MediaCardLayout::Horizontal => div()
                .flex()
                .flex_row_in(dir)
                .items_start()
                .gap(gap)
                .child(div().flex_none().w(relative(0.4)).child(self.thumbnail))
                .child(text)
                .children(action),
        };
        let Some(on_press) = self.on_press else {
            let mut body = body.id(self.id).role(Role::Group).aria_label(name);
            body.style().refine(&self.style);
            return body.into_any_element();
        };
        let focus = focus_handle(&self.id, window, cx);
        let focused = focus.is_focused(window);
        let mut card = body
            .id(self.id)
            .role(Role::Button)
            .aria_label(name)
            .track_focus(&focus.tab_index(0).tab_stop(true))
            .p(px(t.space.s2))
            .rounded(px(t.radius.lg))
            .hover(|card| card.bg(color(c.card_background_hover)))
            .active(|card| card.bg(color(c.card_background_pressed)))
            // A click does not move the focus here, as on a button, so the ring shows only
            // when the keyboard got there.
            .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
            .on_click(move |event, window, cx| on_press(event, window, cx))
            .when(focused, |card| card.focus_ring_style(window, cx));
        card.style().refine(&self.style);
        card.into_any_element()
    }
}

impl Styled for MediaCard {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for MediaCard {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        self.draw(window, cx)
    }
}

// ---------------------------------------------------------------- section header

/// The title row of a group of content, with an optional description and an action such as
/// "See all".
#[derive(IntoElement)]
pub struct SectionHeader {
    style: StyleRefinement,
    id: ElementId,
    title: SharedString,
    description: Option<SharedString>,
    icon: Option<tokens::Icon>,
    action: Option<(SharedString, ClickHandler)>,
    level: usize,
}

impl SectionHeader {
    /// GPUI reports the title as a heading only when it has an id, so the header takes one.
    pub fn new(id: impl Into<ElementId>, title: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            title: title.into(),
            description: None,
            icon: None,
            action: None,
            level: 2,
        }
    }

    /// A line under the title.
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// An icon in front of the title.
    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    /// One thing to do about the group, such as "See all", as a small ghost button with a
    /// chevron at the end edge.
    pub fn action(
        mut self,
        label: impl Into<SharedString>,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.action = Some((label.into(), Rc::new(handler)));
        self
    }

    /// The level of the title in the outline of the view. 2 unless set.
    pub const fn level(mut self, level: usize) -> Self {
        self.level = level;
        self
    }
}

impl SectionHeader {
    fn draw(self, _window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        // The icon and the action are centered on the title's line, not on the title and the
        // description together.
        let line = px(t.typography.heading.line_height_px());
        let on_title_line = || div().flex().flex_none().items_center().h(line);
        let action = self.action.map(|(label, handler)| {
            on_title_line().ms_in(dir, px(t.space.s4)).child(
                button((self.id.clone(), "action"), label)
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm)
                    // Button's own end icon does not mirror; this one points onward.
                    .icon_end(along_line(tokens::Icon::ChevronRight, dir))
                    .on_click(move |event, window, cx| handler(event, window, cx)),
            )
        });
        div()
            .flex()
            .flex_row_in(dir)
            .text_start_in(dir)
            .items_start()
            .w_full()
            .children(self.icon.map(|name| {
                on_title_line()
                    .me_in(dir, px(t.space.s2))
                    .text_color(color(c.text_secondary))
                    .child(icon(name).icon_size(IconSize::Md))
            }))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .flex_col()
                    .gap(px(t.space.s0_5))
                    .child(
                        div()
                            .id(self.id.clone())
                            .role(Role::Heading)
                            .aria_level(self.level)
                            .aria_label(self.title.clone())
                            .aria_value(self.title.clone())
                            .typography(t.typography.heading)
                            .text_color(color(c.text_primary))
                            .child(self.title),
                    )
                    .children(self.description.map(|description| {
                        div()
                            .id((self.id, "description"))
                            .role(Role::Label)
                            .aria_label(description.clone())
                            .aria_value(description.clone())
                            .typography(t.typography.detail)
                            .text_color(color(c.text_secondary))
                            .child(description)
                    })),
            )
            .children(action)
    }
}

impl Styled for SectionHeader {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for SectionHeader {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

// ---------------------------------------------------------------- empty state

/// What a view says when it has nothing to show, and the one thing to do about it. It centers
/// itself in the room it is given.
#[derive(IntoElement)]
pub struct EmptyState {
    style: StyleRefinement,
    caller: &'static Location<'static>,
    icon: tokens::Icon,
    title: SharedString,
    description: Option<SharedString>,
    action: Option<AnyElement>,
}

impl EmptyState {
    /// The icon is decoration; the title says what is missing.
    #[track_caller]
    pub fn new(icon: tokens::Icon, title: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            caller: Location::caller(),
            icon,
            title: title.into(),
            description: None,
            action: None,
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// Under the text: usually a button.
    pub fn action(mut self, element: impl IntoElement) -> Self {
        self.action = Some(element.into_any_element());
        self
    }
}

impl EmptyState {
    fn draw(self, window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let c = palette(cx);
        let id = caller_id(self.caller, window, cx);
        div().flex().justify_center().w_full().child(
            div()
                .flex()
                .flex_col()
                .items_center()
                .w_full()
                .max_w(px(t.pointer.dialog))
                .py(px(t.space.s8))
                .text_center()
                .child(
                    icon(self.icon)
                        .icon_size(IconSize::Xl)
                        .text_color(color(c.empty_state_icon)),
                )
                .child(
                    div()
                        .id((id.clone(), "title"))
                        .role(Role::Heading)
                        .aria_level(2)
                        .aria_label(self.title.clone())
                        .aria_value(self.title.clone())
                        .mt(px(t.space.s4))
                        .typography(t.typography.heading)
                        .text_color(color(c.text_primary))
                        .child(self.title),
                )
                .children(self.description.map(|description| {
                    div()
                        .id((id, "description"))
                        .role(Role::Label)
                        .aria_label(description.clone())
                        .aria_value(description.clone())
                        .mt(px(t.space.s2))
                        .typography(t.typography.body)
                        .text_color(color(c.text_secondary))
                        .child(description)
                }))
                .children(
                    self.action
                        .map(|action| div().flex().mt(px(t.space.s6)).child(action)),
                ),
        )
    }
}

impl Styled for EmptyState {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for EmptyState {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

/// A line between groups of content.
pub fn divider(cx: &App) -> Div {
    let t = theme(cx);
    div()
        .flex_none()
        .h(px(t.border.width_thin))
        .w_full()
        .bg(color(palette(cx).border_default))
}

/// What a piece of [`text`] is for: one of the design system's type roles, which sets its size,
/// weight, line height and tracking together.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum TextVariant {
    Display,
    Title,
    Heading,
    #[default]
    Body,
    BodyStrong,
    Label,
    Detail,
    Footnote,
}

impl TextVariant {
    pub const ALL: [Self; 8] = [
        Self::Display,
        Self::Title,
        Self::Heading,
        Self::Body,
        Self::BodyStrong,
        Self::Label,
        Self::Detail,
        Self::Footnote,
    ];

    /// The variant's name in the component contract.
    pub const fn name(self) -> &'static str {
        match self {
            Self::Display => "display",
            Self::Title => "title",
            Self::Heading => "heading",
            Self::Body => "body",
            Self::BodyStrong => "body-strong",
            Self::Label => "label",
            Self::Detail => "detail",
            Self::Footnote => "footnote",
        }
    }

    /// The type role of this variant in `theme`.
    pub const fn typography(self, t: &tokens::Theme) -> tokens::Typography {
        match self {
            Self::Display => t.typography.display,
            Self::Title => t.typography.title,
            Self::Heading => t.typography.heading,
            Self::Body => t.typography.body,
            Self::BodyStrong => t.typography.body_strong,
            Self::Label => t.typography.label,
            Self::Detail => t.typography.detail,
            Self::Footnote => t.typography.footnote,
        }
    }
}

/// The color of a piece of [`text`]. A status tone is never the only signal: the words say it
/// too.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum TextTone {
    Primary,
    Secondary,
    Accent,
    Danger,
    Success,
    Warning,
    /// The color of the text around it.
    #[default]
    Inherit,
}

/// Text in one of the design system's type roles. `.variant` and `.tone` choose them, and
/// without them it takes the registered [`Defaults`](crate::Defaults), or else body text in
/// the color of the text around it. `.text_color` and the other text styles win over both.
#[track_caller]
pub fn text(content: impl Into<SharedString>) -> Text {
    Text {
        caller: Location::caller(),
        content: content.into(),
        variant: None,
        tone: None,
        heading_level: None,
        style: StyleRefinement::default(),
    }
}

/// What [`text`] returns.
#[derive(IntoElement)]
pub struct Text {
    caller: &'static Location<'static>,
    content: SharedString,
    variant: Option<crate::TextVariantStyle>,
    tone: Option<TextTone>,
    heading_level: Option<usize>,
    style: StyleRefinement,
}

impl Text {
    pub fn variant(mut self, variant: impl Into<crate::TextVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    pub const fn tone(mut self, tone: TextTone) -> Self {
        self.tone = Some(tone);
        self
    }
}

impl crate::base::TextBaseExt for Text {
    fn heading_level(mut self, level: usize) -> Self {
        self.heading_level = Some(level);
        self
    }
}

impl Styled for Text {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Text {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let given = defaults(cx).text;
        let variant = self
            .variant
            .or_else(|| given.resolved_variant())
            .unwrap_or_default();
        let t = theme(cx);
        let c = palette(cx);
        let resolved = crate::button_variants::resolve_text_appearance(
            variant,
            t,
            c,
            crate::mode(cx),
            crate::contrast(cx),
        );
        let explicit_tone = self.tone.or(given.tone);
        let tone_color = match explicit_tone {
            Some(TextTone::Primary) => Some(color(c.text_primary)),
            Some(TextTone::Secondary) => Some(color(c.text_secondary)),
            Some(TextTone::Accent) => Some(color(c.text_accent)),
            Some(TextTone::Danger) => Some(color(c.status_danger)),
            Some(TextTone::Success) => Some(color(c.status_success)),
            Some(TextTone::Warning) => Some(color(c.status_warning)),
            Some(TextTone::Inherit) => None,
            None => resolved.color,
        };
        let mut text = div()
            .typography(resolved.typography)
            .when(resolved.mono, |text| {
                if let Some(mono) = t.font.family_mono.first() {
                    text.font_family(*mono)
                } else {
                    text
                }
            })
            .when_some(tone_color, |text, tone_color| text.text_color(tone_color));
        text.style().refine(&self.style);
        if collect_card_text(&self.content, cx) || self.content.is_empty() {
            return text.child(self.content).into_any_element();
        }
        let id = caller_id(self.caller, window, cx);
        let node = text
            .id(id)
            .aria_label(self.content.clone())
            .aria_value(self.content.clone())
            .child(self.content);
        match self.heading_level {
            Some(level) => node.role(Role::Heading).aria_level(level),
            None => node.role(Role::Label),
        }
        .into_any_element()
    }
}

#[cfg(test)]
mod tests {
    use super::{
        ThumbnailRatio, byte_range_to_utf16, count_text, media_name, trim_range_for_max_length,
        watched,
    };

    #[test]
    fn max_length_trim_keeps_surrounding_text_on_mid_text_edits() {
        assert_eq!(trim_range_for_max_length("hello", 5, Some((2, 3))), None);
        // Typing 'X' at byte 2 of "abcde" (max 5) -> remove only 'X' (2..3).
        assert_eq!(
            trim_range_for_max_length("abXcde", 5, Some((2, 3))),
            Some((2..3, true))
        );
        // Pasting "1234" at byte 2 of "abcd" (max 6) -> keep "12", remove "34" (4..6).
        assert_eq!(
            trim_range_for_max_length("ab1234cd", 6, Some((2, 6))),
            Some((4..6, true))
        );
        // Without a single edit (or when outside text already exceeds max), trim the tail.
        assert_eq!(
            trim_range_for_max_length("abcdefg", 5, None),
            Some((5..7, false))
        );
        // UTF-16 conversion handles multibyte characters and surrogate pairs.
        let sample = "a😀bc";
        assert_eq!(byte_range_to_utf16(sample, 5..7), 3..5);
    }

    #[test]
    fn a_thumbnail_ratio_is_its_width_over_its_height() {
        assert!((ThumbnailRatio::Ratio16x9.value() - 16.0 / 9.0).abs() < 1e-6);
        assert!((ThumbnailRatio::Ratio1x1.value() - 1.0).abs() < 1e-6);
        assert!((ThumbnailRatio::Ratio4x3.value() - 4.0 / 3.0).abs() < 1e-6);
        assert!((ThumbnailRatio::Ratio9x16.value() - 9.0 / 16.0).abs() < 1e-6);
        assert_eq!(ThumbnailRatio::default(), ThumbnailRatio::Ratio16x9);
    }

    #[test]
    fn no_progress_and_zero_draw_no_bar() {
        assert_eq!(watched(None), None);
        assert_eq!(watched(Some(0.0)), None);
        assert_eq!(watched(Some(-0.5)), None);
        assert_eq!(watched(Some(0.4)), Some(0.4));
        assert_eq!(watched(Some(1.5)), Some(1.0));
    }

    #[test]
    fn a_media_card_is_named_by_its_title_then_its_details() {
        assert_eq!(media_name("Night hike", &[]), "Night hike");
        assert_eq!(
            media_name("Night hike", &["Acme Outdoors".into(), "3 days ago".into()]),
            "Night hike, Acme Outdoors, 3 days ago"
        );
    }

    #[test]
    fn a_count_over_the_maximum_shows_the_maximum_and_a_plus() {
        assert_eq!(count_text(3, 99), "3");
        assert_eq!(count_text(99, 99), "99");
        assert_eq!(count_text(120, 99), "99+");
        assert_eq!(count_text(12, 9), "9+");
    }

    #[gpui_kit::test]
    fn text_field_secure_syncs_input_masking_without_clobbering_unset_fields(
        cx: &mut gpui_kit::TestAppContext,
    ) {
        use gpui_kit::component::input::InputState;
        use gpui_kit::{
            AppContext as _, Context, Entity, IntoElement, ParentElement as _, Render, Styled as _,
            Window, div,
        };

        use super::TextField;
        use crate::theme::init;

        struct PasswordView {
            input: Entity<InputState>,
            secure: Option<bool>,
        }

        impl Render for PasswordView {
            fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
                let mut field = TextField::new("Password", &self.input);
                if let Some(secure) = self.secure {
                    field = field.secure(secure);
                }
                div().size_full().child(field)
            }
        }

        cx.update(init);
        let (view, window) = cx.add_window_view(|window, cx| {
            let input = cx.new(|cx| InputState::new(window, cx).default_value("secret"));
            PasswordView {
                input,
                secure: Some(true),
            }
        });
        let mut window = window.clone();
        assert!(window.read(|cx| view.read(cx).input.read(cx).presentation().is_masked()));

        // Leaving `secure` unset preserves the masked state already on `InputState`.
        window.update(|_, cx| {
            view.update(cx, |this, cx| {
                this.secure = None;
                cx.notify();
            });
        });
        assert!(window.read(|cx| view.read(cx).input.read(cx).presentation().is_masked()));

        // Explicitly setting `.secure(false)` unmasks the input.
        window.update(|_, cx| {
            view.update(cx, |this, cx| {
                this.secure = Some(false);
                cx.notify();
            });
        });
        assert!(!window.read(|cx| view.read(cx).input.read(cx).presentation().is_masked()));
    }
}
