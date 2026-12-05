//! A group of related toggle buttons with roving focus, for formatting toolbars and view toggles.

use std::collections::HashSet;
use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, FocusHandle, InteractiveElement as _, IntoElement, KeyDownEvent, MouseButton,
    ParentElement as _, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Toggled, Window, div, px,
};

use crate::a11y::NodeFlags;
use crate::a11y::a11y_disabled;
use crate::a11y::a11y_flags;
use crate::components::ControlSize;
use crate::controls::IconSize;
use crate::controls::Step;
use crate::controls::focus_handle;
use crate::controls::icon;
use crate::controls::move_index;
use crate::defaults::defaults;
use crate::direction::Direction;
use crate::direction::DirectionalExt as _;
use crate::direction::along_line_key;
use crate::direction::direction;
use crate::theme::TypographyExt as _;
use crate::theme::color;
use crate::theme::palette;
use crate::theme::theme;

type ValuesHandler = Rc<dyn Fn(&[SharedString], &mut Window, &mut App)>;

/// One toggleable button within a [`ToggleGroup`].
#[derive(Debug, Clone)]
pub struct ToggleGroupOption {
    pub value: SharedString,
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub icon_only: bool,
    pub disabled: bool,
}

impl ToggleGroupOption {
    pub fn new(value: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            icon: None,
            icon_only: false,
            disabled: false,
        }
    }

    /// An icon drawn before the label, or alone when [`icon_only`](Self::icon_only) is true.
    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    /// Draws only the icon while keeping `label` as the button's accessible name.
    pub const fn icon_only(mut self, icon_only: bool) -> Self {
        self.icon_only = icon_only;
        self
    }

    /// Disables this item independently of the group.
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// Normalizes active values to `options` order, filtering unknown values and respecting `multiple`.
fn normalize_values(
    options: &[ToggleGroupOption],
    values: &[SharedString],
    multiple: bool,
) -> Vec<SharedString> {
    if values.is_empty() {
        return Vec::new();
    }
    let active: HashSet<&SharedString> = values.iter().collect();
    let mut ordered: Vec<SharedString> = options
        .iter()
        .filter(|option| active.contains(&option.value))
        .map(|option| option.value.clone())
        .collect();
    if !multiple {
        ordered.truncate(1);
    }
    ordered
}

/// Computes the next active values after toggling `value`, returned in `options` order.
fn toggle_value(
    options: &[ToggleGroupOption],
    current: &[SharedString],
    value: &SharedString,
    multiple: bool,
) -> Vec<SharedString> {
    if current.contains(value) {
        current
            .iter()
            .filter(|existing| *existing != value)
            .cloned()
            .collect()
    } else if multiple {
        let mut active: HashSet<&SharedString> = current.iter().collect();
        active.insert(value);
        options
            .iter()
            .filter(|option| active.contains(&option.value))
            .map(|option| option.value.clone())
            .collect()
    } else {
        vec![value.clone()]
    }
}

/// Finds the next enabled option index for roving keyboard navigation, wrapping at ends.
fn move_enabled(enabled: &[bool], current: Option<usize>, step: Step) -> Option<usize> {
    let indices: Vec<usize> = enabled
        .iter()
        .enumerate()
        .filter_map(|(index, &ok)| ok.then_some(index))
        .collect();
    if indices.is_empty() {
        return None;
    }
    let position = current.and_then(|cur| indices.iter().position(|&idx| idx == cur));
    move_index(position, indices.len(), step).map(|next| indices[next])
}

/// A group of related toggle buttons with roving keyboard focus.
///
/// Unlike [`SegmentedControl`](crate::SegmentedControl), a toggle group allows deselecting all
/// items, supports multiple pressed choices with `.multiple(true)`, optional icons, and per-item
/// disabled states. Its size is `.control_size`, or else the registered
/// [`Defaults`](crate::Defaults), or else `Md`.
#[derive(IntoElement)]
pub struct ToggleGroup {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    options: Vec<ToggleGroupOption>,
    values: Vec<SharedString>,
    multiple: bool,
    size: Option<ControlSize>,
    disabled: bool,
    on_values_change: Option<ValuesHandler>,
}

impl ToggleGroup {
    /// `label` names the toggle group for assistive technology.
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = ToggleGroupOption>,
    ) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            label: label.into(),
            options: options.into_iter().collect(),
            values: Vec::new(),
            multiple: false,
            size: None,
            disabled: false,
            on_values_change: None,
        }
    }

    /// Values of the currently pressed items.
    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self
    }

    /// Allows more than one item to be pressed at once. Defaults to false (at most one).
    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    /// Named apart from `Styled::size`, which sets a width and a height.
    pub const fn control_size(mut self, size: ControlSize) -> Self {
        self.size = Some(size);
        self
    }

    /// Disables the entire group.
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Called with the next pressed values, in the options' order, whenever an item is toggled.
    pub fn on_values_change(
        mut self,
        handler: impl Fn(&[SharedString], &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }
}

