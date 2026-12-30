//! What opens over the window: the menu, the dialog, the toast and the tooltip.
//!
//! GPUI Component supplies how they behave where it can: its popover places the menu, moves the
//! focus into it, dismisses it and gives the focus back, and the unstyled dialog and positioner
//! underneath it (GPUI Base) trap the focus, answer Escape and the scrim, and keep a popup
//! inside the window. Their surfaces are drawn here from the tokens, because the ready-made
//! ones take their look from GPUI Component's theme. GPUI Component's tooltips are drawn by a
//! layer of its own, in its theme, so the tooltip's delay and dismissal are kept here too, and
//! only its role and its placement come from GPUI Base. GPUI Base's toasts are a stack the app
//! pushes to, with motion of its own, not one toast that `open` decides, so the toast is drawn
//! here whole.
//!
//! All of them are drawn after the rest of the window, so they need nothing from the app but
//! a window opened with `gpui_kit::open_window` and `acme_ui::init`, which binds the keys of
//! GPUI Base's dialog and popover.

use std::cell::{Cell, RefCell};
use std::cmp::Reverse;
use std::rc::Rc;
use std::time::{Duration, Instant};

use acme_tokens as tokens;
use gpui_kit::base::actions::Cancel;
use gpui_kit::base::animation::cubic_bezier;
use gpui_kit::base::{
    Align, ElementExt as _, FocusTrapElement as _, Placement, Positioner, Tooltip as TooltipPopup,
};
use gpui_kit::component::{Selectable, ThemeStyled as _, scroll::ScrollableElement as _};
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    Anchor, Animation, AnimationExt as _, AnyElement, App, AvailableSpace, Bounds, BoxShadow,
    ClickEvent, Context, DispatchPhase, Div, Element, ElementId, Entity, FocusHandle,
    GlobalElementId, InspectorElementId, InteractiveElement as _, IntoElement, KeyDownEvent,
    LayoutId, MouseButton, ParentElement, Pixels, Refineable as _, RenderOnce, Role, ScrollHandle,
    SharedString, Stateful, StatefulInteractiveElement as _, StyleRefinement, Styled, Task, Window,
    accesskit, anchored, canvas, deferred, div, point, px, size,
};

use crate::a11y::{NodeFlags, a11y_flags, a11y_live, trigger_a11y};
use crate::base::ext::*;
use crate::base::replace_tooltip_description;
use crate::choices::{
    ClearHandler, ListLine, ListLines, clear_room, field_clear, group_line, sort_by_group,
    with_clear,
};
use crate::components::BannerTone;
use crate::components::tone_mark;
use crate::components::{ControlSize, field_frame, field_label, field_note, field_outline, shadow};
use crate::controls::{
    ClickHandler, IconSize, Step, ValueHandler, focus_handle, focus_handles, icon, move_index,
};
use crate::defaults::defaults;
use crate::direction::{Direction, DirectionalExt as _, along_line_key, direction};
use crate::modal::{ModalLayer, modal_focus};
use crate::popover::{AnchoredPopover, AnchoredPopoverState};
use crate::submenus::Submenus;
use crate::theme::{TypographyExt as _, color, palette, theme};
use crate::virtual_rows::{VIRTUAL_ROWS_FROM, VirtualList, VirtualRows, virtual_list};

/// Called when an overlay asks to be closed. Takes a reference, like the handlers of GPUI
/// Component, so `cx.listener` fits.
pub type CloseHandler = Rc<dyn Fn(&(), &mut Window, &mut App)>;

/// Above a dialog, which GPUI Base draws from priority 10, and its popups, at 100; under a
/// tooltip, at 200.
const TOAST_PRIORITY: usize = 150;
const TOOLTIP_PRIORITY: usize = 200;

/// How an overlay comes in: over `motion.duration.normal`, slowing into place.
pub fn entrance(t: &tokens::Theme) -> Animation {
    let [x1, y1, x2, y2] = t.motion.easing_enter;
    Animation::new(t.motion.duration_normal).with_easing(cubic_bezier(x1, y1, x2, y2))
}

/// A token shadow while its surface fades in. GPUI fades each thing it paints by itself, and
/// a shadow is painted whole under its surface, so it would show through a surface that is
/// still translucent. Its ink follows the cube of the fade: out of sight until the surface
/// covers it.
pub fn fading_shadow(token: tokens::Shadow, fade: f32) -> Vec<BoxShadow> {
    let mut shadows = shadow(token);
    for shadow in &mut shadows {
        shadow.color.a *= fade * fade * fade;
    }
    shadows
}

/// What a closed dialog or toast leaves in the view. Out of the flow, as the open one is, so
/// the gap of the parent's layout does not count it and opening it moves nothing.
fn closed() -> AnyElement {
    div().absolute().into_any_element()
}

// ---------------------------------------------------------------- menu

/// The edge of the trigger a menu lines up with.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum MenuAlign {
    #[default]
    Start,
    End,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum MenuTriggerMode {
    #[default]
    Press,
    Context,
}

/// One action of a [`Menu`].
#[derive(Clone)]
pub struct MenuItem {
    label: SharedString,
    shortcut: Option<SharedString>,
    description: Option<SharedString>,
    icon: Option<tokens::Icon>,
    on_select: Option<ClickHandler>,
    danger: bool,
    disabled: bool,
    selected: bool,
    /// Its place among the rows and how many there are, for a list that draws only the rows
    /// in view, where assistive technology cannot count them.
    place: Option<(usize, usize)>,
    /// Whether the submenu of the row is open, for one that has a submenu.
    submenu_open: Option<bool>,
}

impl MenuItem {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            shortcut: None,
            description: None,
            icon: None,
            on_select: None,
            danger: false,
            disabled: false,
            selected: false,
            place: None,
            submenu_open: None,
        }
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    /// An icon in front of the label.
    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    /// Called when the item is chosen. The menu closes after it.
    pub fn on_select(
        mut self,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }

    /// For an action that destroys.
    pub const fn danger(mut self, danger: bool) -> Self {
        self.danger = danger;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Marks the item as the current choice, with a check mark at its end.
    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }
}

impl crate::base::MenuItemBaseExt for MenuItem {
    fn with_description(mut self, description: Option<SharedString>) -> Self {
        self.description = description;
        self
    }

    fn with_place(mut self, place: usize, of: usize) -> Self {
        self.place = Some((place, of));
        self
    }

    fn label_text(&self) -> &SharedString {
        &self.label
    }

    fn shortcut_text(&self) -> Option<&SharedString> {
        self.shortcut.as_ref()
    }

    fn description_text(&self) -> Option<&SharedString> {
        self.description.as_ref()
    }

    fn icon_value(&self) -> Option<tokens::Icon> {
        self.icon
    }

    fn on_select_handler(&self) -> Option<&ClickHandler> {
        self.on_select.as_ref()
    }

    fn is_danger(&self) -> bool {
        self.danger
    }

    fn is_disabled(&self) -> bool {
        self.disabled
    }

    fn is_selected(&self) -> bool {
        self.selected
    }

    fn place_value(&self) -> Option<(usize, usize)> {
        self.place
    }

    fn submenu_open_value(&self) -> Option<bool> {
        self.submenu_open
    }
}

/// More items of a [`Menu`] under one name, which open in a menu of their own beside its row: when
/// the pointer rests on the row, at a press, and with the arrow key that points there, Enter or
/// Space. Any of them may be a submenu again.
#[derive(Clone)]
pub struct Submenu {
    label: SharedString,
    icon: Option<tokens::Icon>,
    disabled: bool,
    #[expect(
        clippy::rc_buffer,
        reason = "built an item at a time, and then shared with the menu of each frame"
    )]
    entries: Rc<Vec<MenuEntry>>,
}

impl Submenu {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            icon: None,
            disabled: false,
            entries: Rc::default(),
        }
    }

    /// An icon in front of the label.
    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn item(mut self, item: impl Into<MenuEntry>) -> Self {
        Rc::make_mut(&mut self.entries).push(item.into());
        self
    }

    /// A line between groups of items.
    pub fn separator(mut self) -> Self {
        Rc::make_mut(&mut self.entries).push(MenuEntry::Separator);
        self
    }
}

/// What a [`Menu`] and a [`Submenu`] take as an item, and the lines between them.
#[derive(Clone)]
pub enum MenuEntry {
    Item(MenuItem),
    Submenu(Submenu),
    Separator,
}

impl From<MenuItem> for MenuEntry {
    fn from(item: MenuItem) -> Self {
        Self::Item(item)
    }
}

impl From<Submenu> for MenuEntry {
    fn from(submenu: Submenu) -> Self {
        Self::Submenu(submenu)
    }
}

impl MenuEntry {
    /// The label of the row, which a separator has none of.
    pub const fn label(&self) -> Option<&SharedString> {
        match self {
            Self::Item(item) => Some(&item.label),
            Self::Submenu(submenu) => Some(&submenu.label),
            Self::Separator => None,
        }
    }

    /// Whether the keys stop at it.
    pub const fn is_stop(&self) -> bool {
        match self {
            Self::Item(item) => !item.disabled,
            Self::Submenu(submenu) => !submenu.disabled,
            Self::Separator => false,
        }
    }

    /// What its submenu holds, if it has one that can be opened.
    pub const fn submenu(&self) -> Option<&Rc<Vec<Self>>> {
        match self {
            Self::Submenu(submenu) if !submenu.disabled => Some(&submenu.entries),
            _ => None,
        }
    }

    /// The item as its row draws it. A submenu's says whether that is `open`.
    pub fn drawn(&self, open: bool) -> Option<MenuItem> {
        match self {
            Self::Item(item) => Some(item.clone()),
            Self::Submenu(submenu) => {
                let item = MenuItem::new(submenu.label.clone()).disabled(submenu.disabled);
                Some(MenuItem {
                    icon: submenu.icon,
                    submenu_open: Some(open),
                    ..item
                })
            }
            Self::Separator => None,
        }
    }
}

/// A list of actions that opens from a control. A press outside it, Escape, or choosing an
/// item closes it. GPUI Component's popover places it under the trigger, keeps it inside the
/// window, moves the focus into it and gives the focus back.
#[derive(IntoElement)]
pub struct Menu {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    trigger: Option<AnyElement>,
    entries: Vec<MenuEntry>,
    trigger_mode: MenuTriggerMode,
    align: MenuAlign,
    default_open: bool,
}

impl Menu {
    /// The label names the menu for assistive technology.
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            label: label.into(),
            trigger: None,
            entries: Vec::new(),
            trigger_mode: MenuTriggerMode::default(),
            align: MenuAlign::default(),
            default_open: false,
        }
    }

    /// The control that opens the menu: usually a button or an icon button. The menu takes
    /// the press, so the control needs no handler of its own.
    pub fn trigger(mut self, trigger: impl IntoElement) -> Self {
        self.trigger = Some(trigger.into_any_element());
        self
    }

    /// A [`MenuItem`], or a [`Submenu`] of more of them.
    pub fn item(mut self, item: impl Into<MenuEntry>) -> Self {
        self.entries.push(item.into());
        self
    }

    /// A line between groups of items.
    pub fn separator(mut self) -> Self {
        self.entries.push(MenuEntry::Separator);
        self
    }

    pub const fn trigger_mode(mut self, mode: MenuTriggerMode) -> Self {
        self.trigger_mode = mode;
        self
    }

    pub const fn align(mut self, align: MenuAlign) -> Self {
        self.align = align;
        self
    }

    /// Whether the menu is open when it first appears. After that it opens and closes itself.
    pub const fn default_open(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }
}

/// Wraps the trigger so that it tells assistive technology which menu it opens and whether
/// that menu is open. The popover asks this of its trigger through `Selectable`.
#[derive(IntoElement)]
struct MenuTrigger {
    id: ElementId,
    label: SharedString,
    element: Option<AnyElement>,
    open: bool,
}

impl Selectable for MenuTrigger {
    fn selected(mut self, selected: bool) -> Self {
        self.open = selected;
        self
    }

    fn is_selected(&self) -> bool {
        self.open
    }
}

impl RenderOnce for MenuTrigger {
    fn render(self, _window: &mut Window, _cx: &mut App) -> impl IntoElement {
        div().id(self.id).flex().flex_none().children(
            self.element.map(|element| {
                trigger_a11y(self.label, self.open, accesskit::HasPopup::Menu, element)
            }),
        )
    }
}

