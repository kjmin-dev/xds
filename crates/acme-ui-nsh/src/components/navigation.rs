//! The bars of an app a finger moves through: [`TopBar`], [`TabBar`] and [`NavigationRail`].
//!
//! `design/components.json` has them on the touch clients only, and this client is one where
//! it runs on iOS and Android. They draw on a desktop too, at the pointer sizes, for an app
//! that keeps one shell everywhere; the pointer's own are [`Tabs`](crate::Tabs) and
//! [`Sidebar`](crate::Sidebar).

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::geometry::Axis;
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::glass::{Surface, SurfaceExt as _};
use crate::components::media::{IconSize, icon};
use crate::labels::labels;
use crate::theme::{TypographyExt as _, box_shadow, sizes, theme, token_color};

/// How far outside a control of `size` presses still count, so that it reacts over the
/// smallest touch target whatever it looks like.
fn reach(size: f32) -> EdgeInsets {
    let short = (sizes().target_min - size).max(0.0) / 2.0;
    EdgeInsets::all(px(short))
}

/// The bar at the top of a screen: where the person is, and the way back. It has the page's
/// color and no line under it, so the content scrolls up to it without a seam. The app keeps
/// it clear of the status bar (`pt_safe_area`).
pub struct TopBar {
    title: SharedString,
    back_label: Option<SharedString>,
    trailing: Option<AnyElement>,
    surface: Surface,
    on_back: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl TopBar {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            title: title.into(),
            back_label: None,
            trailing: None,
            surface: Surface::Solid,
            on_back: None,
            style: StyleRefinement::default(),
        }
    }

    /// Names the back button for a screen reader: `back` of the labels unless set.
    pub fn back_label(mut self, label: impl Into<SharedString>) -> Self {
        self.back_label = Some(label.into());
        self
    }

    /// Drawn at the far side: the screen's own action.
    pub fn trailing(mut self, trailing: impl IntoElement) -> Self {
        self.trailing = Some(trailing.into_element());
        self
    }

    pub const fn surface(mut self, surface: Surface) -> Self {
        self.surface = surface;
        self
    }

    /// Shows the back button, and is called when it is pressed.
    pub fn on_back(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_back = Some(Rc::new(handler));
        self
    }
}

styled_root!(TopBar);

impl IntoElement for TopBar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let surface = self.surface;
        let mut bar = view()
            .flex_row()
            .items_center()
            .gap(px(t.space.s3))
            .w_full()
            .h(px(s.bar))
            .px(px(t.space.s4))
            .surface(surface, token_color(|c| c.top_bar_background), false);

        if let Some(on_back) = self.on_back {
            let label = self.back_label.unwrap_or_else(|| labels().back);
            bar = bar.child(
                // The circle is the size of a small control, so it lines up with the page's
                // edge; the area that reacts is the touch target around it.
                nsh_base::button()
                    .accessibility_label(Some(label))
                    .hit_slop(reach(s.control_sm))
                    .size(px(s.control_sm))
                    .items_center()
                    .justify_center()
                    .rounded_full()
                    .bg(token_color(|c| c.top_bar_action_background))
                    .hover(|st| st.bg(token_color(|c| c.control_hover)))
                    .active(move |st| {
                        st.bg(token_color(|c| c.control_pressed))
                            .scale(t.motion.press_scale)
                    })
                    .focus_visible(|st| st.border_2().border_color(token_color(|c| c.border_focus)))
                    .on_press(move |(): &()| on_back())
                    .child(
                        icon(tokens::Icon::ChevronLeft)
                            .icon_size(IconSize::Md)
                            .directional(true)
                            .text_color(token_color(|c| c.top_bar_action)),
                    ),
            );
        }

        bar = bar.child(
            text(self.title)
                .role(AccessibilityRole::Header)
                .flex_1()
                .truncate()
                .typography(t.typography.heading)
                .text_color(surface.foreground(token_color(|c| c.top_bar_text))),
        );
        if let Some(trailing) = self.trailing {
            bar = bar.child(trailing);
        }
        apply_style(bar, self.style).into_element()
    }
}