impl Styled for ToggleGroup {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for ToggleGroup {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let mut seen = HashSet::with_capacity(self.options.len());
        let options: Vec<ToggleGroupOption> = self
            .options
            .into_iter()
            .filter(|option| seen.insert(option.value.clone()))
            .collect();
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let size = self
            .size
            .or_else(|| defaults(cx).toggle_group.size)
            .unwrap_or_default();
        let active = normalize_values(&options, &self.values, self.multiple);
        let count = options.len();
        let group_disabled = self.disabled;

        let enabled: Rc<Vec<bool>> = Rc::new(
            options
                .iter()
                .map(|option| !group_disabled && !option.disabled)
                .collect(),
        );
        let handles: Rc<Vec<FocusHandle>> = Rc::new(
            (0..count)
                .map(|index| focus_handle(&(self.id.clone(), index.to_string()).into(), window, cx))
                .collect(),
        );
        // Roving tabindex: keep focus stop on the focused enabled item, else the first pressed
        // enabled item, else the first enabled item.
        let stop = (0..count)
            .find(|&index| enabled[index] && handles[index].is_focused(window))
            .or_else(|| {
                (0..count).find(|&index| enabled[index] && active.contains(&options[index].value))
            })
            .or_else(|| (0..count).find(|&index| enabled[index]));

        let height = size.height(t);
        let padding_x = px(match size {
            ControlSize::Sm => t.space.s3,
            ControlSize::Md => t.space.s4,
            ControlSize::Lg => t.space.s6,
        });
        let gap = px(match size {
            ControlSize::Sm => t.space.s1,
            ControlSize::Md | ControlSize::Lg => t.space.s2,
        });
        let label_style = match size {
            ControlSize::Lg => t.typography.body_strong,
            ControlSize::Sm | ControlSize::Md => t.typography.label,
        };
        let radius = px(t.pointer.button_radius);
        let border_width = px(t.border.width_thin);