/// One row of a menu, or of a select's list, which is a listbox to assistive technology and
/// says which `role` its rows have. `focus` is the row's own; the select makes its rows'
/// handles itself, so the list can open with the focus on the chosen one.
fn menu_row(
    id: ElementId,
    item: &MenuItem,
    role: Role,
    focus: FocusHandle,
    // `None` for a row of a select of several, which leaves the list open.
    popover: Option<Entity<AnchoredPopoverState>>,
    window: &mut Window,
    cx: &mut App,
) -> AnyElement {
    let t = theme(cx);
    let dir = direction(cx);
    let c = palette(cx);
    let (text, mark, hover, pressed) = if item.is_disabled() {
        (
            c.menu_text_disabled,
            c.menu_text_disabled,
            c.menu_background,
            c.menu_background,
        )
    } else if item.is_danger() {
        (
            c.menu_danger_text,
            c.menu_danger_text,
            c.menu_danger_background_hover,
            c.menu_danger_background_hover,
        )
    } else {
        (
            c.menu_text,
            c.menu_icon,
            c.menu_item_background_hover,
            c.menu_item_background_pressed,
        )
    };
    let submenu_open = item.submenu_open_value();
    // The row of an open submenu stays lit while the pointer and the keys are in that.
    let lit = !item.is_disabled() && (focus.is_focused(window) || submenu_open.unwrap_or_default());
    let on_select = item.on_select_handler().cloned();
    let row_height = px(t.pointer.list_row_compact);
    let label = div().min_w_0().truncate().child(item.label_text().clone());
    let row = div()
        .id(id)
        .role(role)
        .aria_label(item.label_text().clone())
        .when_some(item.description_text().cloned(), |row, description| {
            row.aria_description(description)
        })
        .when(role == Role::ListBoxOption || item.is_selected(), |row| {
            row.aria_selected(item.is_selected())
        })
        .when_some(item.place_value(), |row, (place, of)| {
            row.aria_position_in_set(place).aria_size_of_set(of)
        })
        .flex()
        .flex_row_in(dir)
        .text_start_in(dir)
        .flex_none()
        .items_center()
        .gap(px(t.space.s2))
        .px(px(t.space.s2))
        .rounded(px(t.radius.sm))
        .typography(t.typography.detail)
        .whitespace_nowrap()
        .text_color(color(text))
        .children(
            item.icon_value()
                .map(|name| icon(name).icon_size(IconSize::Sm).text_color(color(mark))),
        )
        .map(|row| match item.description_text() {
            None => row.h(row_height).child(label.flex_1()),
            // Two lines: the row grows past the compact height to hold them.
            Some(description) => row.min_h(row_height).py(px(t.space.s1)).child(
                div()
                    .flex_1()
                    .min_w_0()
                    .flex()
                    .flex_col()
                    .child(label)
                    .child(
                        div()
                            .min_w_0()
                            .truncate()
                            .typography(t.typography.footnote)
                            .text_color(color(if item.is_disabled() {
                                c.menu_text_disabled
                            } else {
                                c.text_secondary
                            }))
                            .child(description.clone()),
                    ),
            ),
        })
        .when_some(item.shortcut_text().cloned(), |row, shortcut| {
            row.aria_keyshortcuts(shortcut.clone()).child(
                div()
                    .typography(t.typography.footnote)
                    .font_family(crate::theme::mono_family(cx))
                    .child(shortcut),
            )
        })
        // A mark as well as a state for assistive technology, so the choice can be seen.
        .when(item.is_selected(), |row| {
            row.child(icon(tokens::Icon::Check).icon_size(IconSize::Sm))
        })
        .when(submenu_open.is_some(), |row| {
            row.child(
                icon(if dir.is_rtl() {
                    tokens::Icon::ChevronLeft
                } else {
                    tokens::Icon::ChevronRight
                })
                .icon_size(IconSize::Sm)
                .text_color(color(mark)),
            )
        })
        // A press leaves the focus on the row the keys go on from, also one on a disabled row.
        .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
        .when(!item.is_disabled(), |row| {
            row.track_focus(&focus.tab_index(0).tab_stop(true))
                // The keyboard's place in the menu looks like the pointer's.
                .when(lit, |row| row.bg(color(hover)))
                .hover(|row| row.bg(color(hover)))
                .active(|row| row.bg(color(pressed)))
                .on_click(move |event, window, cx| {
                    if let Some(on_select) = &on_select {
                        on_select(event, window, cx);
                    }
                    if let Some(popover) = &popover {
                        popover.update(cx, |popover, cx| popover.dismiss(window, cx));
                    }
                })
        });
    // GPUI has no setters for these, so a disabled row would be reported as one that can be chosen.
    a11y_flags(
        row,
        NodeFlags {
            disabled: item.is_disabled(),
            has_popup: submenu_open.map(|_| accesskit::HasPopup::Menu),
            expanded: submenu_open,
            ..NodeFlags::default()
        },
    )
    .into_any_element()
}

/// The line between two groups of a menu's items. The room around it is its own padding, so it
/// is part of the row's height where the rows are measured (`virtual_rows`).
fn menu_separator(cx: &App) -> AnyElement {
    let t = theme(cx);
    div()
        .flex_none()
        .py(px(t.space.s1))
        .child(
            div()
                .h(px(t.border.width_thin))
                .bg(color(palette(cx).menu_border)),
        )
        .into_any_element()
}

/// About how much room a text takes on its line, to tell the long labels from the short: the
/// scripts from Hangul on are written with letters twice as wide.
fn text_columns(text: &str) -> usize {
    text.chars()
        .map(|letter| if letter < '\u{1100}' { 1 } else { 2 })
        .sum()
}

/// How many of the longest rows of a long menu are laid out to find the widest: letters differ
/// in width, so the row with the most of them need not be it.
const MEASURED_ROWS: usize = 16;

/// How wide the widest item of a long menu is. The list draws only the rows in view, so it has
/// no width of its own to give the menu, as the rows of a short one do.
fn widest_item(
    id: &ElementId,
    entries: &[MenuEntry],
    focus: &FocusHandle,
    window: &mut Window,
    cx: &mut App,
) -> Pixels {
    let mut items: Vec<(usize, &MenuEntry)> = entries
        .iter()
        .filter_map(|entry| {
            // A shortcut, an icon, a check mark and a chevron take a few letters' room each.
            let (shortcut, marks) = match entry {
                MenuEntry::Item(item) => (
                    item.shortcut_text()
                        .map(SharedString::as_ref)
                        .map_or(0, |keys| text_columns(keys) + 2),
                    usize::from(item.icon_value().is_some()) + usize::from(item.is_selected()),
                ),
                MenuEntry::Submenu(_) => (0, 2),
                MenuEntry::Separator => return None,
            };
            Some((text_columns(entry.label()?) + shortcut + marks * 4, entry))
        })
        .collect();
    if items.len() > MEASURED_ROWS {
        items.select_nth_unstable_by_key(MEASURED_ROWS, |(columns, _)| Reverse(*columns));
        items.truncate(MEASURED_ROWS);
    }
    items
        .into_iter()
        .filter_map(|(_, entry)| entry.drawn(false))
        .enumerate()
        .map(|(place, item)| {
            let id = (id.clone(), format!("measured-{place}")).into();
            menu_row(id, &item, Role::MenuItem, focus.clone(), None, window, cx)
                .layout_as_root(
                    size(AvailableSpace::MaxContent, AvailableSpace::MaxContent),
                    window,
                    cx,
                )
                .width
        })
        .fold(Pixels::ZERO, Pixels::max)
}

fn has_submenus(entries: &[MenuEntry]) -> bool {
    entries
        .iter()
        .any(|entry| matches!(entry, MenuEntry::Submenu(_)))
}

/// An open menu among those that are open with it: the one of the control, or a submenu.
#[derive(Clone)]
pub struct MenuLevel {
    id: ElementId,
    label: SharedString,
    #[expect(clippy::rc_buffer, reason = "as a submenu keeps them")]
    entries: Rc<Vec<MenuEntry>>,
    /// What holds the menus, if a popover does, which choosing an item closes.
    popover: Option<Entity<AnchoredPopoverState>>,
    submenus: Submenus,
    /// How many menus are before it.
    depth: usize,
    has_submenus: bool,
}

impl MenuLevel {
    /// The menu that a control opens.
    pub fn new(
        id: &ElementId,
        label: SharedString,
        entries: Rc<Vec<MenuEntry>>,
        popover: Option<Entity<AnchoredPopoverState>>,
        window: &mut Window,
        cx: &mut App,
    ) -> Self {
        Self {
            id: id.clone(),
            label,
            has_submenus: has_submenus(&entries),
            entries,
            popover,
            submenus: Submenus::of(id, window, cx),
            depth: 0,
        }
    }

    pub const fn submenus(&self) -> &Submenus {
        &self.submenus
    }

    /// The submenu of the row at `index`, if it has one that can be opened.
    fn submenu(&self, index: usize) -> Option<Self> {
        let entry = self.entries.get(index)?;
        let entries = entry.submenu()?;
        Some(Self {
            id: (self.id.clone(), format!("submenu-{index}")).into(),
            label: entry.label()?.clone(),
            has_submenus: has_submenus(entries),
            entries: entries.clone(),
            depth: self.depth + 1,
            ..self.clone()
        })
    }

    /// The row at `index`, with its place among the rows for a menu that draws only some of them.
    fn row(
        &self,
        index: usize,
        place: Option<(usize, usize)>,
        focus: FocusHandle,
        window: &mut Window,
        cx: &mut App,
    ) -> AnyElement {
        let (entry, depth, submenus) = (&self.entries[index], self.depth, &self.submenus);
        let open = submenus.is_open(depth, index, cx);
        let Some(mut item) = entry.drawn(open) else {
            return menu_separator(cx);
        };
        if let Some((place, of)) = place {
            item = item.with_place(place, of);
        }
        let opens = entry.submenu().map(|_| focus.clone());
        // A row that opens a menu leaves this one open.
        let popover = if let Some(row) = opens.clone() {
            let submenus = submenus.clone();
            item = item.on_select(move |event, window, cx| {
                // A pointer leaves the items of the submenu unlit, so that none looks chosen before
                // it is pointed at.
                let pointed = matches!(event, ClickEvent::Mouse(_));
                submenus.open(depth, index, &row, !pointed, window, cx);
            });
            None
        } else {
            self.popover.clone()
        };
        let row_id = menu_row_id(&self.id, index);
        let around: ElementId = (row_id.clone(), "around").into();
        let row = menu_row(row_id, &item, Role::MenuItem, focus, popover, window, cx);
        if !self.has_submenus {
            return row;
        }
        div()
            .id(around)
            .flex()
            .flex_col()
            .flex_none()
            .on_hover({
                let submenus = submenus.clone();
                let opens = opens.clone();
                move |hovered, window, cx| {
                    submenus.point((depth, index), opens.clone(), *hovered, window, cx);
                }
            })
            .when(opens.is_some(), |around| {
                let submenus = submenus.clone();
                around.on_prepaint(move |bounds, window, _| {
                    // An open submenu goes where its row goes.
                    if submenus.place_row(depth, index, bounds) && open {
                        window.request_animation_frame();
                    }
                })
            })
            .child(row)
            .into_any_element()
    }

    /// What opens a submenu from the surface of this menu and what goes out of one. `stops` are the
    /// rows the keys stop at. Before the surface's own keys, which move the focus on.
    fn keys(&self, surface: Stateful<Div>, stops: Rc<[(usize, FocusHandle)]>) -> Stateful<Div> {
        if self.depth == 0 && !self.has_submenus {
            return surface;
        }
        let (depth, entries, submenus) = (self.depth, self.entries.clone(), self.submenus.clone());
        let pointer = self.submenus.clone();
        let out = self.submenus.clone();
        surface
            .on_mouse_move(move |event, window, cx| pointer.moved(event.position, window, cx))
            .on_action(move |_: &Cancel, window, cx| {
                if !out.leave(depth, window, cx) {
                    cx.propagate();
                }
            })
            .capture_key_down(move |event: &KeyDownEvent, window, cx| {
                let key = &event.keystroke;
                if key.modifiers.modified() {
                    return;
                }
                match along_line_key(&key.key, direction(cx)) {
                    "right" => {
                        let row = stops.iter().find(|(_, focus)| focus.is_focused(window));
                        if let Some((index, focus)) = row
                            && entries[*index].submenu().is_some()
                        {
                            cx.stop_propagation();
                            submenus.open(depth, *index, focus, true, window, cx);
                        }
                    }
                    "left" => {
                        if submenus.leave(depth, window, cx) {
                            cx.stop_propagation();
                        }
                    }
                    "enter" | "space" | "escape" | "tab" => {}
                    // The focus goes to another row.
                    _ => submenus.forget(depth, cx),
                }
            })
    }
}

