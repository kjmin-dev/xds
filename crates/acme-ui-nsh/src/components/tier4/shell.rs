//! How an [`AppShell`] lays its parts out: by its own width, clear of the device's edges, with
//! its drawer over the page.

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::watch_measure;
use nsh_core::prelude::*;

use super::layer::layer;
use super::{AppShell, SizeClass};
use crate::a11y::apply_style;
use crate::components::buttons::{ButtonVariant, ControlSize, icon_button};
use crate::direction;
use crate::labels::labels;
use crate::theme::{Input, TypographyExt as _, input, theme, token_color};

/// How wide a drawer is, and how much of a narrow window it leaves to the page behind it.
const DRAWER_WIDTH: f32 = 320.0;
const DRAWER_SHARE: f32 = 0.85;

/// How far the device's own edges (a status bar, a home indicator) reach into the shell.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
struct Edges {
    top: f32,
    right: f32,
    bottom: f32,
    left: f32,
}

impl Edges {
    /// What of `inset` reaches into `shell`, a part of the view `room` that has those insets: a
    /// shell in a card in the middle of a page is clear of all of them.
    fn within(shell: Bounds<Points>, room: Size<Points>, inset: EdgeInsets) -> Self {
        let reach = |inset: Points, distance: f32| (inset.0 - distance.max(0.0)).max(0.0);
        let (x, y) = (shell.origin.x.0, shell.origin.y.0);
        Self {
            top: reach(inset.top, y),
            right: reach(inset.right, room.width.0 - x - shell.size.width.0),
            bottom: reach(inset.bottom, room.height.0 - y - shell.size.height.0),
            left: reach(inset.left, x),
        }
    }
}

/// A landmark for getting around the app, named as one.
fn navigation(part: AnyElement) -> View {
    view()
        .role(AccessibilityRole::Navigation)
        .label(labels().navigation)
        .child(part)
}

impl IntoElement for AppShell {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let lbl = labels();
        let given = self.size_class;
        let measured = signal(None::<SizeClass>);
        // Until it is laid out, the form its device most likely has.
        let likely = if input() == Input::Touch {
            SizeClass::Compact
        } else {
            SizeClass::Expanded
        };
        let class = computed(move || {
            given
                .get()
                .fixed()
                .or_else(|| measured.get())
                .unwrap_or(likely)
        });
        let shell = element_ref();
        let place = signal(None::<(Bounds<Points>, Size<Points>)>);
        watch_measure(
            move || shell.node(),
            move |at, room| {
                let next = Some((Bounds::new(at.page, at.frame.size), room));
                if place.get_untracked() != next {
                    place.set(next);
                }
            },
        );
        let edges = computed(move || {
            place.get().map_or_else(Edges::default, |(shell, room)| {
                Edges::within(shell, room, safe_area())
            })
        });

        let has_rail = self.navigation_rail.is_some();
        let has_sidebar = self.sidebar.is_some();
        let has_tab_bar = self.tab_bar.is_some();
        let shows_rail = computed(move || match class.get() {
            SizeClass::Compact => false,
            SizeClass::Medium => has_rail,
            SizeClass::Expanded => has_rail && !has_sidebar,
        });
        let shows_sidebar = computed(move || match class.get() {
            SizeClass::Compact => false,
            SizeClass::Medium => has_sidebar && !has_rail,
            SizeClass::Expanded => has_sidebar,
        });
        // An app that has only a tab bar is not left without its navigation.
        let shows_tab_bar = computed(move || {
            has_tab_bar && (class.get() == SizeClass::Compact || (!has_rail && !has_sidebar))
        });
        let has_drawer = self.drawer.is_some();
        // What a compact shell has no room for and nothing else stands in for.
        let sidebar_in_drawer = computed(move || {
            !has_drawer && has_sidebar && !has_tab_bar && class.get() == SizeClass::Compact
        });
        let drawer_open = Rc::new(self.drawer_open);
        let on_drawer = self.on_drawer_open_change;

        let on_size_class_change = self.on_size_class_change;
        let mut root = view()
            .element_ref(&shell)
            .on_layout(move |at: &Bounds<Points>| {
                // Hidden (a closed tab's page), it has no size of its own to report.
                if at.size.width.0 <= 0.0 {
                    return;
                }
                let now = SizeClass::of(at.size.width.0);
                if measured.get_untracked() != Some(now) {
                    measured.set(Some(now));
                    if let Some(on_change) = &on_size_class_change {
                        on_change(now);
                    }
                }
            })
            .flex_col()
            .w_full()
            .pl(move || px(edges.get().left))
            .pr(move || px(edges.get().right))
            .bg(token_color(|c| c.background_base))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .rounded(px(t.radius.md))
            .overflow_hidden();