/// One destination of a [`TabBar`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TabBarItem {
    pub value: SharedString,
    pub label: SharedString,
    /// Drawn above the label, in the color of its tab.
    pub icon: tokens::Icon,
}

impl TabBarItem {
    pub fn new(
        value: impl Into<SharedString>,
        label: impl Into<SharedString>,
        icon: tokens::Icon,
    ) -> Self {
        Self {
            value: value.into(),
            label: label.into(),
            icon,
        }
    }
}

/// One destination of a [`NavigationRail`].
pub type NavigationRailItem = TabBarItem;

/// The destinations of a tab bar or a rail, as the tabs of one list that runs along `axis`:
/// in a row each takes an equal share of it, and in a column its own height.
fn destinations(
    items: Vec<TabBarItem>,
    active: Signal<SharedString>,
    on_change: Option<&Rc<dyn Fn(SharedString)>>,
    surface: Surface,
    axis: Axis,
) -> Vec<AnyElement> {
    let t = theme();
    let s = sizes();
    items
        .into_iter()
        .map(|item| {
            let selected = item.value.clone();
            let colored = item.value.clone();
            let labelled = item.value.clone();
            let pressed = item.value;
            let on_change = on_change.cloned();
            let rest = surface.foreground(token_color(|c| c.tab_bar_text));
            let color = move |value: &SharedString| {
                if active.with(|now| now == value) {
                    token_color(|c| c.tab_bar_text_selected)
                } else {
                    rest
                }
            };
            let tab = nsh_base::tab()
                .selected(move || active.with(|now| *now == selected))
                .flex_col()
                .items_center()
                .justify_center()
                .gap(px(t.space.s0_5))
                .min_h(px(s.target_min))
                .px(px(t.space.s2))
                .rounded_full();
            // The pill's shape marks the selected destination, so color is not the only
            // signal. Named in full: a tab's own `selected` is the state, not its style.
            let mut tab = Styled::selected(tab, |st| {
                st.bg(token_color(|c| c.tab_bar_selected_background))
            })
            .hover(|st| {
                st.bg(token_color(|c| c.button_ghost_background_hover))
                    .selected(|st| st.bg(token_color(|c| c.accent_subtle_hover)))
            })
            .active(|st| {
                st.bg(token_color(|c| c.button_ghost_background_pressed))
                    .selected(|st| st.bg(token_color(|c| c.accent_subtle_pressed)))
            });
            tab = tab
                .focus_visible(|st| st.border_2().border_color(token_color(|c| c.border_focus)))
                .on_press(move |(): &()| {
                    if active.with_untracked(|now| *now != pressed) {
                        active.set(pressed.clone());
                        if let Some(on_change) = &on_change {
                            on_change(pressed.clone());
                        }
                    }
                })
                .child(
                    icon(item.icon)
                        .icon_size(IconSize::Lg)
                        .text_color(move || color(&colored)),
                )
                .child(
                    text(item.label)
                        .truncate()
                        .typography(t.typography.footnote)
                        .text_color(move || color(&labelled)),
                );
            tab = match axis {
                Axis::Horizontal => tab.flex_1().h_full(),
                Axis::Vertical => tab.w_full().py(px(t.space.s1)),
            };
            tab.into_element()
        })
        .collect()
}

/// The value a bar starts at: the app's, or its first destination's when no destination has
/// it.
fn starting(items: &[TabBarItem], value: SharedString) -> SharedString {
    if items.iter().any(|item| item.value == value) {
        value
    } else {
        items.first().map_or(value, |item| item.value.clone())
    }
}