/// The submenus that are open from `root`, each beside its row: its first item at the row's height,
/// on the side where the text goes on, or on the other where only that has room. Drawn in what
/// holds `root`, which has the keys they leave.
pub fn draw_submenus(root: &MenuLevel, window: &mut Window, cx: &mut App) -> Vec<AnyElement> {
    let t = theme(cx);
    let dir = direction(cx);
    let inset = px(t.space.s1 + t.border.width_thin);
    let margin = px(t.space.s1);
    let mut level = root.clone();
    let mut drawn = Vec::new();
    for index in root.submenus.open_rows(cx) {
        let Some(submenu) = level.submenu(index) else {
            // The app took it away.
            root.submenus.forget(level.depth, cx);
            break;
        };
        let row = root.submenus.row_bounds(level.depth, index);
        level = submenu;
        let room = window.viewport_size().height - margin * 2.0;
        let menu = framed_menu(&level, None, room, window, cx);
        if root.submenus.take_enters(level.depth, cx)
            && let Some(first) = &menu.first
        {
            first.focus(window, cx);
        }
        let placed = Positioner::side(Bounds::new(
            point(row.left(), row.top() - inset),
            size(row.size.width, row.size.height + inset * 2.0),
        ))
        .placement(if dir.is_rtl() {
            Placement::Left
        } else {
            Placement::Right
        })
        .align(Align::Start)
        .margin(margin)
        .occlude()
        .child(menu.frame);
        drawn.push(
            deferred(placed)
                .with_priority(100 + level.depth)
                .into_any_element(),
        );
    }
    drawn
}

/// An open menu in the frame that draws its scrollbar, with the focus kept in it.
struct FramedMenu {
    frame: AnyElement,
    /// The focus of the first item that can be chosen.
    first: Option<FocusHandle>,
}

/// Draws a menu, all of its rows or those in view. `opening` is the focus that a popover gives to
/// the first item that can be chosen.
fn framed_menu(
    level: &MenuLevel,
    opening: Option<&FocusHandle>,
    room: Pixels,
    window: &mut Window,
    cx: &mut App,
) -> FramedMenu {
    let menu = if level.entries.len() >= VIRTUAL_ROWS_FROM {
        long_menu(level, opening, window, cx)
    } else {
        short_menu(level, opening, room, window, cx)
    };
    let trap = focus_handle(&(level.id.clone(), "trap").into(), window, cx);
    let surface = menu.surface.focus_trap((level.id.clone(), "trap"), &trap);
    let (submenus, depth) = (level.submenus.clone(), level.depth);
    FramedMenu {
        // The surface scrolls, so the scrollbar is drawn by a frame that does not.
        frame: div()
            .relative()
            .on_prepaint(move |bounds, _, _| submenus.place_menu(depth, bounds))
            .child(surface)
            .vertical_scrollbar(&menu.scroll)
            .into_any_element(),
        first: menu.first,
    }
}

/// The surface of an open menu of [`VIRTUAL_ROWS_FROM`] entries or more. It is as high as a
/// select's list and draws the entries in view. The keys move between the items that can be
/// chosen, so a stop is not the entry of the same index: there are separators and disabled
/// items between them. `opening` is the focus the popover gives to the first stop.
fn long_menu(
    level: &MenuLevel,
    opening: Option<&FocusHandle>,
    window: &mut Window,
    cx: &mut App,
) -> DrawnMenu {
    let t = theme(cx);
    let inset = t.space.s1 + t.border.width_thin;
    let (id, entries) = (&level.id, &level.entries);
    // The entries that are items, which assistive technology counts, and those of them that are
    // stops.
    let mut items = Vec::new();
    let mut stops = Vec::new();
    for (index, entry) in entries.iter().enumerate() {
        if entry.label().is_some() {
            items.push(index);
            if entry.is_stop() {
                stops.push(index);
            }
        }
    }
    let stops: Rc<[usize]> = stops.into();
    // Made only here, while the menu is open, and kept together: a row that is not drawn has to
    // take the focus too.
    let kept = focus_handles((id.clone(), "stops"), stops.len(), window, cx);
    let focus: Rc<[FocusHandle]> = opening
        .into_iter()
        .chain(kept.iter().skip(opening.iter().len()))
        .cloned()
        .collect();
    let rows = virtual_list((id.clone(), "rows"), window, cx);
    let scroll = list_scroll(
        id,
        stops.first().copied(),
        Some(&rows),
        px(inset),
        window,
        cx,
    );
    let focused = focus.iter().position(|focus| focus.is_focused(window));
    let row = {
        let (level, stops, focus) = (level.clone(), stops.clone(), focus.clone());
        move |index: usize, window: &mut Window, cx: &mut App| {
            let place = items.partition_point(|&item| item < index) + 1;
            let focus = match stops.binary_search(&index) {
                Ok(stop) => focus[stop].clone(),
                // A disabled item takes no focus.
                Err(_) => focus_handle(&menu_row_id(&level.id, index), window, cx),
            };
            level.row(index, Some((place, items.len())), focus, window, cx)
        }
    };
    let kinds = entries.clone();
    let list = VirtualRows::new(&rows, entries.len(), px(t.pointer.list_row_compact), row)
        .kinds(move |index| match &kinds[index] {
            MenuEntry::Item(_) | MenuEntry::Submenu(_) => (0, t.pointer.list_row_compact),
            MenuEntry::Separator => (1, t.space.s1 * 2.0 + t.border.width_thin),
        })
        // The row with the focus takes the keys, wherever the list is scrolled.
        .pinned(focused.map(|stop| stops[stop]));
    let labels = {
        let (entries, stops) = (entries.clone(), stops.clone());
        move |stop: usize| entries[stops[stop]].label().cloned().unwrap_or_default()
    };
    let measured = focus_handle(&(id.clone(), "measured").into(), window, cx);
    // As wide as its widest row, and never wider than the window, where a label is cut short.
    let room = window.viewport_size().width - px(t.space.s3 * 2.0);
    let widest = widest_item(id, entries, &measured, window, cx);
    let width = (widest.ceil() + px(inset * 2.0)).min(room);
    let first = focus.first().cloned();
    let keys = stops.iter().copied().zip(focus.iter().cloned()).collect();
    let surface = menu_surface(
        (id.clone(), "surface").into(),
        Role::Menu,
        level.label.clone(),
        vec![list.into_any_element()],
        Stops::Virtual {
            row: Rc::new(move |stop| stops[stop]),
            focus,
            labels: Rc::new(labels),
            list: rows,
            inset: px(inset),
        },
        Some(scroll.clone()),
        window,
        cx,
    );
    DrawnMenu {
        surface: level.keys(surface, keys).max_h(list_height(t)).w(width),
        scroll,
        first,
    }
}

/// The id of the row at `index` of a menu whose rows are all drawn, under which its focus is
/// kept.
fn menu_row_id(id: &ElementId, index: usize) -> ElementId {
    (id.clone(), index.to_string()).into()
}

/// An open menu before it is placed.
pub struct DrawnMenu {
    /// It scrolls, so its scrollbar is drawn by a frame around it that does not.
    pub surface: Stateful<Div>,
    pub scroll: ScrollHandle,
    /// The focus of the first item that can be chosen.
    pub first: Option<FocusHandle>,
}

/// The surface of an open menu with all of its rows drawn, which scrolls where it would be higher
/// than `room`. `opening` is the focus that a popover gives to the first item that can be chosen.
pub fn short_menu(
    level: &MenuLevel,
    opening: Option<&FocusHandle>,
    room: Pixels,
    window: &mut Window,
    cx: &mut App,
) -> DrawnMenu {
    let id = &level.id;
    let mut stops: Vec<(usize, FocusHandle, SharedString)> = Vec::new();
    let rows = level
        .entries
        .iter()
        .enumerate()
        .map(|(index, entry)| {
            let focus = opening
                .cloned()
                .filter(|_| entry.is_stop() && stops.is_empty())
                .unwrap_or_else(|| focus_handle(&menu_row_id(id, index), window, cx));
            if entry.is_stop() {
                stops.push((
                    index,
                    focus.clone(),
                    entry.label().cloned().unwrap_or_default(),
                ));
            }
            level.row(index, None, focus, window, cx)
        })
        .collect();
    let first = stops.first().map(|(_, focus, _)| focus.clone());
    let keys = stops
        .iter()
        .map(|(index, focus, _)| (*index, focus.clone()))
        .collect();
    let scroll = window
        .use_keyed_state((id.clone(), "scroll"), cx, |_, _| ScrollHandle::new())
        .read(cx)
        .clone();
    let surface = menu_surface(
        (id.clone(), "surface").into(),
        Role::Menu,
        level.label.clone(),
        rows,
        Stops::Drawn(stops),
        Some(scroll.clone()),
        window,
        cx,
    );
    DrawnMenu {
        surface: level.keys(surface, keys).max_h(room.max(px(0.0))),
        scroll,
        first,
    }
}

impl Menu {
    fn draw(self, window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let dir = direction(cx);
        let id = self.id.clone();
        let label = self.label.clone();
        // Only allocate the single opening FocusHandle while closed so large menus don't create
        // N focus handles on every closed frame.
        let first_enabled = self.entries.iter().position(MenuEntry::is_stop);
        let opening = first_enabled.map(|index| focus_handle(&menu_row_id(&id, index), window, cx));
        let opening_row = opening.clone();
        // The popover builds its content whenever it draws, so the entries are shared with it.
        let entries = Rc::new(self.entries);
        AnchoredPopover::new(self.id)
            .mouse_button(match self.trigger_mode {
                MenuTriggerMode::Press => MouseButton::Left,
                MenuTriggerMode::Context => MouseButton::Right,
            })
            // This names the corner of the menu that meets the trigger: under it, at its
            // start or its end.
            .anchor(match (self.align, dir) {
                (MenuAlign::Start, Direction::Ltr) | (MenuAlign::End, Direction::Rtl) => {
                    Anchor::TopLeft
                }
                (MenuAlign::Start, Direction::Rtl) | (MenuAlign::End, Direction::Ltr) => {
                    Anchor::TopRight
                }
            })
            .offset(px(t.space.s1))
            .default_open(self.default_open)
            .when_some(opening, |popover, focus| popover.track_focus(&focus))
            .trigger(MenuTrigger {
                id: (id.clone(), "trigger").into(),
                label: self.label,
                element: self.trigger,
                open: false,
            })
            .content(move |popover, window, cx| {
                let (label, held) = (label.clone(), Some(cx.entity()));
                let level = MenuLevel::new(&id, label, entries.clone(), held, window, cx);
                // A press in a submenu is not one outside the menu.
                popover.also_holds({
                    let submenus = level.submenus.clone();
                    move |point, cx| submenus.hold(point, cx)
                });
                // A menu longer than the window scrolls: what the window has no room for could
                // not be reached.
                let room = window.viewport_size().height - px(theme(cx).space.s3 * 2.0);
                let menu = framed_menu(&level, opening_row.as_ref(), room, window, cx);
                div()
                    .child(menu.frame)
                    .children(draw_submenus(&level, window, cx))
            })
    }
}

