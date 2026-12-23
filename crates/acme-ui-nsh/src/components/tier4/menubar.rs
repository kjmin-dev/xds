//! The names of a [`Menubar`] and the menus they open.

use std::rc::Rc;

use nsh_core::prelude::*;

use super::layer::focus_in;
use super::{Menubar, MenubarItem};
use crate::a11y::apply_style;
use crate::components::typography::{Kbd, divider};
use crate::direction;
use crate::theme::{TypographyExt as _, sizes, theme, token_color};

/// The narrowest a menu is.
const MENU_WIDTH: f32 = 180.0;

/// What the names of a bar share.
#[derive(Clone, Copy)]
struct Bar {
    /// The menu that is open.
    open: Signal<Option<usize>>,
    /// The name Tab enters the bar at: the one it was on last.
    stop: Signal<usize>,
    /// A name has the keyboard focus.
    focused: Signal<bool>,
    /// The keyboard opened the menu that is about to show, on its first item.
    first: Stored<bool>,
}

impl Bar {
    /// The arrows along the bar: between the names, and from an open menu to its neighbor's.
    fn bind_keys(self, names: &Rc<[ElementRef]>) {
        let names = Rc::clone(names);
        effect(move || {
            let shown = self.open.get();
            if names.is_empty() || (shown.is_none() && !self.focused.get()) {
                return;
            }
            let last = names.len() - 1;
            let rtl = direction().is_rtl();
            for key in ["left", "right", "home", "end"] {
                // Inside a menu these two are the menu's own.
                if shown.is_some() && matches!(key, "home" | "end") {
                    continue;
                }
                let names = Rc::clone(&names);
                on_key_with(
                    key,
                    KeyOptions {
                        repeat: true,
                        for_focus: true,
                        ..KeyOptions::default()
                    },
                    move |_| {
                        let from = shown.unwrap_or_else(|| self.stop.get_untracked());
                        let to = match key {
                            "home" => 0,
                            "end" => last,
                            _ if (key == "right") == rtl => from.checked_sub(1).unwrap_or(last),
                            _ if from == last => 0,
                            _ => from + 1,
                        };
                        self.stop.set(to);
                        if shown.is_some() {
                            self.first.replace(true);
                            self.open.set(Some(to));
                        } else {
                            focus_in(names[to]);
                        }
                    },
                );
            }
        });
    }
}

impl IntoElement for Menubar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let bar = Bar {
            open: signal(None),
            stop: signal(0),
            focused: signal(false),
            first: stored(false),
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
            let items: Rc<[MenubarItem]> = menu.items.into();
            let on_select = self.on_select.clone();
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
                        bar.open.set(Some(index));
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
                                    bar.open.set(Some(index));
                                } else if bar.open.get_untracked() == Some(index) {
                                    bar.open.set(None);
                                }
                            }
                        })
                        .offset(px(t.space.s1))
                        .popup_style(move |st| {
                            st.min_w(px(MENU_WIDTH))
                                .p(px(t.space.s1))
                                .rounded(px(t.radius.md))
                                .bg(token_color(|c| c.menu_background))
                                .border_1()
                                .border_color(token_color(|c| c.menu_border))
                                .shadow([crate::theme::box_shadow(t.shadow.overlay)])
                        })
                        .trigger(name)
                        .child(dynamic(move || {
                            let list = element_ref();
                            let mut rows = view()
                                .element_ref(&list)
                                .on_layout(move |_: &Bounds<Points>| {
                                    if bar.first.replace(false) {
                                        focus_in(list);
                                    }
                                })
                                .flex_col()
                                .gap(px(t.space.s0_5));
                            for item in items.iter() {
                                rows = rows.child(entry(item, on_select.clone()));
                            }
                            rows
                        })),
                ),
            );
        }
        apply_style(row, self.style).into_element()
    }
}

fn entry(item: &MenubarItem, on_select: Option<Rc<dyn Fn(SharedString)>>) -> AnyElement {
    let t = theme();
    if item.separator {
        return divider().my(px(t.space.s1)).into_element();
    }
    let color = if item.disabled {
        token_color(|c| c.menu_text_disabled)
    } else if item.danger {
        token_color(|c| c.menu_danger_text)
    } else {
        token_color(|c| c.menu_text)
    };
    let lit = if item.danger {
        token_color(|c| c.menu_danger_background_hover)
    } else {
        token_color(|c| c.menu_item_background_hover)
    };
    let id = item.id.clone();
    nsh_base::menu_item()
        .disabled(item.disabled)
        .destructive(item.danger)
        .flex_row()
        .items_center()
        .justify_between()
        .gap(px(t.space.s4))
        .min_h(px(sizes().control_sm))
        .px(px(t.space.s2))
        .rounded(px(t.radius.sm))
        .hover(move |st| st.bg(lit))
        .focus(move |st| st.bg(lit))
        .on_select(move || {
            if let Some(cb) = &on_select {
                cb(id.clone());
            }
        })
        .child(
            text(item.label.clone())
                .typography(t.typography.body)
                .text_color(color),
        )
        .children(item.shortcut.clone().map(Kbd::new))
        .into_element()
}
