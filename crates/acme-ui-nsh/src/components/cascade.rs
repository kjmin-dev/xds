//! The rows that a [`Menu`](crate::Menu) under a pointer and a [`Menubar`](crate::Menubar) share,
//! and the submenus those rows open. `nsh_base::submenu` places a submenu beside its row, waits
//! for the pointer to rest and lets it cross the rows between. Which are open is kept here, so that
//! Left and Right go into them and out of them the way the text runs: NSH's own do not mirror.

use std::rc::Rc;

use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

use super::media::{IconSize, icon};
use super::overlays::MenuEntry;
use super::tier4::focus_in;
use super::typography::{Kbd, divider};
use crate::direction;
use crate::theme::{TypographyExt as _, box_shadow, sizes, theme, token_color};
use acme_tokens as tokens;

/// The narrowest a menu is.
const MENU_WIDTH: f32 = 180.0;
/// How wide the line around a menu is.
const BORDER: f32 = 1.0;

/// A row on the way to another: its place in its menu, and where it is drawn.
#[derive(Clone, Copy, PartialEq)]
struct Step {
    index: usize,
    row: ElementRef,
}

/// The row that has the keyboard's focus.
#[derive(Clone, PartialEq)]
struct Focused {
    /// The rows that opened the menus it is in, and itself at the end.
    steps: Rc<[Step]>,
    /// The rows of its submenu, if it has one that can be opened.
    opens: Option<ElementRef>,
}

/// The menus that open from one control.
#[derive(Clone, Copy)]
pub(crate) struct Cascade {
    /// The rows whose submenus are open, each by its place in the menu before it.
    open: Signal<Vec<usize>>,
    focused: Signal<Option<Focused>>,
    /// The menu whose first item takes the focus once it is drawn, by the rows that opened it.
    first: Stored<Option<Vec<usize>>>,
}

fn places(steps: &[Step]) -> Vec<usize> {
    steps.iter().map(|step| step.index).collect()
}

impl Cascade {
    pub(crate) fn new() -> Self {
        Self {
            open: signal(Vec::new()),
            focused: signal(None),
            first: stored(None),
        }
    }

    /// The menu that opens next starts with the focus on its first item, as a key opens it.
    pub(crate) fn enter_first(self) {
        self.first.replace(Some(Vec::new()));
    }

    /// Closes the submenus, as the menu itself opens or closes.
    pub(crate) fn reset(self) {
        self.open.set(Vec::new());
        self.focused.set(None);
    }

    /// Goes into the submenu of the row with the focus where the key points `onward`, or back out
    /// of the submenu that the row is in. Returns whether there was one.
    pub(crate) fn turn(self, onward: bool) -> bool {
        let Some(focused) = self.focused.get_untracked() else {
            return false;
        };
        let steps = &focused.steps;
        if onward {
            let Some(rows) = focused.opens else {
                return false;
            };
            let path = places(steps);
            if self.open.with_untracked(|open| open.starts_with(&path)) {
                // The pointer opened it, and the focus stayed on its row.
                focus_in(rows);
            } else {
                self.first.replace(Some(path.clone()));
                self.open.set(path);
            }
            return true;
        }
        let Some((_, before)) = steps.split_last() else {
            return false;
        };
        let Some(from) = before.last() else {
            return false;
        };
        self.open.update(|open| open.truncate(before.len() - 1));
        from.row.focus();
        true
    }

    /// Calls `run` for the keys that go sideways while `shown` holds, with whether they point
    /// onward. Before the keys that NSH binds for the row with the focus.
    pub(crate) fn bind_keys(shown: impl Fn() -> bool + 'static, run: impl Fn(bool) + 'static) {
        let run = Rc::new(run);
        effect(move || {
            if !shown() {
                return;
            }
            let rtl = direction().is_rtl();
            for key in ["left", "right"] {
                let run = Rc::clone(&run);
                on_key_with(
                    key,
                    KeyOptions {
                        repeat: true,
                        for_focus: true,
                        over_focused: nsh_core::keymap::OverFocused::Always,
                        ..KeyOptions::default()
                    },
                    move |_| run((key == "right") != rtl),
                );
            }
        });
    }