impl Styled for Menu {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Menu {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

/// Rolling typeahead buffer for menus, selects, and time pickers.
#[derive(Default)]
struct Typeahead {
    buffer: String,
    at: Option<Instant>,
}

const TYPEAHEAD_TIMEOUT: Duration = Duration::from_millis(500);

/// Finds the next stop matching `typed` (case-insensitive prefix) in `labels`, starting after
/// `current` for single-character cycling or from `0` for multi-character prefixes.
fn typeahead_match(labels: &[&str], current: Option<usize>, typed: &str) -> Option<usize> {
    if labels.is_empty() || typed.is_empty() {
        return None;
    }
    let prefix = typed.to_lowercase();
    let start = if prefix.chars().count() == 1 {
        current.map_or(0, |index| (index + 1) % labels.len())
    } else {
        0
    };
    (0..labels.len())
        .map(|offset| (start + offset) % labels.len())
        .find(|&index| labels[index].to_lowercase().starts_with(&prefix))
}

/// The rows of a menu or of a list that the keys move between.
enum Stops {
    /// Every row is drawn: each stop with its place among the children, its focus and its label.
    Drawn(Vec<(usize, FocusHandle, SharedString)>),
    /// Only the rows in view are drawn: the keys and a search by typing work on the options,
    /// and reach a row that is not drawn.
    Virtual {
        /// The row a stop is, among all of them.
        row: Rc<dyn Fn(usize) -> usize>,
        focus: Rc<[FocusHandle]>,
        labels: Rc<dyn Fn(usize) -> SharedString>,
        list: VirtualList,
        /// The room between the edge of the surface and its rows.
        inset: Pixels,
    },
}

impl Stops {
    fn len(&self) -> usize {
        match self {
            Self::Drawn(stops) => stops.len(),
            Self::Virtual { focus, .. } => focus.len(),
        }
    }

    fn focus(&self, stop: usize) -> &FocusHandle {
        match self {
            Self::Drawn(stops) => &stops[stop].1,
            Self::Virtual { focus, .. } => &focus[stop],
        }
    }

    fn label(&self, stop: usize) -> SharedString {
        match self {
            Self::Drawn(stops) => stops[stop].2.clone(),
            Self::Virtual { labels, .. } => labels(stop),
        }
    }

    fn current(&self, window: &Window) -> Option<usize> {
        (0..self.len()).find(|&stop| self.focus(stop).is_focused(window))
    }

    /// Moves the focus to a stop, scrolled into view.
    fn go(&self, stop: usize, scroll: Option<&ScrollHandle>, window: &mut Window, cx: &mut App) {
        if let Some(scroll) = scroll {
            match self {
                Self::Drawn(stops) => scroll.scroll_to_item(stops[stop].0),
                Self::Virtual {
                    row, list, inset, ..
                } => list.reveal(row(stop), scroll, *inset),
            }
        }
        self.focus(stop).focus(window, cx);
    }
}

/// The surface of a menu and of a select's list. The arrow keys move between the rows that
/// can be chosen, Home and End go to the first and the last, and typing jumps to the matching
/// row. `stops` are those rows.
#[expect(
    clippy::too_many_arguments,
    reason = "shared by Menu and Select; a config struct would only repeat these parameters"
)]
fn menu_surface(
    id: ElementId,
    role: Role,
    label: SharedString,
    rows: Vec<AnyElement>,
    stops: Stops,
    scroll: Option<ScrollHandle>,
    window: &mut Window,
    cx: &mut App,
) -> Stateful<Div> {
    let t = theme(cx);
    let c = palette(cx);
    let typeahead = window
        .use_keyed_state((id.clone(), "typeahead"), cx, |_, _| {
            Rc::new(RefCell::new(Typeahead::default()))
        })
        .read(cx)
        .clone();
    let surface = div()
        .id(id)
        .role(role)
        .aria_label(label)
        .flex()
        .flex_col()
        // Four times `space.12`: the least a menu is wide. Beyond that it is as wide as its
        // longest row.
        .min_w(px(t.space.s12 * 4.0))
        .p(px(t.space.s1))
        .rounded(px(t.radius.md))
        .border(px(t.border.width_thin))
        .border_color(color(c.menu_border))
        .bg(color(c.menu_background))
        .shadow(shadow(t.shadow.raised))
        .children(rows);
    let surface = match &scroll {
        Some(scroll) => surface.overflow_y_scroll().track_scroll(scroll),
        None => surface,
    };
    surface.on_key_down(move |event: &KeyDownEvent, window, cx| {
        let modifiers = &event.keystroke.modifiers;
        if modifiers.control || modifiers.alt || modifiers.platform || modifiers.function {
            return;
        }
        let current = stops.current(window);
        if !modifiers.shift {
            let step = match event.keystroke.key.as_str() {
                "down" => Some(Step::Next),
                "up" => Some(Step::Previous),
                "home" => Some(Step::First),
                "end" => Some(Step::Last),
                _ => None,
            };
            if let Some(step) = step {
                let Some(next) = move_index(current, stops.len(), step) else {
                    return;
                };
                cx.stop_propagation();
                stops.go(next, scroll.as_ref(), window, cx);
                return;
            }
        }
        // Single printable character typeahead (for example, typing the hour in TimePicker).
        let typed = event
            .keystroke
            .key_char
            .as_deref()
            .unwrap_or(event.keystroke.key.as_str());
        let mut chars = typed.chars();
        let Some(ch) = chars.next() else {
            return;
        };
        if chars.next().is_some() || ch.is_control() {
            return;
        }
        let now = Instant::now();
        let mut state = typeahead.borrow_mut();
        if state
            .at
            .is_none_or(|at| now.saturating_duration_since(at) > TYPEAHEAD_TIMEOUT)
        {
            state.buffer.clear();
        }
        // Leave leading Space to activate the focused option rather than starting typeahead.
        if ch == ' ' && state.buffer.is_empty() {
            return;
        }
        state.buffer.push(ch);
        state.at = Some(now);
        let labels: Vec<SharedString> = (0..stops.len()).map(|stop| stops.label(stop)).collect();
        let labels: Vec<&str> = labels.iter().map(AsRef::as_ref).collect();
        let matched = typeahead_match(&labels, current, &state.buffer).or_else(|| {
            // If extending the prefix found nothing, restart from this character alone.
            if state.buffer.chars().count() > 1 {
                state.buffer.clear();
                state.buffer.push(ch);
                typeahead_match(&labels, current, &state.buffer)
            } else {
                None
            }
        });
        if let Some(next) = matched {
            cx.stop_propagation();
            stops.go(next, scroll.as_ref(), window, cx);
        }
    })
}

// ---------------------------------------------------------------- select

/// One choice of a [`Select`]: the value it stands for, and what it shows.
#[derive(Debug, Clone)]
pub struct SelectOption {
    pub(crate) value: SharedString,
    pub(crate) label: SharedString,
    pub(crate) description: Option<SharedString>,
    pub(crate) disabled: bool,
    pub(crate) group: Option<SharedString>,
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

    /// A line under the label, in the list.
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// Shows the option without letting it be chosen: a press does nothing, and the keys pass
    /// over it.
    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// The name this option and those of the same group are listed under, together, where the
    /// first of them is given.
    pub fn group(mut self, group: impl Into<SharedString>) -> Self {
        self.group = Some(group.into());
        self
    }
}

impl crate::base::SelectOptionBaseExt for SelectOption {
    fn option_value(&self) -> &SharedString {
        &self.value
    }

    fn option_label(&self) -> &SharedString {
        &self.label
    }

    fn option_description(&self) -> Option<&SharedString> {
        self.description.as_ref()
    }

    fn option_group(&self) -> Option<&SharedString> {
        self.group.as_ref()
    }

    fn option_disabled(&self) -> bool {
        self.disabled
    }
}

/// How many rows a select's list, or a long menu, shows before it scrolls.
const LIST_ROWS: f32 = 8.0;

/// The height of a surface that shows [`LIST_ROWS`] rows.
fn list_height(t: &tokens::Theme) -> Pixels {
    px(t.pointer.list_row_compact * LIST_ROWS + (t.space.s1 + t.border.width_thin) * 2.0)
}

/// A field for choosing one option from a list too long to show at once. Closed, it looks like
/// a text field: the same label, box, description and error. Pressed, it opens the options
/// under it, as wide as the field, on the surface and with the rows of a menu; the chosen one
/// has a check mark. Choosing one calls `on_change` and closes the list; Escape or a press
/// outside closes it too.
///
/// With `.multiple(true)`, any number of options can be chosen: choosing one adds it to
/// `.values` or takes it away, calls `on_values_change` with them all, in the options' order,
/// and leaves the list open. The list says that several can be chosen, and the field shows the
/// chosen labels joined by commas.
///
/// Options with the same [`group`](SelectOption::group) are listed together under its name, and
/// a [`disabled`](SelectOption::disabled) one is shown and cannot be chosen. With
/// `.clearable(true)` a control in the field takes the choice away.
///
/// GPUI Component's popover holds the list, as it holds a menu: it places it, moves the focus
/// into it, closes it and gives the focus back.
#[derive(IntoElement)]
pub struct Select {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    options: Vec<SelectOption>,
    value: Option<SharedString>,
    placeholder: Option<SharedString>,
    description: Option<SharedString>,
    error: Option<SharedString>,
    disabled: bool,
    on_change: Option<ValueHandler>,
    multiple: bool,
    values: Vec<SharedString>,
    on_values_change: Option<ValuesHandler>,
    clearable: bool,
    on_clear: Option<ClearHandler>,
    default_open: bool,
    /// The icon at the end of the field: a time picker's is a clock.
    field_icon: tokens::Icon,
    field_size: ControlSize,
}

type ValuesHandler = Rc<dyn Fn(&Vec<SharedString>, &mut Window, &mut App)>;

/// `values` with `value` added, or taken away if it is there, in the options' order: the order a
/// select of several reports, whatever order they were chosen in.
fn toggled_values(
    options: &[SelectOption],
    values: &[SharedString],
    value: &SharedString,
) -> Vec<SharedString> {
    let had = values.contains(value);
    options
        .iter()
        .map(|option| option.option_value())
        .filter(|option| {
            if *option == value {
                !had
            } else {
                values.contains(option)
            }
        })
        .cloned()
        .collect()
}

impl Select {
    /// The label is drawn above the field and names it for assistive technology.
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        options: impl IntoIterator<Item = SelectOption>,
    ) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            label: label.into(),
            options: options.into_iter().collect(),
            value: None,
            placeholder: None,
            description: None,
            error: None,
            disabled: false,
            on_change: None,
            multiple: false,
            values: Vec::new(),
            on_values_change: None,
            clearable: false,
            on_clear: None,
            default_open: false,
            field_icon: tokens::Icon::ChevronsUpDown,
            field_size: ControlSize::Md,
        }
    }

    /// Lets the person choose any number of options, reported by `on_values_change`.
    pub const fn multiple(mut self, multiple: bool) -> Self {
        self.multiple = multiple;
        self
    }

    /// The values of the chosen options of a select with `.multiple(true)`.
    pub fn values(mut self, values: impl IntoIterator<Item = impl Into<SharedString>>) -> Self {
        self.values = values.into_iter().map(Into::into).collect();
        self
    }

    /// Called with the values of the chosen options of a select with `.multiple(true)`, in the
    /// options' order, each time one is chosen or unchosen. Takes a reference, like the handlers
    /// of GPUI Component, so `cx.listener` fits.
    pub fn on_values_change(
        mut self,
        handler: impl Fn(&Vec<SharedString>, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_values_change = Some(Rc::new(handler));
        self
    }

    /// The value of the chosen option. Nothing is chosen unless this is set.
    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = Some(value.into());
        self
    }

    /// Shown in the field while nothing is chosen.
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

    /// Called with the value of the option that was chosen. The select does not choose by
    /// itself: the handler decides. Takes a reference, like the handlers of GPUI Component, so
    /// `cx.listener` fits.
    pub fn on_change(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }

    /// Shows a control in the field that takes the choice away, while there is one. It calls
    /// [`on_clear`](Self::on_clear).
    pub const fn clearable(mut self, clearable: bool) -> Self {
        self.clearable = clearable;
        self
    }

    /// Called when the person takes the choice away with the control of `.clearable(true)`,
    /// after `on_values_change` with no values in a select of several. The handler decides, so
    /// it is the one that stops giving a value. Takes a reference, so `cx.listener` fits.
    pub fn on_clear(mut self, handler: impl Fn(&(), &mut Window, &mut App) + 'static) -> Self {
        self.on_clear = Some(Rc::new(handler));
        self
    }

    /// Whether the list is open when the select first appears, for a screenshot of the
    /// design preview. After that it opens and closes itself.
    pub(crate) const fn default_open(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }
}