        let options_rc = Rc::new(options);
        let active_rc = Rc::new(active);
        let mut items = Vec::with_capacity(count);
        for index in 0..count {
            let option = &options_rc[index];
            let item_disabled = !enabled[index];
            let selected = active_rc.contains(&option.value);
            let prev_selected =
                index > 0 && enabled[index - 1] && active_rc.contains(&options_rc[index - 1].value);
            let focused = !item_disabled && handles[index].is_focused(window);
            let icon_only = option.icon_only && option.icon.is_some();
            let icon_size = match (icon_only, size) {
                (false, ControlSize::Lg) | (true, ControlSize::Md) => IconSize::Md,
                (false, ControlSize::Sm | ControlSize::Md) | (true, ControlSize::Sm) => {
                    IconSize::Sm
                }
                (true, ControlSize::Lg) => IconSize::Lg,
            };

            let (bg, bg_hover, bg_pressed, fg, border_color) = if item_disabled {
                (
                    c.button_disabled_background,
                    c.button_disabled_background,
                    c.button_disabled_background,
                    c.button_disabled_text,
                    c.button_secondary_border,
                )
            } else if selected {
                (
                    c.button_selected_background,
                    c.button_selected_background_hover,
                    c.button_selected_background_pressed,
                    c.button_selected_text,
                    c.button_selected_border,
                )
            } else {
                (
                    c.button_secondary_background,
                    c.button_secondary_background_hover,
                    c.button_secondary_background_pressed,
                    c.button_secondary_text,
                    c.button_secondary_border,
                )
            };

            let is_first = index == 0;
            let is_last = index + 1 == count;
            // Suppress the leading border on an unselected item after a selected neighbor so the
            // selected item's full outline remains visible along the seam.
            let skip_start_border = index > 0 && prev_selected && (!selected || item_disabled);
            let overlap_start = index > 0 && !skip_start_border;

            let on_values_change = self.on_values_change.clone();
            let options_for_click = options_rc.clone();
            let active_for_click = active_rc.clone();
            let value_for_click = option.value.clone();
            let multiple = self.multiple;

            let mut item = div()
                .id((self.id.clone(), format!("item-{}", option.value)))
                .role(Role::Button)
                .aria_label(option.label.clone())
                .aria_toggled(if selected {
                    Toggled::True
                } else {
                    Toggled::False
                })
                .flex()
                .flex_row_in(dir)
                .flex_none()
                .items_center()
                .justify_center()
                .gap(gap)
                .h(height)
                .bg(color(bg))
                .text_color(color(fg))
                .border_color(color(border_color))
                .border_t(border_width)
                .border_b(border_width)
                .border_end_in(dir, border_width)
                .when(!skip_start_border, |el| match dir {
                    Direction::Ltr => el.border_l(border_width),
                    Direction::Rtl => el.border_r(border_width),
                })
                .when(overlap_start, |el| el.ms_in(dir, -border_width))
                .when(is_first, |el| match dir {
                    Direction::Ltr => el.rounded_tl(radius).rounded_bl(radius),
                    Direction::Rtl => el.rounded_tr(radius).rounded_br(radius),
                })
                .when(is_last, |el| match dir {
                    Direction::Ltr => el.rounded_tr(radius).rounded_br(radius),
                    Direction::Rtl => el.rounded_tl(radius).rounded_bl(radius),
                });

            if icon_only {
                let side = height.max(px(t.pointer.target_min));
                item = item.size(side).px(px(0.0));
            } else {
                item = item.min_w(height).px(padding_x);
            }

            if let Some(name) = option.icon {
                item = item.child(icon(name).icon_size(icon_size));
            }
            if !icon_only {
                item = item.child(
                    div()
                        .min_w_0()
                        .whitespace_nowrap()
                        .typography(label_style)
                        .child(option.label.clone()),
                );
            }

            let item = item
                .when(!item_disabled, |el| {
                    el.cursor_pointer()
                        .track_focus(
                            &handles[index]
                                .clone()
                                .tab_index(0)
                                .tab_stop(stop == Some(index)),
                        )
                        .hover(move |style| style.bg(color(bg_hover)))
                        .active(move |style| style.bg(color(bg_pressed)))
                        // A click does not move keyboard focus here, so the focus ring appears
                        // only for keyboard navigation.
                        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                        .on_click(move |_, window, cx| {
                            let next = toggle_value(
                                &options_for_click,
                                &active_for_click,
                                &value_for_click,
                                multiple,
                            );
                            if let Some(handler) = &on_values_change {
                                handler(&next, window, cx);
                            }
                        })
                })
                .when(focused, |el| el.focus_ring_style(window, cx));

            items.push(a11y_disabled(item, item_disabled));
        }

        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .aria_label(self.label)
            .flex()
            .flex_row_in(dir)
            .flex_none()
            .items_center()
            .children(items)
            .when(!group_disabled, |group| {
                group.on_key_down(move |event: &KeyDownEvent, window, cx| {
                    if event.keystroke.modifiers.modified() {
                        return;
                    }
                    let step = match along_line_key(&event.keystroke.key, dir) {
                        "left" | "up" => Step::Previous,
                        "right" | "down" => Step::Next,
                        "home" => Step::First,
                        "end" => Step::Last,
                        _ => return,
                    };
                    let current = handles.iter().position(|handle| handle.is_focused(window));
                    let Some(next) = move_enabled(&enabled, current, step) else {
                        return;
                    };
                    cx.stop_propagation();
                    handles[next].focus(window, cx);
                })
            });
        root.style().refine(&self.style);
        a11y_flags(
            root,
            NodeFlags {
                disabled: group_disabled,
                ..NodeFlags::default()
            },
        )
    }
}

#[cfg(test)]
mod tests {
    use std::cell::RefCell;
    use std::rc::Rc;

    use gpui_kit::{
        Context, IntoElement, KeyDownEvent, KeyUpEvent, Keystroke, ParentElement as _, Render,
        SharedString, Styled as _, TestAppContext, VisualTestContext, Window, div,
    };

    use super::{ToggleGroup, ToggleGroupOption, move_enabled, normalize_values, toggle_value};
    use crate::controls::Step;
    use crate::theme::init;

    fn sample_options() -> Vec<ToggleGroupOption> {
        vec![
            ToggleGroupOption::new("bold", "Bold"),
            ToggleGroupOption::new("italic", "Italic").disabled(true),
            ToggleGroupOption::new("underline", "Underline"),
        ]
    }