    /// The rows of the menu itself.
    pub(crate) fn rows(self, label: Option<SharedString>, entries: &Rc<[MenuEntry]>) -> AnyElement {
        self.menu(label, entries, &Rc::from([]), element_ref(), |_, _| {})
    }

    /// The rows of the menu that `steps` opened, in `list`. `laid_out` hears how wide they
    /// are.
    fn menu(
        self,
        label: Option<SharedString>,
        entries: &Rc<[MenuEntry]>,
        steps: &Rc<[Step]>,
        list: ElementRef,
        laid_out: impl Fn(ElementRef, Points) + 'static,
    ) -> AnyElement {
        let t = theme();
        let path = places(steps);
        let width = signal(Points::ZERO);
        let mut rows = view()
            .element_ref(&list)
            .on_layout(move |frame: &Bounds<Points>| {
                width.set(frame.size.width);
                laid_out(list, frame.size.width);
                let entered = self
                    .first
                    .with(|first| first.take_if(|first| *first == path).is_some());
                if entered {
                    focus_in(list);
                }
            })
            .flex_col()
            .gap(px(t.space.s0_5));
        if let Some(label) = label {
            rows = rows.role(AccessibilityRole::Menu).label(label);
        }
        for (index, entry) in entries.iter().enumerate() {
            rows = rows.child(self.entry(entry, steps, index, (list, width)));
        }
        rows.into_element()
    }

    /// A row of the menu whose rows are in `outer`, and how wide those are.
    fn entry(
        self,
        entry: &MenuEntry,
        steps: &Rc<[Step]>,
        index: usize,
        outer: (ElementRef, Signal<Points>),
    ) -> AnyElement {
        let t = theme();
        let row = element_ref();
        let steps: Rc<[Step]> = steps.iter().copied().chain([Step { index, row }]).collect();
        let submenu = match entry {
            MenuEntry::Separator => return divider().my(px(t.space.s1)).into_element(),
            MenuEntry::Item(item) => {
                let on_select = item.on_select.clone();
                let mut line = Line {
                    icon: item.icon,
                    disabled: item.disabled,
                    danger: item.danger,
                    ..Line::new(item.label.clone())
                };
                line.end = item
                    .shortcut
                    .clone()
                    .map(|keys| Kbd::new(keys).into_element())
                    .into_iter()
                    .chain(item.selected.then(|| line.mark(tokens::Icon::Check)))
                    .collect();
                let selected = item.selected;
                return choice()
                    .selected(selected)
                    .item(self.line(line, &steps, None).on_select(move || {
                        if let Some(on_select) = &on_select {
                            on_select();
                        }
                    }))
                    .into_element();
            }
            MenuEntry::Submenu(submenu) => submenu,
        };
        let mut line = Line {
            icon: submenu.icon,
            disabled: submenu.disabled,
            ..Line::new(submenu.label.clone())
        };
        line.end = vec![line.mark(tokens::Icon::ChevronRight)];
        let list = element_ref();
        let gap = signal(Points::ZERO);
        let rtl = direction().is_rtl();
        let path: Rc<[usize]> = places(&steps).into();
        let depth = path.len();
        let shown = {
            let path = Rc::clone(&path);
            move || self.open.with(|open| open.starts_with(&path))
        };
        let lit = shown.clone();
        let trigger = self
            .line(line, &steps, (!submenu.disabled).then_some(list))
            .style_when(lit, |st| {
                st.bg(token_color(|c| c.menu_item_background_hover))
            });
        let label = submenu.label.clone();
        let entries: Rc<[MenuEntry]> = submenu.entries.as_slice().into();
        nsh_base::submenu()
            .open(move || Some(shown()))
            .disabled(submenu.disabled)
            .offset(gap)
            .on_open_change(move |event: &nsh_base::SubmenuEvent| {
                let nsh_base::SubmenuEvent::OpenChange(next, _) = *event;
                if next {
                    self.open.set(path.to_vec());
                } else {
                    self.open.update(|open| {
                        if open.starts_with(&path) {
                            open.truncate(depth - 1);
                        }
                    });
                }
            })
            .trigger(trigger)
            .child(dynamic(move || {
                self.menu(
                    Some(label.clone()),
                    &entries,
                    &steps,
                    list,
                    move |rows, own| {
                        if rtl {
                            put_on_the_left(outer, (rows, own), gap);
                        }
                    },
                )
            }))
            .into_element()
    }