impl crate::base::SelectBaseExt for Select {
    fn field_icon(mut self, icon: tokens::Icon) -> Self {
        self.field_icon = icon;
        self
    }

    fn field_size(mut self, size: ControlSize) -> Self {
        self.field_size = size;
        self
    }
}

/// The box of a select, which opens its list. The popover tells it through `Selectable` whether
/// the list is open, which it tells assistive technology.
#[derive(IntoElement)]
struct SelectField {
    id: ElementId,
    focus: FocusHandle,
    label: SharedString,
    shown: Option<SharedString>,
    placeholder: Option<SharedString>,
    note: Option<SharedString>,
    invalid: bool,
    disabled: bool,
    open: bool,
    /// Where the box was last drawn as wide, which is how wide the list is.
    width: Rc<Cell<Pixels>>,
    icon: tokens::Icon,
    size: ControlSize,
    /// Whether the control that takes the choice away is over its end.
    clearable: bool,
}

impl Selectable for SelectField {
    fn selected(mut self, selected: bool) -> Self {
        self.open = selected;
        self
    }

    fn is_selected(&self) -> bool {
        self.open
    }
}

impl RenderOnce for SelectField {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let radius = px(t.radius.md);
        let focus = self.focus;
        let focused = !self.disabled && focus.is_focused(window);
        let placeholder = self.placeholder;
        let (text, text_color) = match self.shown.clone() {
            Some(shown) => (shown, c.field_text),
            None => (placeholder.clone().unwrap_or_default(), c.field_placeholder),
        };
        let frame = field_frame(self.invalid, self.disabled, focused, radius, window, cx)
            .id(self.id)
            // A combo box that opens a list, and says whether it is open.
            .role(Role::ComboBox)
            .aria_label(self.label)
            .aria_expanded(self.open)
            .when_some(self.shown, |frame, shown| frame.aria_value(shown))
            .when_some(placeholder, |frame, placeholder| {
                frame.aria_placeholder(placeholder)
            })
            .when_some(self.note, |frame, note| frame.aria_description(note))
            .when(!self.disabled, |frame| {
                // Take focus on mouse press before the list opens so Popover restores focus back
                // to the field when the list closes, matching DateField and web Select.
                frame.track_focus(&focus.tab_index(0).tab_stop(true))
            })
            .items_center()
            .gap(px(t.space.s2))
            .h(self.size.height(t))
            // As far from the edge as the text of a text field is.
            .px(px(t.space.s3))
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .truncate()
                    .typography(t.typography.body)
                    .text_color(color(text_color))
                    .child(text),
            )
            .when(self.clearable, |frame| frame.child(clear_room(t)))
            .child(
                icon(self.icon)
                    .icon_size(IconSize::Sm)
                    .text_color(color(c.field_placeholder)),
            );
        let (width, open) = (self.width, self.open);
        field_outline(
            self.invalid,
            radius,
            t,
            c,
            a11y_flags(
                frame,
                NodeFlags {
                    disabled: self.disabled,
                    invalid: self.invalid,
                    has_popup: Some(accesskit::HasPopup::Listbox),
                    ..NodeFlags::default()
                },
            ),
        )
        .w_full()
        .on_prepaint(move |bounds, window, _| {
            // The list was built before the box was laid out. When the box has changed
            // width since, as on the first frame, build it again.
            if width.replace(bounds.size.width) != bounds.size.width && open {
                window.request_animation_frame();
            }
        })
    }
}

/// Where a list is scrolled to, kept while it is open.
struct ListScroll {
    handle: ScrollHandle,
    /// Whether the list has been scrolled to the row it opens on.
    placed: bool,
}

/// The scroll of the open list of `id`, which starts with the row at `opening` in view. `rows`
/// are those of a long list.
fn list_scroll(
    id: &ElementId,
    opening: Option<usize>,
    rows: Option<&VirtualList>,
    inset: Pixels,
    window: &mut Window,
    cx: &mut App,
) -> ScrollHandle {
    let scroll = window.use_keyed_state((id.clone(), "scroll"), cx, |_, _| ListScroll {
        handle: ScrollHandle::new(),
        placed: false,
    });
    scroll.update(cx, |scroll, _| {
        if !scroll.placed {
            // GPUI scrolls to a row against the list's bounds, which it only knows once the
            // list has been laid out; until then, wait a frame.
            if scroll.handle.bounds().size.height > Pixels::ZERO {
                scroll.placed = true;
                match (opening, rows) {
                    (Some(opening), Some(rows)) => rows.reveal(opening, &scroll.handle, inset),
                    (Some(opening), None) => scroll.handle.scroll_to_item(opening),
                    (None, _) => {}
                }
            } else {
                window.request_animation_frame();
            }
        }
        scroll.handle.clone()
    })
}

/// How wide the box of the field `id` was last drawn, which is how wide its list is.
pub fn field_width(id: &ElementId, window: &mut Window, cx: &mut App) -> Rc<Cell<Pixels>> {
    window
        .use_keyed_state((id.clone(), "width"), cx, |_, _| {
            Rc::new(Cell::new(Pixels::ZERO))
        })
        .read(cx)
        .clone()
}

/// The options of a [`Select`] or a [`NativeSelect`](crate::NativeSelect), in a popover under the
/// box that opens them.
pub struct OptionList {
    pub id: ElementId,
    pub label: SharedString,
    /// In the order they are listed: those of a group together.
    pub options: Vec<SelectOption>,
    /// The places of the chosen ones.
    pub picked: Vec<usize>,
    pub values: Vec<SharedString>,
    pub multiple: bool,
    pub on_change: Option<ValueHandler>,
    pub on_values_change: Option<ValuesHandler>,
    pub default_open: bool,
    /// From [`field_width`]: the box says it as it is drawn.
    pub width: Rc<Cell<Pixels>>,
}

impl OptionList {
    /// `field` opens the list. It has the focus while the list is closed, and is told whether
    /// the list is open through `Selectable`.
    pub fn under(
        self,
        field: impl Selectable + IntoElement + 'static,
        window: &mut Window,
        cx: &mut App,
    ) -> AnyElement {
        let t = theme(cx);
        let dir = direction(cx);
        // The rows' focus handles are made here, outside the list, so the popover can
        // give the focus to the chosen row as the list opens. A long list draws only the
        // rows in view (`virtual_rows`), so its handles are kept together, not each under
        // the id of a row that may not be drawn.
        let count = self.options.len();
        let long = count >= VIRTUAL_ROWS_FROM;
        let handles: Rc<[FocusHandle]> = if long {
            focus_handles((self.id.clone(), "rows"), count, window, cx)
        } else {
            (0..count)
                .map(|index| {
                    let id: ElementId = (self.id.clone(), index.to_string()).into();
                    focus_handle(&id, window, cx)
                })
                .collect()
        };
        // The options that can be chosen, by their places: the keys pass over the others.
        let stops: Rc<[usize]> = (0..count)
            .filter(|&index| !self.options[index].option_disabled())
            .collect();
        let chosen = self.picked.first().copied();
        let opening = chosen
            .filter(|index| stops.contains(index))
            .or_else(|| stops.first().copied())
            .map(|index| handles[index].clone());
        let (id, label, on_change) = (self.id.clone(), self.label.clone(), self.on_change);
        let (values, on_values_change) = (Rc::new(self.values), self.on_values_change);
        let options = Rc::new(self.options);
        let picked = Rc::new(self.picked);
        let (multiple, width) = (self.multiple, self.width);
        AnchoredPopover::new(self.id.clone())
            .anchor(match dir {
                Direction::Ltr => Anchor::TopLeft,
                Direction::Rtl => Anchor::TopRight,
            })
            .offset(px(t.space.s1))
            .default_open(self.default_open)
            // The box fills the width of the field, and the list is anchored to it.
            .trigger_style(StyleRefinement::default().w_full())
            .when_some(opening, |popover, focus| popover.track_focus(&focus))
            .trigger(field)
            .content(move |_, window, cx| {
                let popover = cx.entity();
                let inset = t.space.s1 + t.border.width_thin;
                let rows = long.then(|| virtual_list((id.clone(), "virtual"), window, cx));
                let lines = ListLines::new(options.iter().map(|option| option.option_group()));
                let opening = chosen.map(|index| lines.line_of(index));
                let scroll = list_scroll(&id, opening, rows.as_ref(), px(inset), window, cx);
                let row = {
                    let (id, options, handles) = (id.clone(), options.clone(), handles.clone());
                    let (values, picked) = (values.clone(), picked.clone());
                    let lines = lines.clone();
                    let (on_change, on_values_change) =
                        (on_change.clone(), on_values_change.clone());
                    move |line: usize, window: &mut Window, cx: &mut App| {
                        let index = match lines.get(line) {
                            ListLine::Option(index) => *index,
                            ListLine::Group(name) => {
                                return group_line(&id, line, name.as_ref(), t, palette(cx), dir);
                            }
                        };
                        let option = &options[index];
                        let on_change = on_change.clone();
                        let on_values_change = on_values_change.clone();
                        let (options, values) = (options.clone(), values.clone());
                        let value = option.option_value().clone();
                        let item = MenuItem::new(option.option_label().clone())
                            .with_description(option.option_description().cloned())
                            .selected(picked.contains(&index))
                            .disabled(option.option_disabled())
                            .on_select(move |_, window, cx| {
                                if multiple {
                                    if let Some(on_values_change) = &on_values_change {
                                        let next = toggled_values(&options, &values, &value);
                                        on_values_change(&next, window, cx);
                                    }
                                } else if let Some(on_change) = &on_change {
                                    on_change(&value, window, cx);
                                }
                            });
                        // A row that is not drawn cannot be counted: each says its place.
                        let item = if long {
                            item.with_place(index + 1, count)
                        } else {
                            item
                        };
                        menu_row(
                            (id.clone(), index.to_string()).into(),
                            &item,
                            Role::ListBoxOption,
                            handles[index].clone(),
                            // Several are chosen one after another, so the list stays open.
                            (!multiple).then(|| popover.clone()),
                            window,
                            cx,
                        )
                    }
                };
                let (list, stops) = if let Some(rows) = rows {
                    let (kinds, kind_lines) = (options.clone(), lines.clone());
                    let labels = options.clone();
                    // The row with the focus takes the keys, wherever the list is scrolled.
                    let focused = handles
                        .iter()
                        .position(|focus| focus.is_focused(window))
                        .map(|index| lines.line_of(index));
                    let estimate = px(t.pointer.list_row_compact);
                    let list = VirtualRows::new(&rows, lines.count(), estimate, row)
                        // A row is one line or, with a description, two, or a group's name.
                        .kinds(move |line| {
                            let described =
                                |index: usize| kinds[index].option_description().is_some();
                            kind_lines.kind(line, described, t)
                        })
                        .pinned(focused);
                    let (places, named) = (stops.clone(), stops.clone());
                    let stops = Stops::Virtual {
                        row: Rc::new(move |stop| lines.line_of(places[stop])),
                        focus: stops.iter().map(|&index| handles[index].clone()).collect(),
                        labels: Rc::new(move |stop| labels[named[stop]].option_label().clone()),
                        list: rows,
                        inset: px(inset),
                    };
                    (vec![list.into_any_element()], stops)
                } else {
                    let list = (0..lines.count())
                        .map(|line| row(line, window, cx))
                        .collect();
                    let stops = stops
                        .iter()
                        .map(|&index| {
                            let label = options[index].option_label().clone();
                            (lines.line_of(index), handles[index].clone(), label)
                        })
                        .collect();
                    (list, Stops::Drawn(stops))
                };
                let width = width.get();
                let trap = focus_handle(&(id.clone(), "trap").into(), window, cx);
                let list = menu_surface(
                    (id.clone(), "list").into(),
                    Role::ListBox,
                    label.clone(),
                    list,
                    stops,
                    Some(scroll.clone()),
                    window,
                    cx,
                )
                .max_h(list_height(t))
                // As wide as the field, once the field has been laid out.
                .when(width > Pixels::ZERO, |list| list.min_w(width).w(width))
                .focus_trap((id, "trap"), &trap);
                // The list shows only so many rows, and a row cut off at its edge is the one
                // hint that there are more. The scrollbar says how many and where it is.
                div()
                    .relative()
                    .child(a11y_flags(
                        list,
                        NodeFlags {
                            multiselectable: multiple,
                            ..NodeFlags::default()
                        },
                    ))
                    .vertical_scrollbar(&scroll)
            })
            .into_any_element()
    }
}