        let header = if let Some(top_bar) = self.top_bar {
            Some(top_bar)
        } else {
            self.title.map(|title| {
                let on_toggle = on_drawer.clone();
                let open = Rc::clone(&drawer_open);
                let menu = lbl.navigation.clone();
                view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s4))
                    .py(px(t.space.s3))
                    .border_b_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(when(
                        move || has_drawer || sidebar_in_drawer.get(),
                        move || {
                            let mut toggle = icon_button(tokens::Icon::Menu, menu.clone())
                                .variant(ButtonVariant::Ghost)
                                .control_size(ControlSize::Sm);
                            if let Some(cb) = on_toggle.clone() {
                                let open = Rc::clone(&open);
                                toggle = toggle.on_press(move || cb(!untracked(|| open.get())));
                            }
                            toggle.into_element()
                        },
                    ))
                    .child(
                        text(title)
                            .role(AccessibilityRole::Header)
                            .flex_1()
                            .truncate()
                            .typography(t.typography.body_strong)
                            .text_color(token_color(|c| c.text_primary)),
                    )
                    .into_element()
            })
        };
        let has_header = header.is_some();
        if let Some(header) = header {
            root = root.child(
                view()
                    .bg(token_color(|c| c.background_surface))
                    .pt(move || px(edges.get().top))
                    .child(header),
            );
        }

        let mut middle = view()
            .flex_row()
            .flex_1()
            .w_full()
            .min_w(px(0.0))
            .min_h(px(0.0))
            .pt(move || px(if has_header { 0.0 } else { edges.get().top }))
            .pb(move || {
                px(if shows_tab_bar.get() {
                    0.0
                } else {
                    edges.get().bottom
                })
            });
        if let Some(rail) = self.navigation_rail {
            // What the class has no room for is hidden rather than taken away, so the state of
            // what it holds survives the change.
            middle = middle
                .child(navigation(rail).style_when(move || !shows_rail.get(), |st| st.hidden()));
        }
        let sidebar = self.sidebar;
        if let Some(sidebar) = sidebar.clone() {
            // The drawer draws it too, so it is made where it shows.
            middle = middle.child(when(
                move || shows_sidebar.get(),
                move || navigation(sidebar()),
            ));
        }
        root = root.child(
            middle.child(
                view()
                    .flex_col()
                    .flex_1()
                    .min_w(px(0.0))
                    .p(px(t.space.s4))
                    .gap(px(t.space.s3))
                    .children(self.children),
            ),
        );
        if let Some(tab_bar) = self.tab_bar {
            root = root.child(
                navigation(tab_bar)
                    .bg(token_color(|c| c.background_surface))
                    .pb(move || px(edges.get().bottom))
                    .style_when(move || !shows_tab_bar.get(), |st| st.hidden()),
            );
        }

        if let Some(held) = self.drawer.or(sidebar) {
            let close: Rc<dyn Fn()> = Rc::new(move || {
                if let Some(cb) = &on_drawer {
                    cb(false);
                }
            });
            let cancel = Rc::clone(&close);
            root = root.child(layer(
                move || drawer_open.get() && (has_drawer || sidebar_in_drawer.get()),
                cancel,
                move || drawer(held(), Rc::clone(&close)),
            ));
        }
        apply_style(root, self.style).into_element()
    }
}

/// The drawer at the start of the window, over the rest of it.
fn drawer(content: AnyElement, close: Rc<dyn Fn()>) -> AnyElement {
    let t = theme();
    let lbl = labels();
    let dismiss = Rc::clone(&close);
    let mut panel = view()
        .role(AccessibilityRole::Dialog)
        .label(lbl.navigation)
        .flex_col()
        .w(px(DRAWER_WIDTH))
        .max_w(relative(DRAWER_SHARE))
        .h_full()
        .pt_safe_area()
        .pb_safe_area()
        .bg(token_color(|c| c.background_surface))
        .border_color(token_color(|c| c.border_default));
    panel = if direction().is_rtl() {
        panel.pr_safe_area().border_l_1()
    } else {
        panel.pl_safe_area().border_r_1()
    };
    view()
        .flex_1()
        .flex_row()
        .bg(token_color(|c| c.scrim))
        .child(
            panel
                .child(
                    view().flex_row().justify_end().p(px(t.space.s2)).child(
                        icon_button(tokens::Icon::X, lbl.close)
                            .variant(ButtonVariant::Ghost)
                            .control_size(ControlSize::Sm)
                            .on_press(move || close()),
                    ),
                )
                .child(
                    scroll()
                        .flex_1()
                        .w_full()
                        .child(view().px(px(t.space.s3)).pb(px(t.space.s3)).child(content)),
                ),
        )
        .child(
            view()
                .test_id("drawer-scrim")
                .flex_1()
                .h_full()
                // The pointer's alone: the close button is what the keyboard and a screen
                // reader find.
                .focusable(false)
                .accessibility_elements_hidden(true)
                .on_press(move || dismiss()),
        )
        .into_element()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(x: f32, y: f32, width: f32, height: f32) -> Bounds<Points> {
        Bounds::new(point(px(x), px(y)), Size::new(px(width), px(height)))
    }

    #[test]
    fn only_a_shell_at_the_edge_of_the_screen_makes_room_for_it() {
        let phone = Size::new(px(390.0), px(844.0));
        let notch = EdgeInsets {
            top: px(47.0),
            right: px(0.0),
            bottom: px(34.0),
            left: px(0.0),
        };
        let full = Edges::within(at(0.0, 0.0, 390.0, 844.0), phone, notch);
        assert_eq!((full.top, full.bottom), (47.0, 34.0));
        let card = Edges::within(at(16.0, 200.0, 358.0, 300.0), phone, notch);
        assert_eq!(card, Edges::default());
        // Below a bar that already stands clear of the clock.
        let below = Edges::within(at(0.0, 40.0, 390.0, 804.0), phone, notch);
        assert_eq!((below.top, below.bottom), (7.0, 34.0));
    }
}
