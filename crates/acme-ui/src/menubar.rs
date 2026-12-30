//! Desktop application menu bar with dropdown menus and keyboard shortcut hints.

use std::cell::{Cell, RefCell};
use std::rc::Rc;

use gpui_kit::base::actions::Cancel;
use gpui_kit::base::{Align, ElementExt as _, Placement, Positioner};
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::component::scroll::ScrollableElement as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, Bounds, ClickEvent, ElementId, Entity, FocusHandle, InteractiveElement as _, IntoElement,
    KeyDownEvent, ParentElement as _, Pixels, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, accesskit, deferred, div, px,
};

use crate::DirectionalExt as _;
use crate::MenuItem;
use crate::Submenu;
use crate::TypographyExt as _;
use crate::a11y::{NodeFlags, a11y_flags};
use crate::color;
use crate::controls::{Step, focus_handles, move_index};
use crate::direction;
use crate::direction::along_line_key;
use crate::hover_card::{ahead, seek};
use crate::overlays::{MenuEntry, MenuLevel, draw_submenus, short_menu};
use crate::palette;
use crate::theme;

/// One command inside a [`MenubarMenu`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MenubarItem {
    pub id: SharedString,
    pub label: SharedString,
    pub shortcut: Option<SharedString>,
    pub disabled: bool,
    pub danger: bool,
    pub separator: bool,
    /// More items, which open beside this one in place of choosing it.
    pub items: Vec<Self>,
}

impl MenubarItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            shortcut: None,
            disabled: false,
            danger: false,
            separator: false,
            items: Vec::new(),
        }
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn danger(mut self, danger: bool) -> Self {
        self.danger = danger;
        self
    }

    pub const fn separator(mut self, separator: bool) -> Self {
        self.separator = separator;
        self
    }

    /// Items that open beside this one, each of which may have items again. It is not chosen
    /// itself then, and has no shortcut and no danger color.
    pub fn items(mut self, items: impl IntoIterator<Item = Self>) -> Self {
        self.items = items.into_iter().collect();
        self
    }
}

/// One top-level menu in a [`Menubar`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MenubarMenu {
    pub id: SharedString,
    pub label: SharedString,
    pub items: Vec<MenubarItem>,
}

impl MenubarMenu {
    pub fn new(
        id: impl Into<SharedString>,
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = MenubarItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items: items.into_iter().collect(),
        }
    }
}

type SelectHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Horizontal bar of top-level menus. It is one stop of the tab order, on the name focused
/// last: Left and Right move across the names, and Down, Enter, Space or a press opens the menu
/// under one. An open menu is drawn over the page. The keys of a [`Menu`](crate::Menu) move in
/// it, Left and Right open the menu beside it, and choosing an item, Escape and a press outside
/// close it. An item with items of its own opens them beside its row, as a
/// [`Submenu`](crate::Submenu) does, and Left goes back out of them.
#[derive(IntoElement)]
pub struct Menubar {
    id: ElementId,
    label: SharedString,
    menus: Vec<MenubarMenu>,
    on_select: Option<SelectHandler>,
    style: StyleRefinement,
}