impl Select {
    fn draw(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement + Styled {
        let t = theme(cx);
        let c = palette(cx);
        let multiple = self.multiple;
        sort_by_group(&mut self.options, |option| option.option_group().cloned());
        // Every chosen option, by its place in the list.
        let picked: Vec<usize> = self
            .options
            .iter()
            .enumerate()
            .filter(|(_, option)| {
                if multiple {
                    self.values.contains(option.option_value())
                } else {
                    self.value.as_ref() == Some(option.option_value())
                }
            })
            .map(|(index, _)| index)
            .collect();
        // In the options' order, as the web's field shows them.
        let shown = (!picked.is_empty()).then(|| {
            SharedString::from(
                picked
                    .iter()
                    .map(|&index| self.options[index].option_label().as_ref())
                    .collect::<Vec<_>>()
                    .join(", "),
            )
        });
        let width = field_width(&self.id, window, cx);
        let note_id: ElementId = (self.id.clone(), "note").into();
        let field_id: ElementId = (self.id.clone(), "field").into();
        // Kept here, where the control over the field can give it the focus too.
        let focus = focus_handle(&field_id, window, cx);
        // A value that names none of the options is a choice too, which can be taken away.
        let has_choice = !picked.is_empty() || (!multiple && self.value.is_some());
        let clear = (self.clearable && !self.disabled && has_choice).then(|| {
            let (on_values_change, on_clear) = (self.on_values_change.clone(), self.on_clear);
            let empty = move |window: &mut Window, cx: &mut App| {
                if multiple && let Some(on_values_change) = &on_values_change {
                    on_values_change(&Vec::new(), window, cx);
                }
                if let Some(on_clear) = &on_clear {
                    on_clear(&(), window, cx);
                }
            };
            field_clear(&self.id, &self.label, &focus, empty, window, cx)
        });
        let field = SelectField {
            id: field_id,
            focus,
            label: self.label.clone(),
            shown,
            placeholder: self.placeholder,
            note: self.error.clone().or_else(|| self.description.clone()),
            invalid: self.error.is_some(),
            disabled: self.disabled,
            open: false,
            width: width.clone(),
            icon: self.field_icon,
            size: self.field_size,
            clearable: clear.is_some(),
        };
        let control = if self.disabled {
            field.into_any_element()
        } else {
            OptionList {
                id: self.id,
                label: self.label.clone(),
                options: self.options,
                picked,
                values: self.values,
                multiple,
                on_change: self.on_change,
                on_values_change: self.on_values_change,
                default_open: self.default_open,
                width,
            }
            .under(field, window, cx)
        };
        div()
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .w_full()
            .child(field_label(self.label, self.disabled, t, c))
            .child(with_clear(control, clear, t, direction(cx)))
            .children(field_note(note_id, self.error, self.description, t, c))
    }
}

impl Styled for Select {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Select {
    fn render(mut self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let style = std::mem::take(&mut self.style);
        let mut root = self.draw(window, cx);
        root.style().refine(&style);
        root
    }
}

// ---------------------------------------------------------------- dialog

/// A window that interrupts the view for a confirmation or a short task. It does not close
/// itself: `open` decides, and `on_close` says when Escape or a press outside asks for it.
/// Add the body as children.
///
/// GPUI Base's unstyled dialog holds it: it keeps the focus inside, answers Escape and the
/// press on the scrim, and draws over the rest of the window.
#[derive(IntoElement)]
pub struct Dialog {
    style: StyleRefinement,
    drawer_side: Option<crate::drawer::DrawerSide>,
    close_label: Option<SharedString>,
    id: ElementId,
    title: SharedString,
    description: Option<SharedString>,
    open: bool,
    dismissible: bool,
    dismiss_on_press_outside: bool,
    on_close: Option<CloseHandler>,
    body: Vec<AnyElement>,
    actions: Vec<AnyElement>,
}

impl Dialog {
    pub fn new(id: impl Into<ElementId>, title: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            drawer_side: None,
            close_label: None,
            id: id.into(),
            title: title.into(),
            description: None,
            open: false,
            dismissible: true,
            dismiss_on_press_outside: true,
            on_close: None,
            body: Vec::new(),
            actions: Vec::new(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    /// A button at the end of the dialog. Add the main action last.
    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.actions.push(action.into_any_element());
        self
    }

    /// Whether Escape and a press on the scrim ask to close. Turn it off for a question that
    /// must be answered.
    pub const fn dismissible(mut self, dismissible: bool) -> Self {
        self.dismissible = dismissible;
        self
    }

    /// Whether a press on the scrim asks to close, while the dialog is `dismissible`. Turn it off
    /// for a form that a stray press should not lose: Escape still asks.
    pub const fn dismiss_on_press_outside(mut self, dismiss: bool) -> Self {
        self.dismiss_on_press_outside = dismiss;
        self
    }

    /// Called when Escape or a press on the scrim asks to close the dialog.
    pub fn on_close(mut self, handler: impl Fn(&(), &mut Window, &mut App) + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for Dialog {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.body.extend(elements);
    }
}

impl Dialog {
    /// What the component draws. The app's style goes on the surface before the entrance wraps
    /// it, since an animated element takes no style.
    fn draw(self, window: &mut Window, cx: &mut App) -> AnyElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let open = self.open;
        let handle = modal_focus(&self.id, open, window, cx);
        if !open {
            return closed();
        }

        let side = self.drawer_side;
        let margin = if side.is_some() {
            Pixels::ZERO
        } else {
            px(t.space.s4)
        };
        let close_label = self
            .close_label
            .unwrap_or_else(|| crate::labels::labels(cx).close);
        let close_handler = self.on_close.clone();
        let scrolls = side.is_some() || self.description.is_some() || !self.body.is_empty();
        let scroll = window
            .use_keyed_state((self.id.clone(), "body"), cx, |_, _| ScrollHandle::new())
            .read(cx)
            .clone();
        // The scrollbar lies in the dialog's padding, clear of the body: the frame that holds it
        // reaches this far into the padding, and the body inside is given the same room back.
        let gutter = px(t.space.s4);
        let body = scrolls.then(|| {
            div()
                .relative()
                .flex()
                .flex_col()
                .min_h_0()
                .mr(-gutter)
                .when(side.is_some(), |body| body.flex_1())
                .child(
                    div()
                        .id((self.id.clone(), "content"))
                        .flex()
                        .flex_col()
                        .gap(px(t.space.s4))
                        .min_h_0()
                        .pr(gutter)
                        .when(side.is_some(), |body| body.flex_1())
                        .overflow_y_scroll()
                        .track_scroll(&scroll)
                        .children(self.description.map(|description| {
                            div()
                                .id((self.id.clone(), "description"))
                                .role(Role::Label)
                                .aria_label(description.clone())
                                .aria_value(description.clone())
                                .child(description)
                        }))
                        .children(self.body),
                )
                .vertical_scrollbar(&scroll)
        });
        let close = (side.is_some() && self.dismissible).then(|| {
            crate::icon_button((self.id.clone(), "close"), tokens::Icon::X, close_label)
                .variant(crate::ButtonVariant::Ghost)
                .control_size(ControlSize::Md)
                .on_click(move |_, window, cx| {
                    if let Some(handler) = &close_handler {
                        handler(&(), window, cx);
                    }
                })
        });
        let mut popup = div()
            .id((self.id.clone(), "popup"))
            .occlude()
            .flex()
            .flex_col()
            .text_start_in(dir)
            .gap(px(t.space.s4))
            .w_full()
            .max_w(px(t.pointer.dialog))
            // The title and the actions stay; what is between them scrolls.
            .max_h((window.viewport_size().height - margin * 2.0).max(Pixels::ZERO))
            .p(px(t.space.s6))
            .rounded(px(if side.is_some() { 0.0 } else { t.radius.lg }))
            .when(side.is_some(), |popup| popup.h_full())
            .border(px(t.border.width_thin))
            .border_color(color(c.dialog_border))
            .bg(color(c.dialog_background))
            .text_color(color(c.dialog_text))
            .typography(t.typography.body)
            .child(
                div()
                    .flex_none()
                    .typography(t.typography.title)
                    .text_color(color(c.dialog_title))
                    .when(side.is_some(), |title| {
                        title
                            .flex()
                            .flex_row_in(dir)
                            .items_center()
                            .justify_between()
                            .gap(px(t.space.s2))
                    })
                    .child(
                        div()
                            .id((self.id.clone(), "title"))
                            .when(side.is_some(), |title| title.flex_1().min_w_0())
                            .role(Role::Heading)
                            .aria_level(2)
                            .aria_label(self.title.clone())
                            .aria_value(self.title.clone())
                            .child(self.title.clone()),
                    )
                    .children(close),
            )
            .children(body)
            .when(!self.actions.is_empty(), |popup| {
                popup.child(
                    div()
                        .flex()
                        .flex_row_in(dir)
                        .flex_none()
                        .justify_end()
                        .gap(px(t.space.s2))
                        .children(self.actions),
                )
            });
        // An overlay takes the app's style on its surface.
        popup.style().refine(&self.style);
        let popup = popup
            // GPUI cannot scale what it has laid out, so of the fade and the slight scale the
            // dialog comes in with, the fade is what it does.
            .with_animation((self.id.clone(), "popup"), entrance(t), |popup, fade| {
                popup
                    .opacity(fade)
                    .shadow(fading_shadow(t.shadow.overlay, fade))
            });
        let on_close = self.on_close.filter(|_| self.dismissible);
        let scrim = div().size_full().bg(color(c.scrim)).with_animation(
            (self.id.clone(), "scrim"),
            entrance(t),
            |scrim, fade| scrim.opacity(fade),
        );
        ModalLayer {
            id: self.id,
            label: self.title,
            focus: handle,
            scrim: scrim.into_any_element(),
            on_press_outside: on_close.clone().filter(|_| self.dismiss_on_press_outside),
            on_escape: on_close,
        }
        .draw(window, |host| {
            host.flex()
                .items_center()
                .justify_center()
                // Never closer than this to an edge of the window.
                .p(margin)
                .when_some(side, |host, side| {
                    host.flex_row_in(dir).items_stretch().map(|host| {
                        if side == crate::drawer::DrawerSide::Start {
                            host.justify_start()
                        } else {
                            host.justify_end()
                        }
                    })
                })
                .child(popup)
        })
    }
}

impl crate::base::DialogBaseExt for Dialog {
    fn with_drawer_layout(
        mut self,
        side: crate::drawer::DrawerSide,
        close_label: Option<SharedString>,
    ) -> Self {
        self.drawer_side = Some(side);
        self.close_label = close_label;
        self
    }
}

impl Styled for Dialog {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Dialog {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        self.draw(window, cx)
    }
}

// ---------------------------------------------------------------- toast

/// What a toast reports: something that went well, that went wrong, or neither.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum ToastTone {
    #[default]
    Neutral,
    Info,
    Success,
    Warning,
    Danger,
}

/// The clock of a toast, kept from frame to frame.
#[derive(Default)]
struct ToastTimer {
    /// Whether this showing of the toast has started its clock, so that the frames that
    /// follow do not start it again.
    started: bool,
    task: Option<Task<()>>,
    on_close: Option<CloseHandler>,
}

/// A short message about what just happened, which leaves on its own. It does not close
/// itself: `open` decides, and `on_close` says when its time is up or its action was chosen.
/// It sits at the bottom of the window, over everything else, wherever it is put in the view.
#[derive(IntoElement)]
pub struct Toast {
    style: StyleRefinement,
    id: ElementId,
    message: SharedString,
    open: bool,
    tone: Option<ToastTone>,
    on_close: Option<CloseHandler>,
    action: Option<(SharedString, ClickHandler)>,
    duration: Option<Duration>,
}

impl Toast {
    pub fn new(id: impl Into<ElementId>, message: impl Into<SharedString>) -> Self {
        Self {
            style: StyleRefinement::default(),
            id: id.into(),
            message: message.into(),
            open: false,
            tone: None,
            on_close: None,
            action: None,
            duration: None,
        }
    }