    #[test]
    fn toggle_value_respects_single_multiple_and_option_order() {
        let options = sample_options();
        // Single mode allows selecting and deselecting all.
        let single = toggle_value(&options, &[], &"underline".into(), false);
        assert_eq!(single, ["underline"]);
        let cleared = toggle_value(&options, &single, &"underline".into(), false);
        assert_eq!(cleared, Vec::<SharedString>::new());
        let switched = toggle_value(&options, &single, &"bold".into(), false);
        assert_eq!(switched, ["bold"]);

        // Multiple mode preserves options order regardless of toggle order.
        let multi = toggle_value(&options, &["underline".into()], &"bold".into(), true);
        assert_eq!(multi, ["bold", "underline"]);
        let removed = toggle_value(&options, &multi, &"bold".into(), true);
        assert_eq!(removed, ["underline"]);

        // Normalization deduplicates, strips unknown values, and caps single mode at 1.
        assert_eq!(
            normalize_values(
                &options,
                &[
                    "underline".into(),
                    "missing".into(),
                    "bold".into(),
                    "bold".into()
                ],
                true
            ),
            ["bold", "underline"]
        );
        assert_eq!(
            normalize_values(&options, &["underline".into(), "bold".into()], false),
            ["bold"]
        );
    }

    #[test]
    fn roving_focus_skips_disabled_items_and_wraps() {
        let enabled = [true, false, true];
        assert_eq!(move_enabled(&enabled, Some(0), Step::Next), Some(2));
        assert_eq!(move_enabled(&enabled, Some(2), Step::Next), Some(0));
        assert_eq!(move_enabled(&enabled, Some(0), Step::Previous), Some(2));
        assert_eq!(move_enabled(&enabled, Some(2), Step::First), Some(0));
        assert_eq!(move_enabled(&enabled, Some(0), Step::Last), Some(2));
        assert_eq!(move_enabled(&[false, false], Some(0), Step::Next), None);
    }

    struct GroupHarness {
        values: Vec<SharedString>,
        history: Rc<RefCell<Vec<Vec<SharedString>>>>,
    }

    impl Render for GroupHarness {
        fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
            div().size_full().child(
                ToggleGroup::new("fmt", "Formatting", sample_options())
                    .multiple(true)
                    .values(self.values.clone())
                    .on_values_change(cx.listener(|this, values: &[SharedString], _, cx| {
                        this.values = values.to_vec();
                        this.history.borrow_mut().push(values.to_vec());
                        cx.notify();
                    })),
            )
        }
    }

    fn press_key(window: &mut VisualTestContext, key: &'static str) {
        let keystroke = Keystroke::parse(key).expect("valid test keystroke");
        window.simulate_event(KeyDownEvent {
            keystroke: keystroke.clone(),
            is_held: false,
            prefer_character_input: false,
        });
        window.simulate_event(KeyUpEvent { keystroke });
    }

    #[gpui_kit::test]
    fn keyboard_arrows_skip_disabled_and_space_enter_toggle_once(cx: &mut TestAppContext) {
        cx.update(init);
        let history = Rc::new(RefCell::new(Vec::new()));
        let (_, window) = cx.add_window_view(|_, _| GroupHarness {
            values: Vec::new(),
            history: history.clone(),
        });
        let mut window = window.clone();
        // Focus first enabled item ("Bold").
        window.update(|window, cx| window.focus_next(cx));
        // Space toggles "Bold" on.
        press_key(&mut window, "space");
        assert_eq!(*history.borrow(), vec![vec![SharedString::from("bold")]]);
        // Right arrow skips disabled "Italic" and lands on "Underline".
        window.simulate_keystrokes("right");
        press_key(&mut window, "enter");
        assert_eq!(
            *history.borrow(),
            vec![
                vec![SharedString::from("bold")],
                vec![SharedString::from("bold"), SharedString::from("underline")],
            ]
        );
        // Home returns to "Bold" and space toggles it off.
        window.simulate_keystrokes("home");
        press_key(&mut window, "space");
        assert_eq!(
            history.borrow().last().map(Vec::as_slice),
            Some(&[SharedString::from("underline")][..])
        );
    }

    #[gpui_kit::test]
    fn duplicate_option_values_deduplicate_without_panicking(cx: &mut TestAppContext) {
        struct DuplicateHarness;

        impl Render for DuplicateHarness {
            fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
                div().size_full().child(ToggleGroup::new(
                    "dup",
                    "Duplicate test",
                    [
                        ToggleGroupOption::new("bold", "Bold"),
                        ToggleGroupOption::new("bold", "Bold again"),
                        ToggleGroupOption::new("italic", "Italic"),
                    ],
                ))
            }
        }

        cx.update(init);
        let (_, window) = cx.add_window_view(|_, _| DuplicateHarness);
        let mut window = window.clone();
        window.update(|window, cx| {
            let _ = window.draw(cx);
        });
    }
}