impl Menubar {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        menus: impl IntoIterator<Item = MenubarMenu>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            menus: menus.into_iter().collect(),
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn on_select(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

impl Styled for Menubar {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// What the bar keeps from frame to frame.
struct BarState {
    /// The name that takes the focus when it enters the bar.
    current: usize,
    /// Whether the menu under the current name is open.
    open: bool,
    /// The keyboard opened the menu, and its first item has yet to take the focus: the rows are
    /// only there in the frame that draws them.
    enters: bool,
}

/// The bar's state and the names' focus, for the handlers that open and close its menus.
#[derive(Clone)]
struct Bar {
    state: Entity<BarState>,
    names: Rc<[FocusHandle]>,
}

impl Bar {
    fn open(&self, index: usize, enters: bool, window: &mut Window, cx: &mut App) {
        // The name has the focus until an item takes it, and where no item can.
        self.names[index].focus(window, cx);
        self.state.update(cx, |state, cx| {
            state.current = index;
            state.open = true;
            state.enters = enters;
            cx.notify();
        });
    }

    /// Closes the menu and gives the focus to its name.
    fn close(&self, window: &mut Window, cx: &mut App) {
        self.state.update(cx, |state, cx| {
            state.open = false;
            state.enters = false;
            cx.notify();
        });
        let current = self.state.read(cx).current;
        if let Some(name) = self.names.get(current) {
            name.focus(window, cx);
        }
    }

    fn go(&self, index: usize, window: &mut Window, cx: &mut App) {
        self.names[index].focus(window, cx);
        self.state.update(cx, |state, cx| {
            state.current = index;
            cx.notify();
        });
    }
}

/// The rows of a menu of the bar and of its submenus. Choosing one tells its `id`.
fn rows(items: &[MenubarItem], bar: &Bar, on_select: Option<&SelectHandler>) -> Vec<MenuEntry> {
    items
        .iter()
        .map(|item| {
            if item.separator {
                return MenuEntry::Separator;
            }
            if !item.items.is_empty() {
                let submenu = Submenu::new(item.label.clone()).disabled(item.disabled);
                return rows(&item.items, bar, on_select)
                    .into_iter()
                    .fold(submenu, Submenu::item)
                    .into();
            }
            let (bar, on_select, chosen) = (bar.clone(), on_select.cloned(), item.id.clone());
            let entry = MenuItem::new(item.label.clone())
                .disabled(item.disabled)
                .danger(item.danger)
                .on_select(move |_, window, cx| {
                    // Before the app hears of it, which may open a dialog that gives the focus
                    // back to where it was.
                    bar.close(window, cx);
                    if let Some(on_select) = &on_select {
                        on_select(&chosen, window, cx);
                    }
                });
            match &item.shortcut {
                Some(shortcut) => entry.shortcut(shortcut.clone()),
                None => entry,
            }
            .into()
        })
        .collect()
}

impl RenderOnce for Menubar {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let count = self.menus.len();

        let names = focus_handles((self.id.clone(), "names"), count, window, cx);
        let state = window.use_keyed_state((self.id.clone(), "open"), cx, |_, _| BarState {
            current: 0,
            open: false,
            enters: false,
        });
        let bounds = window
            .use_keyed_state((self.id.clone(), "bounds"), cx, |_, _| {
                (
                    Rc::new(Cell::new(Bounds::<Pixels>::default())),
                    Rc::new(RefCell::new(Vec::<Bounds<Pixels>>::new())),
                )
            })
            .read(cx)
            .clone();
        let (bar_bounds, name_bounds) = bounds;
        name_bounds.borrow_mut().resize(count, Bounds::default());
        let focused = names.iter().position(|name| name.is_focused(window));
        let (current, open, enters) = state.update(cx, |state, _| {
            state.current = focused
                .unwrap_or(state.current)
                .min(count.saturating_sub(1));
            state.open &= count > 0;
            (state.current, state.open, std::mem::take(&mut state.enters))
        });
        let bar = Bar { state, names };
        let keyboard = window.last_input_was_keyboard();

        let mut root = div()
            .id(self.id.clone())
            .role(Role::MenuBar)
            .aria_label(self.label)
            .flex()
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s1))
            .px(px(t.space.s2))
            .py(px(t.space.s1))
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_surface));

        for (index, menu) in self.menus.iter().enumerate() {
            let is_open = open && current == index;
            let ring = keyboard && focused == Some(index);
            let name = div()
                .id((self.id.clone(), format!("name-{index}")))
                .role(Role::MenuItem)
                .aria_label(menu.label.clone())
                .track_focus(
                    &bar.names[index]
                        .clone()
                        .tab_index(0)
                        .tab_stop(index == current),
                )
                .flex_none()
                .px(px(t.space.s2))
                .py(px(t.space.s1))
                .rounded(px(t.radius.sm))
                .typography(t.typography.body)
                .text_color(color(c.menu_text))
                .hover(|name| name.bg(color(c.menu_item_background_hover)))
                .when(is_open, |name| {
                    name.bg(color(c.menu_item_background_pressed))
                })
                .when(ring, |name| name.focus_ring_style(window, cx))
                .cursor_pointer()
                .on_click({
                    let bar = bar.clone();
                    move |event: &ClickEvent, window, cx| {
                        if is_open {
                            bar.close(window, cx);
                        } else {
                            // A pointer leaves the focus on the name, so that no item looks
                            // chosen before it is pointed at.
                            let pointed = matches!(event, ClickEvent::Mouse(_));
                            bar.open(index, !pointed, window, cx);
                        }
                    }
                })
                // With a menu open, the pointer opens the menu under each name it comes to.
                .when(open && !is_open, |name| {
                    let bar = bar.clone();
                    name.on_hover(move |hovered, window, cx| {
                        if *hovered {
                            bar.open(index, false, window, cx);
                        }
                    })
                })
                .child(menu.label.clone())
                .on_prepaint({
                    let name_bounds = name_bounds.clone();
                    move |rect, window, _| {
                        if std::mem::replace(&mut name_bounds.borrow_mut()[index], rect) != rect
                            && is_open
                        {
                            window.request_animation_frame();
                        }
                    }
                });
            root = root.child(a11y_flags(
                name,
                NodeFlags {
                    has_popup: Some(accesskit::HasPopup::Menu),
                    expanded: Some(is_open),
                    ..NodeFlags::default()
                },
            ));
        }

        let root = root
            .on_key_down({
                let bar = bar.clone();
                move |event: &KeyDownEvent, window, cx| {
                    let key = &event.keystroke;
                    if key.modifiers.modified() {
                        return;
                    }
                    let on_name = bar.names.iter().any(|name| name.is_focused(window));
                    let step = match along_line_key(&key.key, dir) {
                        "left" => Step::Previous,
                        "right" => Step::Next,
                        // In a menu these keys move between its items.
                        "home" if on_name => Step::First,
                        "end" if on_name => Step::Last,
                        "down" if on_name => {
                            cx.stop_propagation();
                            bar.open(current, true, window, cx);
                            return;
                        }
                        _ => return,
                    };
                    let Some(next) = move_index(Some(current), bar.names.len(), step) else {
                        return;
                    };
                    cx.stop_propagation();
                    if open {
                        bar.open(next, true, window, cx);
                    } else {
                        bar.go(next, window, cx);
                    }
                }
            })
            .when(open, |root| {
                let bar = bar.clone();
                // The context in which GPUI Base binds Escape to `Cancel`, so that a dialog
                // holding the bar does not take the key first.
                root.key_context("Dialog")
                    .on_action(move |_: &Cancel, window, cx| {
                        bar.close(window, cx);
                    })
            })
            .on_prepaint({
                let bar_bounds = bar_bounds.clone();
                move |rect, _, _| bar_bounds.set(rect)
            });

        let popup = self.menus.get(current).filter(|_| open).map(|menu| {
            let id: ElementId = (self.id.clone(), format!("menu-{}", menu.id)).into();
            let entries = Rc::new(rows(&menu.items, &bar, self.on_select.as_ref()));
            let level = MenuLevel::new(&id, menu.label.clone(), entries, None, window, cx);
            let name = name_bounds.borrow()[current];
            let margin = px(t.space.s1);
            // As high as the longer of the two sides of the name has room for: over the names
            // there would be no telling whose menu it is.
            let room =
                (window.viewport_size().height - name.bottom()).max(name.top()) - margin * 2.0;
            let menu = short_menu(&level, None, room, window, cx);
            if enters && let Some(first) = &menu.first {
                first.focus(window, cx);
            }
            let inner = window
                .use_keyed_state((id, "focus"), cx, |_, cx| cx.focus_handle())
                .read(cx)
                .clone();
            let surface = div()
                .relative()
                .track_focus(&inner)
                .on_mouse_down_out({
                    let (bar, submenus) = (bar.clone(), level.submenus().clone());
                    move |event, window, cx| {
                        // A press on a name is that name's to answer, and one in a submenu its row's.
                        if !bar_bounds.get().contains(&event.position)
                            && !submenus.hold(event.position, cx)
                        {
                            bar.close(window, cx);
                        }
                    }
                })
                // The menu is drawn after the page, and so are its rows in the tab order: Tab
                // closes it and goes on from its name instead.
                .map(|surface| {
                    let mut surface = surface;
                    for (action, back) in [("root::Tab", false), ("root::TabPrev", true)] {
                        let Ok(action) = cx.build_action(action, None) else {
                            continue;
                        };
                        let (bar, inner) = (bar.clone(), inner.clone());
                        surface = surface.on_boxed_action(&*action, move |_, window, cx| {
                            bar.close(window, cx);
                            let outside =
                                |window: &Window, cx: &App| !inner.contains_focused(window, cx);
                            seek(&bar.names[current], ahead(back), outside, window, cx);
                        });
                    }
                    surface
                })
                .children(draw_submenus(&level, window, cx))
                .child(menu.surface)
                .vertical_scrollbar(&menu.scroll);
            let placed = Positioner::side(name)
                .placement(Placement::Bottom)
                .align(if dir.is_rtl() {
                    Align::End
                } else {
                    Align::Start
                })
                .offset(margin)
                .margin(margin)
                .occlude()
                .child(surface);
            deferred(placed).with_priority(100)
        });

        let mut root = root.children(popup);
        root.style().refine(&self.style);
        root
    }
}