    /// What it reports: each tone but `Neutral` puts its own mark before the message. Assistive
    /// technology reads the message alone, so say there what went wrong. Without one it is the
    /// registered [`Defaults`](crate::Defaults)', or `Neutral`.
    pub const fn tone(mut self, tone: ToastTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    /// Called when the toast has been shown for its duration, and after its action.
    pub fn on_close(mut self, handler: impl Fn(&(), &mut Window, &mut App) + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }

    /// One thing to do about the message, such as "Undo". Choosing it also closes the toast.
    pub fn action(
        mut self,
        label: impl Into<SharedString>,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.action = Some((label.into(), Rc::new(handler)));
        self
    }

    /// How long the toast stays. `motion.duration.toast` unless set; zero keeps it until it
    /// is closed.
    pub const fn duration(mut self, duration: Duration) -> Self {
        self.duration = Some(duration);
        self
    }
}

impl Toast {
    /// What the component draws. The app's style goes on the surface before the entrance wraps
    /// it, since an animated element takes no style.
    fn draw(self, window: &mut Window, cx: &mut App) -> AnyElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let timer =
            window.use_keyed_state((self.id.clone(), "timer"), cx, |_, _| ToastTimer::default());
        let (open, duration) = (self.open, self.duration.unwrap_or(t.motion.duration_toast));
        timer.update(cx, |timer, cx| {
            // The handler is new every frame; the clock calls the latest.
            timer.on_close.clone_from(&self.on_close);
            if !open {
                timer.started = false;
                timer.task = None;
            } else if !timer.started {
                timer.started = true;
                timer.task = (!duration.is_zero()).then(|| {
                    cx.spawn_in(window, async move |timer, cx| {
                        cx.background_executor().timer(duration).await;
                        let _ = timer.update_in(cx, |timer, window, cx| {
                            if let Some(on_close) = timer.on_close.clone() {
                                on_close(&(), window, cx);
                            }
                        });
                    })
                });
            }
        });
        if !open {
            return closed();
        }

        let action = self.action.map(|(label, handler)| {
            let id: ElementId = (self.id.clone(), "action").into();
            let focus = focus_handle(&id, window, cx);
            let focused = focus.is_focused(window);
            let on_close = self.on_close.clone();
            let target = px(t.pointer.target_min);
            div()
                .id(id)
                .role(Role::Button)
                .aria_label(label.clone())
                .track_focus(&focus.tab_index(0).tab_stop(true))
                .flex()
                .flex_none()
                .items_center()
                .justify_center()
                .min_w(target)
                .min_h(target)
                .rounded(px(t.radius.sm))
                .typography(t.typography.label)
                .whitespace_nowrap()
                .text_color(color(c.toast_action))
                .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                .on_click(move |event, window, cx| {
                    handler(event, window, cx);
                    if let Some(on_close) = &on_close {
                        on_close(&(), window, cx);
                    }
                })
                .when(focused, |action| action.focus_ring_style(window, cx))
                .child(label)
        });
        let mark = match self
            .tone
            .or_else(|| defaults(cx).toast.tone)
            .unwrap_or_default()
        {
            ToastTone::Neutral => None,
            ToastTone::Info => Some((BannerTone::Info, c.toast_info)),
            ToastTone::Success => Some((BannerTone::Success, c.toast_success)),
            ToastTone::Warning => Some((BannerTone::Warning, c.toast_warning)),
            ToastTone::Danger => Some((BannerTone::Danger, c.toast_danger)),
        };
        let mark = mark.map(|(tone, fill)| {
            // Closer to its message than the action is.
            tone_mark(tone, color(fill), color(c.toast_background), t).me_in(dir, -px(t.space.s2))
        });
        let entrance_id: ElementId = (self.id.clone(), "entrance").into();
        let surface = div()
            .id(self.id)
            // A status: read out when it appears, without taking the focus.
            .role(Role::Status)
            .aria_label(self.message.clone())
            .aria_value(self.message.clone())
            // What the toast covers is the toast's; the rest of the window stays in reach.
            .occlude()
            .flex()
            .flex_row_in(dir)
            .text_start_in(dir)
            .items_center()
            .gap(px(t.space.s4))
            .max_w(px(t.pointer.toast))
            .py(px(t.space.s3))
            .px(px(t.space.s4))
            .rounded(px(t.radius.md))
            .bg(color(c.toast_background))
            .children(mark)
            .child(
                div()
                    .flex_1()
                    .min_w_0()
                    .typography(t.typography.detail)
                    .text_color(color(c.toast_text))
                    .child(self.message),
            )
            .children(action);
        // An overlay takes the app's style on its surface.
        let mut surface = surface;
        surface.style().refine(&self.style);
        let surface = a11y_live(surface, accesskit::Live::Polite).with_animation(
            entrance_id,
            entrance(t),
            |surface, fade| {
                surface
                    // Up into place by `space.2`.
                    .top(px(t.space.s2 * (1.0 - fade)))
                    .opacity(fade)
                    .shadow(fading_shadow(t.shadow.raised, fade))
            },
        );
        let viewport = window.viewport_size();
        deferred(
            anchored().position(point(px(0.0), px(0.0))).child(
                // The size of the window, to put the toast at the bottom center of it,
                // `space.4` from the edges. It takes no presses itself.
                div()
                    .absolute()
                    .top_0()
                    .left_0()
                    .w(viewport.width)
                    .h(viewport.height)
                    .flex()
                    .items_end()
                    .justify_center()
                    .p(px(t.space.s4))
                    .child(surface),
            ),
        )
        .with_priority(TOAST_PRIORITY)
        .into_any_element()
    }
}

impl Styled for Toast {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Toast {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        self.draw(window, cx)
    }
}

// ---------------------------------------------------------------- tooltip

/// The side of the control a tooltip shows on. It goes to the other side when it does not
/// fit.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum TooltipPlacement {
    #[default]
    Top,
    Bottom,
}

/// What a tooltip knows from frame to frame.
#[derive(Default)]
struct TooltipState {
    hovered: bool,
    /// The pointer went on from the control to the tooltip, which stays while it is there.
    on_popup: bool,
    /// The pointer has rested on the control for the delay.
    rested: bool,
    /// A press or Escape hid the tooltip. It stays hidden until the pointer and the focus
    /// have both left the control.
    dismissed: bool,
    /// What shows it after a wait, or hides it once the pointer has had the time to cross the gap
    /// between the control and the tooltip.
    delay: Option<Task<()>>,
    /// Where the control was last drawn, which is where the tooltip is placed.
    bounds: Rc<Cell<Bounds<Pixels>>>,
}

impl TooltipState {
    /// Follows the pointer onto the control or the tooltip, and off them.
    fn point(&mut self, window: &Window, cx: &mut Context<Self>) {
        let pointed = self.hovered || self.on_popup;
        // Shown already, or hidden and not to be: nothing waits.
        self.delay = (pointed != self.rested).then(|| {
            let motion = &theme(cx).motion;
            let wait = if pointed {
                motion.duration_tooltip_delay
            } else {
                motion.duration_fast
            };
            cx.spawn_in(window, async move |state, cx| {
                cx.background_executor().timer(wait).await;
                let _ = state.update_in(cx, |state, _, cx| {
                    state.rested = pointed;
                    cx.notify();
                });
            })
        });
    }
}

// What the web says with `aria-describedby`. GPUI's nodes have a description but no relation to
// another node, and the tooltip holds the control as an element it cannot change. So the tooltip
// leaves its text where the control looks while the tooltip lays it out, which is when a
// component is built, and the first control built there takes it onto its own node. The
// description is there whether or not the tooltip shows, as GPUI Component's own button keeps
// its tooltip's; on the web it is there while the tooltip shows, which it does at once for the
// keyboard.

/// The control a tooltip holds, laid out with the tooltip's text left for it to take.
struct Describing {
    description: SharedString,
    child: AnyElement,
}

impl IntoElement for Describing {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl Element for Describing {
    type RequestLayoutState = ();
    type PrepaintState = ();

    fn id(&self) -> Option<ElementId> {
        None
    }

    fn source_location(&self) -> Option<&'static std::panic::Location<'static>> {
        None
    }

    fn request_layout(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, ()) {
        // A tooltip inside another's control gets its text back to the outer one's when it is
        // done, though a control has taken it by then.
        let outer = replace_tooltip_description(Some(self.description.clone()), cx);
        let layout = self.child.request_layout(window, cx);
        replace_tooltip_description(outer, cx);
        (layout, ())
    }

    fn prepaint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.child.prepaint(window, cx);
    }

    fn paint(
        &mut self,
        _: Option<&GlobalElementId>,
        _: Option<&InspectorElementId>,
        _: Bounds<Pixels>,
        (): &mut (),
        (): &mut (),
        window: &mut Window,
        cx: &mut App,
    ) {
        self.child.paint(window, cx);
    }
}

/// Names a control when the pointer rests on it or the keyboard focuses it. The tooltip holds
/// nothing that can be pressed, and it is not the control's name: give the control a label of
/// its own. Its text, with the shortcut, describes the control to assistive technology: the
/// components take it, and an app's own control takes it with [`take_tooltip_description`].
pub fn tooltip(
    id: impl Into<ElementId>,
    label: impl Into<SharedString>,
    child: impl IntoElement,
) -> Tooltip {
    Tooltip {
        style: StyleRefinement::default(),
        id: id.into(),
        label: label.into(),
        variant: None,
        shortcut: None,
        placement: TooltipPlacement::default(),
        child: child.into_any_element(),
        pinned: false,
    }
}

/// What [`tooltip`] returns: the control, and the tooltip that shows with it. GPUI Base's
/// positioner places the tooltip and keeps it inside the window. The app's style is for the
/// tooltip, not for the control it describes, as on the web.
#[derive(IntoElement)]
pub struct Tooltip {
    style: StyleRefinement,
    id: ElementId,
    label: SharedString,
    variant: Option<crate::TooltipVariantStyle>,
    shortcut: Option<SharedString>,
    placement: TooltipPlacement,
    child: AnyElement,
    pinned: bool,
}

impl Tooltip {
    /// Sets the tooltip's visual variant (built-in [`TooltipVariant`](crate::TooltipVariant) or a
    /// [`CustomTooltipVariant`](crate::CustomTooltipVariant)).
    pub fn variant(mut self, variant: impl Into<crate::TooltipVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }
    /// A key hint shown after the label, such as "⌘B".
    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn placement(mut self, placement: TooltipPlacement) -> Self {
        self.placement = placement;
        self
    }