/// The bar that switches between the three to five main places of an app: a capsule that
/// floats over the bottom of the screen. The app gives it its margins, at the sides and below
/// it, above the bottom safe area (`pb_safe_area`).
pub struct TabBar {
    items: Vec<TabBarItem>,
    value: SharedString,
    surface: Surface,
    label: Option<SharedString>,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl TabBar {
    pub fn new(
        items: impl IntoIterator<Item = TabBarItem>,
        value: impl Into<SharedString>,
    ) -> Self {
        Self {
            items: items.into_iter().collect(),
            value: value.into(),
            surface: Surface::Solid,
            label: None,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn surface(mut self, surface: Surface) -> Self {
        self.surface = surface;
        self
    }

    /// Names the tab bar for a screen reader.
    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(TabBar);

impl IntoElement for TabBar {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        // The gap between the capsule's edge and its destinations.
        let inset = t.space.s1;
        let active = signal(starting(&self.items, self.value));
        let mut list = nsh_base::tabs()
            .orientation(Some(Axis::Horizontal))
            .flex_row()
            .w_full()
            // A minimum, not a fixed height: the labels grow with the system's text size.
            .min_h(px(s.bar + inset * 2.0))
            .p(px(inset))
            .rounded_full()
            .surface(self.surface, token_color(|c| c.tab_bar_background), false);
        if self.surface == Surface::Solid {
            list = list
                .border(px(t.border.width_thin))
                .border_color(token_color(|c| c.tab_bar_border))
                .shadow([box_shadow(t.shadow.raised)]);
        }
        if let Some(label) = self.label {
            list = list.accessibility_label(Some(label));
        }
        list = list.children(destinations(
            self.items,
            active,
            self.on_change.as_ref(),
            self.surface,
            Axis::Horizontal,
        ));
        apply_style(view().w_full().child(list), self.style).into_element()
    }
}

/// The main places of an app down the leading edge of a tablet or an unfolded screen, between
/// [`TabBar`] on a phone and [`Sidebar`](crate::Sidebar) where there is more room.
pub struct NavigationRail {
    items: Vec<NavigationRailItem>,
    value: SharedString,
    label: Option<SharedString>,
    header: Option<AnyElement>,
    footer: Option<AnyElement>,
    surface: Surface,
    on_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl NavigationRail {
    pub fn new(
        items: impl IntoIterator<Item = NavigationRailItem>,
        value: impl Into<SharedString>,
    ) -> Self {
        Self {
            items: items.into_iter().collect(),
            value: value.into(),
            label: None,
            header: None,
            footer: None,
            surface: Surface::Solid,
            on_change: None,
            style: StyleRefinement::default(),
        }
    }

    /// Names the rail for a screen reader.
    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    /// Pinned above the destinations: a brand mark or the screen's main action.
    pub fn header(mut self, header: impl IntoElement) -> Self {
        self.header = Some(header.into_element());
        self
    }

    /// Pinned at the bottom of the rail: settings or an account.
    pub fn footer(mut self, footer: impl IntoElement) -> Self {
        self.footer = Some(footer.into_element());
        self
    }

    pub const fn surface(mut self, surface: Surface) -> Self {
        self.surface = surface;
        self
    }

    pub fn on_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(NavigationRail);

impl IntoElement for NavigationRail {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let active = signal(starting(&self.items, self.value));
        let mut rail = view()
            .flex_col()
            .items_center()
            .gap(px(t.space.s3))
            .w(px(s.sidebar_rail))
            .h_full()
            .px(px(t.space.s2))
            .py(px(t.space.s3))
            .surface(self.surface, token_color(|c| c.tab_bar_background), false);
        rail = match self.surface {
            // A line at its far side sets the rail off the page; glass has its own border.
            Surface::Solid => rail
                .border_e(px(t.border.width_thin))
                .border_e_color(token_color(|c| c.tab_bar_border)),
            Surface::Glass => rail.rounded(px(t.radius.xl)),
        };

        if let Some(header) = self.header {
            rail = rail.child(header);
        }
        let mut list = nsh_base::tabs()
            .orientation(Some(Axis::Vertical))
            .flex_col()
            .items_center()
            .gap(px(t.space.s1))
            .w_full()
            .flex_1();
        if let Some(label) = self.label {
            list = list.accessibility_label(Some(label));
        }
        rail = rail.child(list.children(destinations(
            self.items,
            active,
            self.on_change.as_ref(),
            self.surface,
            Axis::Vertical,
        )));
        if let Some(footer) = self.footer {
            rail = rail.child(footer);
        }
        apply_style(rail, self.style).into_element()
    }
}
