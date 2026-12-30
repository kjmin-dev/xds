//! The names of a [`Menubar`] and the menus they open.

use std::rc::Rc;

use nsh_core::prelude::*;

use super::layer::focus_in;
use super::{Menubar, MenubarItem};
use crate::a11y::apply_style;
use crate::components::cascade::{Cascade, surface};
use crate::components::overlays::{MenuEntry, MenuItem, Submenu};
use crate::direction;
use crate::theme::{TypographyExt as _, theme, token_color};

/// What the names of a bar share.
#[derive(Clone, Copy)]
struct Bar {
    /// The menu that is open.
    open: Signal<Option<usize>>,
    /// The name Tab enters the bar at: the one it was on last.
    stop: Signal<usize>,
    /// A name has the keyboard focus.
    focused: Signal<bool>,
    /// The rows of the menu that is open, and their submenus.
    cascade: Cascade,
}

impl Bar {
    /// Opens a menu, or closes the one that is open, with the submenus of the last one gone.
    fn show(self, index: Option<usize>) {
        self.cascade.reset();
        self.open.set(index);
    }

    /// The arrows along the bar: between the names, and from an open menu to its neighbor's where
    /// they do not go into a submenu or out of one.
    fn bind_keys(self, names: &Rc<[ElementRef]>) {
        let last = names.len().saturating_sub(1);
        Cascade::bind_keys(
            move || self.open.get().is_some(),
            move |onward| {
                let Some(from) = self.open.get_untracked() else {
                    return;
                };
                if !self.cascade.turn(onward) {
                    let to = beside(from, onward, last);
                    self.stop.set(to);
                    self.show(Some(to));
                    self.cascade.enter_first();
                }
            },
        );
        let names = Rc::clone(names);
        effect(move || {
            if self.open.get().is_some() || !self.focused.get() {
                return;
            }
            let rtl = direction().is_rtl();
            for key in ["left", "right", "home", "end"] {
                let names = Rc::clone(&names);
                on_key_with(
                    key,
                    KeyOptions {
                        repeat: true,
                        for_focus: true,
                        ..KeyOptions::default()
                    },
                    move |_| {
                        let to = match key {
                            "home" => 0,
                            "end" => last,
                            _ => beside(self.stop.get_untracked(), (key == "right") != rtl, last),
                        };
                        self.stop.set(to);
                        focus_in(names[to]);
                    },
                );
            }
        });
    }
}

/// The menu beside the one at `from`, round the ends of the bar.
const fn beside(from: usize, onward: bool, last: usize) -> usize {
    match (onward, from) {
        (true, from) if from == last => 0,
        (true, from) => from + 1,
        (false, 0) => last,
        (false, from) => from - 1,
    }
}

/// The rows of a menu of the bar and of its submenus. Choosing one tells its `id`.
fn entries(items: &[MenubarItem], on_select: Option<&Rc<dyn Fn(SharedString)>>) -> Vec<MenuEntry> {
    items
        .iter()
        .map(|item| {
            if item.separator {
                return MenuEntry::Separator;
            }
            if !item.items.is_empty() {
                let submenu = Submenu::new(item.label.clone()).disabled(item.disabled);
                return entries(&item.items, on_select)
                    .into_iter()
                    .fold(submenu, Submenu::item)
                    .into();
            }
            let (id, on_select) = (item.id.clone(), on_select.cloned());
            MenuItem {
                shortcut: item.shortcut.clone(),
                ..MenuItem::new(item.label.clone())
                    .disabled(item.disabled)
                    .danger(item.danger)
                    .on_select(move || {
                        if let Some(on_select) = &on_select {
                            on_select(id.clone());
                        }
                    })
            }
            .into()
        })
        .collect()
}

impl IntoElement for Menubar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let bar = Bar {
            open: signal(None),
            stop: signal(0),
            focused: signal(false),
            cascade: Cascade::new(),
        };
        let names: Rc<[ElementRef]> = self.menus.iter().map(|_| element_ref()).collect();
        bar.bind_keys(&names);

        let mut row = view()
            .role(AccessibilityRole::Menubar)
            .label(self.label)
            .accessibility_orientation(Some(nsh_core::geometry::Axis::Horizontal))
            .flex_row()
            .items_center()
            .gap(px(t.space.s1))
            .px(px(t.space.s2))
            .py(px(t.space.s1))
            .rounded(px(t.radius.md))
            .bg(token_color(|c| c.background_surface))
            .border_1()
            .border_color(token_color(|c| c.border_default));
        for (index, menu) in self.menus.into_iter().enumerate() {
            let shown = move || bar.open.get() == Some(index);
            let rows: Rc<[MenuEntry]> = entries(&menu.items, self.on_select.as_ref()).into();
            let name = view()
                .role(AccessibilityRole::Menuitem)
                .label(menu.label.clone())
                .focusable(move || bar.stop.get() == index)
                .on_focus(move || {
                    bar.stop.set(index);
                    bar.focused.set(true);
                })
                .on_blur(move || bar.focused.set(false))
                // With one open, the pointer opens the one it comes to.
                .on_mouse_enter(move |_: &MouseEvent| {
                    if bar.open.get_untracked().is_some_and(|open| open != index) {
                        bar.stop.set(index);
                        bar.show(Some(index));
                    }
                })
                .px(px(t.space.s2))
                .py(px(t.space.s1))
                .rounded(px(t.radius.sm))
                .hover(|st| st.bg(token_color(|c| c.menu_item_background_hover)))
                .focus_visible(|st| st.bg(token_color(|c| c.menu_item_background_hover)))
                .style_when(shown, |st| {
                    st.bg(token_color(|c| c.menu_item_background_hover))
                })
                .child(
                    text(menu.label)
                        .typography(t.typography.label)
                        .text_color(token_color(|c| c.text_primary)),
                );
            row = row.child(
                view().element_ref(&names[index]).child(
                    nsh_base::menu()
                        .open(move || Some(shown()))
                        .on_open_change(move |event: &nsh_base::MenuEvent| {
                            if let nsh_base::MenuEvent::OpenChange(next, _) = *event {
                                if next {
                                    bar.stop.set(index);
                                    bar.show(Some(index));
                                } else if bar.open.get_untracked() == Some(index) {
                                    bar.show(None);
                                }
                            }
                        })
                        .offset(px(t.space.s1))
                        .popup_style(surface)
                        .trigger(name)
                        .child(dynamic(move || bar.cascade.rows(None, &rows))),
                ),
            );
        }
        apply_style(row, self.style).into_element()
    }
}