    /// Shows the tooltip whatever the pointer does, for a screenshot of the design preview.
    pub(crate) const fn pinned(mut self, pinned: bool) -> Self {
        self.pinned = pinned;
        self
    }
}

impl Tooltip {
    fn draw(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        let state = window.use_keyed_state(self.id.clone(), cx, |_, _| TooltipState::default());
        // Not a stop of its own: it is here to tell whether the focus is on the control inside.
        let focus = focus_handle(&(self.id.clone(), "focus").into(), window, cx);
        // At once when the keyboard brought the focus; a click that left it there says nothing.
        let focused = focus.contains_focused(window, cx) && window.last_input_was_keyboard();
        let (visible, bounds) = state.update(cx, |state, _| {
            if !state.hovered && !state.on_popup && !focused {
                state.dismissed = false;
            }
            (
                !state.dismissed && (state.rested || focused),
                state.bounds.clone(),
            )
        });
        let visible = visible || self.pinned;

        let popup_id: ElementId = (self.id.clone(), "popup").into();
        let tip_text: SharedString = match &self.shortcut {
            Some(shortcut) => format!("{} {shortcut}", self.label).into(),
            None => self.label.clone(),
        };
        let wrapper = div()
            .id(self.id)
            .track_focus(&focus)
            .flex()
            .flex_none()
            .on_hover({
                let state = state.clone();
                move |hovered, window, cx| {
                    state.update(cx, |state, cx| {
                        state.hovered = *hovered;
                        state.point(window, cx);
                    });
                }
            })
            // Before the control hears of the press, which it may keep to itself.
            .capture_any_mouse_down({
                let state = state.clone();
                move |_, _, cx| {
                    state.update(cx, |state, cx| {
                        let was_visible = !state.dismissed && state.rested;
                        state.dismissed = true;
                        state.rested = false;
                        state.delay = None;
                        if was_visible {
                            cx.notify();
                        }
                    });
                }
            })
            .child(Describing {
                description: tip_text.clone(),
                child: self.child,
            })
            .on_prepaint({
                let bounds = bounds.clone();
                move |drawn, window, _| {
                    // The tooltip was placed before the control was laid out. When the control
                    // has moved since, as when the view scrolls, place it again.
                    if bounds.replace(drawn) != drawn && visible {
                        window.request_animation_frame();
                    }
                }
            });
        if !visible {
            return wrapper;
        }

        let variant = self
            .variant
            .or_else(|| defaults(cx).tooltip.resolved_variant())
            .unwrap_or(crate::TooltipVariantStyle::BuiltIn(
                crate::TooltipVariant::Standard,
            ));
        let resolved = crate::button_variants::resolve_tooltip_appearance(
            variant,
            t,
            c,
            crate::theme::mode(cx),
            crate::theme::contrast(cx),
        );
        let hairline = px(t.border.width_thin);
        let mut popup = TooltipPopup::new(popup_id.clone())
            .flex()
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s2))
            .py(px(t.space.s1))
            .px(px(t.space.s2))
            .rounded(px(resolved.radius))
            .when(resolved.border_width > 0.0, |popup| {
                popup.border(px(resolved.border_width))
            })
            .when_some(resolved.border_color, |popup, bc| popup.border_color(bc))
            .when_some(resolved.shadow, |popup, s| popup.shadow(shadow(s)))
            .bg(resolved.background)
            .text_color(resolved.foreground)
            .typography(t.typography.footnote)
            .whitespace_nowrap()
            .child(self.label)
            .children(self.shortcut.map(|shortcut| {
                // A box of its own, outlined in the color of the text.
                div()
                    .px(px(t.space.s1))
                    .rounded(px(t.radius.sm))
                    .border(hairline)
                    .border_color(resolved.foreground)
                    .child(shortcut)
            }));
        // An overlay takes the app's style on its surface.
        popup.style().refine(&self.style);
        let gap = px(t.space.s1);
        // Whoever enlarges the screen reads a tooltip by moving over it (WCAG 1.4.13).
        let popup = div()
            .id((popup_id, "pointer"))
            .debug_selector(|| "tooltip".to_owned())
            .on_hover({
                let state = state.clone();
                move |hovered, window, cx| {
                    state.update(cx, |state, cx| {
                        state.on_popup = *hovered;
                        state.point(window, cx);
                    });
                }
            })
            .child(a11y_flags(
                popup.render(window, cx).into_element(),
                NodeFlags {
                    label: Some(tip_text.clone()),
                    value: Some(tip_text),
                    ..NodeFlags::default()
                },
            ));
        let placed = Positioner::side(bounds.get())
            .placement(match self.placement {
                TooltipPlacement::Top => Placement::Top,
                TooltipPlacement::Bottom => Placement::Bottom,
            })
            .offset(gap)
            .margin(gap)
            .child(popup);
        // Escape hides the tooltip wherever the focus is, so it is heard at the window.
        let escape = canvas(|_, _, _| {}, {
            let state = state.downgrade();
            move |_, (), window, _| {
                window.on_key_event(move |event: &KeyDownEvent, phase, _, cx| {
                    if phase == DispatchPhase::Capture && event.keystroke.key == "escape" {
                        cx.stop_propagation();
                        let _ = state.update(cx, |state, cx| {
                            state.dismissed = true;
                            state.rested = false;
                            // It goes from under the pointer, which is then not heard to leave it.
                            state.on_popup = false;
                            state.delay = None;
                            cx.notify();
                        });
                    }
                });
            }
        })
        .absolute()
        .size_0();
        wrapper
            .child(escape)
            .child(deferred(placed).with_priority(TOOLTIP_PRIORITY))
    }
}

impl Styled for Tooltip {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for Tooltip {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        self.draw(window, cx)
    }
}

#[cfg(test)]
mod tests {
    use std::cell::{Cell, RefCell};
    use std::rc::Rc;
    use std::time::Duration;

    use gpui_kit::prelude::FluentBuilder as _;
    use gpui_kit::{
        App, Context, Element, InteractiveElement as _, IntoElement, Modifiers, ParentElement as _,
        Render, RenderOnce, Role, SharedString, StatefulInteractiveElement as _, Styled as _,
        TestAppContext, VisualTestContext, Window, accesskit, div, point, px,
    };

    use super::{Dialog, SelectOption, toggled_values, tooltip};
    use crate::base::{Described, take_tooltip_description};

    type Taken = Rc<RefCell<Vec<(&'static str, Option<SharedString>)>>>;

    /// Records what it is given while it is built, as a control inside a tooltip does.
    #[derive(IntoElement)]
    struct Taker {
        name: &'static str,
        taken: Taken,
        inner: Option<Box<Self>>,
    }

    impl RenderOnce for Taker {
        fn render(self, _: &mut Window, cx: &mut App) -> impl IntoElement {
            self.taken
                .borrow_mut()
                .push((self.name, take_tooltip_description(cx)));
            div().children(self.inner.map(|inner| *inner))
        }
    }

    struct View {
        taken: Taken,
    }

    impl Render for View {
        fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
            let taker = |name, inner| Taker {
                name,
                taken: self.taken.clone(),
                inner,
            };
            div()
                .child(taker("before", None))
                .child(
                    tooltip(
                        "tip",
                        "Bold",
                        taker("control", Some(Box::new(taker("inside", None)))),
                    )
                    .shortcut("⌘B"),
                )
                .child(taker("after", None))
        }
    }

    #[gpui_kit::test]
    fn the_control_a_tooltip_holds_takes_its_text_and_nothing_else_does(cx: &mut TestAppContext) {
        let taken = Rc::new(RefCell::new(Vec::new()));
        cx.update(crate::init);
        let window = cx.add_window({
            let taken = taken.clone();
            move |_, _| View { taken }
        });
        window.update(cx, |_, window, _| window.refresh()).unwrap();
        cx.run_until_parked();
        let first: Vec<_> = taken.borrow().iter().take(4).cloned().collect();
        assert_eq!(
            first,
            vec![
                ("before", None),
                ("control", Some("Bold ⌘B".into())),
                ("inside", None),
                ("after", None),
            ]
        );
    }

    struct Tipped;

    impl Render for Tipped {
        fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
            // Room above the control for the tooltip.
            div()
                .size_full()
                .pt(px(100.0))
                .pl(px(100.0))
                .child(div().flex().child(tooltip(
                    "tip",
                    "Export as a spreadsheet",
                    div().w(px(80.0)).h(px(32.0)),
                )))
        }
    }

    #[gpui_kit::test]
    fn the_pointer_can_go_onto_a_tooltip_and_it_goes_once_the_pointer_left_both(
        cx: &mut TestAppContext,
    ) {
        // behavior: Tooltip.staysUnderPointer
        cx.update(crate::init);
        let (_, window) = cx.add_window_view(|_, _| Tipped);
        let mut window = window.clone();
        let motion = window.update(|_, cx| crate::theme::theme(cx).motion);
        let rest = motion.duration_fast * 2;
        let go = |window: &mut VisualTestContext, x: f32, y: f32| {
            window.simulate_mouse_move(point(px(x), px(y)), None, Modifiers::default());
            window.run_until_parked();
        };
        let wait = |window: &mut VisualTestContext, time: Duration| {
            window.executor().advance_clock(time);
            window.run_until_parked();
        };
        go(&mut window, 120.0, 116.0);
        assert!(window.debug_bounds("tooltip").is_none(), "it waits first");
        wait(&mut window, motion.duration_tooltip_delay * 2);
        let tip = window.debug_bounds("tooltip").expect("it shows");
        assert!(tip.bottom() < px(100.0), "above the control");

        go(&mut window, 120.0, tip.center().y.into());
        wait(&mut window, rest);
        assert!(
            window.debug_bounds("tooltip").is_some(),
            "under the pointer"
        );
        // Back over the gap, and away.
        go(&mut window, 120.0, 116.0);
        wait(&mut window, rest);
        assert!(window.debug_bounds("tooltip").is_some(), "on the control");
        go(&mut window, 400.0, 400.0);
        wait(&mut window, rest);
        assert!(window.debug_bounds("tooltip").is_none(), "it has gone");

        // Escape hides it from under the pointer, and the control shows it again.
        go(&mut window, 120.0, 116.0);
        wait(&mut window, motion.duration_tooltip_delay * 2);
        go(&mut window, 120.0, tip.center().y.into());
        window.simulate_keystrokes("escape");
        wait(&mut window, rest);
        assert!(window.debug_bounds("tooltip").is_none(), "Escape hides it");
        go(&mut window, 400.0, 400.0);
        assert!(
            window.debug_bounds("tooltip").is_none(),
            "and it stays away"
        );
        go(&mut window, 120.0, 116.0);
        wait(&mut window, motion.duration_tooltip_delay * 2);
        assert!(window.debug_bounds("tooltip").is_some(), "it shows again");
    }

    struct Asking {
        drawer: bool,
        stays: bool,
        closed: Rc<Cell<usize>>,
    }

    impl Render for Asking {
        fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
            let closed = self.closed.clone();
            let on_close = move |(): &(), _: &mut Window, _: &mut App| closed.set(closed.get() + 1);
            div().size_full().map(|page| {
                if self.drawer {
                    page.child(
                        crate::Drawer::new("ask", "Filters")
                            .open(true)
                            .dismiss_on_press_outside(!self.stays)
                            .on_close(on_close),
                    )
                } else {
                    page.child(
                        Dialog::new("ask", "Rename")
                            .open(true)
                            .dismiss_on_press_outside(!self.stays)
                            .on_close(on_close),
                    )
                }
            })
        }
    }

    #[gpui_kit::test]
    fn a_press_outside_closes_a_dialog_unless_it_is_told_to_stay(cx: &mut TestAppContext) {
        // behavior: Dialog.staysOnPressOutside
        // behavior: Drawer.staysOnPressOutside
        cx.update(crate::init);
        for (drawer, stays) in [(false, false), (false, true), (true, false), (true, true)] {
            let closed = Rc::new(Cell::new(0));
            let (_, window) = cx.add_window_view(|_, _| Asking {
                drawer,
                stays,
                closed: closed.clone(),
            });
            let mut window = window.clone();
            window.run_until_parked();
            window.simulate_click(point(px(4.0), px(4.0)), Modifiers::default());
            window.run_until_parked();
            let asked = usize::from(!stays);
            assert_eq!(closed.get(), asked, "drawer: {drawer}, stays: {stays}");
            window.simulate_keystrokes("escape");
            window.run_until_parked();
            assert_eq!(closed.get(), asked + 1, "drawer: {drawer}, stays: {stays}");
        }
    }

    #[test]
    fn a_tooltip_text_follows_the_description_of_the_node() {
        let control = || div().id("control").role(Role::Button).aria_label("Bold");
        let mut node = accesskit::Node::new(Role::Button);
        let described = Described {
            inner: control(),
            description: "Bold ⌘B".into(),
        };
        Element::write_a11y_info(&described, &mut node);
        assert_eq!(node.label(), Some("Bold"));
        assert_eq!(node.description(), Some("Bold ⌘B"));

        let mut node = accesskit::Node::new(Role::Button);
        let described = Described {
            inner: control().aria_description("Makes the text bold."),
            description: "⌘B".into(),
        };
        Element::write_a11y_info(&described, &mut node);
        assert_eq!(node.description(), Some("Makes the text bold. ⌘B"));
    }

    fn days() -> Vec<SelectOption> {
        [("mon", "Monday"), ("tue", "Tuesday"), ("wed", "Wednesday")]
            .map(|(value, label)| SelectOption::new(value, label))
            .into()
    }

    fn values(values: &[&'static str]) -> Vec<SharedString> {
        values
            .iter()
            .copied()
            .map(SharedString::new_static)
            .collect()
    }

    #[test]
    fn choosing_an_option_of_several_adds_it_in_the_options_order() {
        assert_eq!(
            toggled_values(&days(), &values(&["wed", "mon"]), &"tue".into()),
            values(&["mon", "tue", "wed"])
        );
    }

    #[test]
    fn choosing_a_chosen_option_takes_it_away() {
        assert_eq!(
            toggled_values(&days(), &values(&["mon", "wed"]), &"mon".into()),
            values(&["wed"])
        );
    }
}