    /// A row, which says when it has the focus. `opens` are the rows of its submenu.
    fn line(
        self,
        line: Line,
        steps: &Rc<[Step]>,
        opens: Option<ElementRef>,
    ) -> nsh_base::MenuItemElement {
        let t = theme();
        let color = line.color();
        let lit = if line.danger {
            token_color(|c| c.menu_danger_background_hover)
        } else {
            token_color(|c| c.menu_item_background_hover)
        };
        let focused = Focused {
            steps: Rc::clone(steps),
            opens,
        };
        let row = steps[steps.len() - 1].row;
        row.on_focus_in(move || self.focused.set(Some(focused.clone())));
        nsh_base::menu_item()
            .element_ref(&row)
            .disabled(line.disabled)
            .destructive(line.danger)
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .min_h(px(sizes().control_sm))
            .px(px(t.space.s2))
            .rounded(px(t.radius.sm))
            .hover(move |st| st.bg(lit))
            .focus(move |st| st.bg(lit))
            .children(line.icon.map(|name| line.mark(name)))
            .child(
                text(line.label)
                    .flex_1()
                    .typography(t.typography.body)
                    .text_color(color),
            )
            .children(line.end)
    }
}

/// Puts the submenu that holds the rows of `own` on the left of the menu that holds those of
/// `outer`, where there is room. NSH tries the right first whichever way the text runs, and takes
/// no side: a gap back over both menus is what leads to the left.
fn put_on_the_left(
    (outer, width): (ElementRef, Signal<Points>),
    (rows, own): (ElementRef, Points),
    gap: Signal<Points>,
) {
    // What a menu has around its rows, on both sides.
    let around = Points((theme().space.s1 + BORDER) * 2.0);
    let own = own + around;
    // As the submenu is laid out, so that it is never drawn on the right.
    gap.set(Points::ZERO - (width.get_untracked() + around + own));
    spawn(async move {
        let (Some(menu), Some(there)) = (outer.measure().await, rows.measure().await) else {
            return;
        };
        // The edge of the screen held it back, over the menu.
        if (there.page.x - (menu.page.x - own)).0.abs() > 1.0 {
            gap.set(Points::ZERO);
        }
    });
}

/// The props of [`Choice`].
#[derive(Debug, Clone, PartialEq, Props)]
pub(crate) struct ChoiceProps {
    /// It is the current choice.
    selected: Prop<bool>,
    item: Prop<Option<Slot>>,
}

/// An item of a menu that says whether it is the current choice, which NSH's own does not.
#[component]
fn Choice(props: ChoiceProps, _cx: Scope<NoEvent>) -> impl IntoElement {
    props.item.place(move |item| {
        item.accessibility_state(move || AccessibilityState {
            selected: props.selected.get(),
            ..AccessibilityState::default()
        })
    })
}

/// What a row shows.
struct Line {
    label: SharedString,
    icon: Option<tokens::Icon>,
    danger: bool,
    disabled: bool,
    /// What is at its end.
    end: Vec<AnyElement>,
}

impl Line {
    const fn new(label: SharedString) -> Self {
        Self {
            label,
            icon: None,
            danger: false,
            disabled: false,
            end: Vec::new(),
        }
    }

    fn color(&self) -> AdaptiveColor {
        if self.disabled {
            token_color(|c| c.menu_text_disabled)
        } else if self.danger {
            token_color(|c| c.menu_danger_text)
        } else {
            token_color(|c| c.menu_text)
        }
    }

    fn mark(&self, name: tokens::Icon) -> AnyElement {
        icon(name)
            .icon_size(IconSize::Sm)
            .directional(name == tokens::Icon::ChevronRight)
            .text_color(if self.disabled || self.danger {
                self.color()
            } else {
                token_color(|c| c.menu_icon)
            })
            .into_element()
    }
}

/// The surface of a menu, which its submenus take too.
pub(crate) fn surface(style: StyleRefinement) -> StyleRefinement {
    let t = theme();
    style
        .min_w(px(MENU_WIDTH))
        .p(px(t.space.s1))
        .rounded(px(t.radius.md))
        .bg(token_color(|c| c.menu_background))
        .border(px(BORDER))
        .border_color(token_color(|c| c.menu_border))
        .shadow([box_shadow(t.shadow.overlay)])
}
