//! Responsive application chrome composing top bar, sidebar, navigation rail, tab bar, drawer,
//! and main content slots.

use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    AnyElement, App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::color;
use crate::direction;
use crate::palette;
use crate::theme;

type DrawerOpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;

/// Top-level application layout shell.
#[derive(IntoElement)]
pub struct AppShell {
    id: ElementId,
    title: Option<SharedString>,
    top_bar: Option<AnyElement>,
    sidebar: Option<AnyElement>,
    navigation_rail: Option<AnyElement>,
    tab_bar: Option<AnyElement>,
    drawer: Option<AnyElement>,
    drawer_open: bool,
    on_drawer_open_change: Option<DrawerOpenChangeHandler>,
    children: Vec<AnyElement>,
    style: StyleRefinement,
}

impl AppShell {
    pub fn new(id: impl Into<ElementId>) -> Self {
        Self {
            id: id.into(),
            title: None,
            top_bar: None,
            sidebar: None,
            navigation_rail: None,
            tab_bar: None,
            drawer: None,
            drawer_open: false,
            on_drawer_open_change: None,
            children: Vec::new(),
            style: StyleRefinement::default(),
        }
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn top_bar(mut self, top_bar: impl IntoElement) -> Self {
        self.top_bar = Some(top_bar.into_any_element());
        self
    }

    pub fn sidebar(mut self, sidebar: impl IntoElement) -> Self {
        self.sidebar = Some(sidebar.into_any_element());
        self
    }

    pub fn navigation_rail(mut self, navigation_rail: impl IntoElement) -> Self {
        self.navigation_rail = Some(navigation_rail.into_any_element());
        self
    }

    pub fn tab_bar(mut self, tab_bar: impl IntoElement) -> Self {
        self.tab_bar = Some(tab_bar.into_any_element());
        self
    }

    pub fn drawer(mut self, drawer: impl IntoElement) -> Self {
        self.drawer = Some(drawer.into_any_element());
        self
    }

    pub const fn drawer_open(mut self, drawer_open: bool) -> Self {
        self.drawer_open = drawer_open;
        self
    }

    pub fn on_drawer_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_drawer_open_change = Some(Rc::new(handler));
        self
    }
}

impl ParentElement for AppShell {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.children.extend(elements);
    }
}

impl Styled for AppShell {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for AppShell {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);
        let on_drawer_open_change = self.on_drawer_open_change;

        let header = if let Some(bar) = self.top_bar {
            Some(
                div()
                    .flex_none()
                    .border_b(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .bg(color(c.background_surface))
                    .child(bar),
            )
        } else {
            self.title.map(|title| {
                div()
                    .flex_none()
                    .px(px(t.space.s4))
                    .py(px(t.space.s3))
                    .border_b(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .bg(color(c.background_surface))
                    .typography(t.typography.heading)
                    .text_color(color(c.text_primary))
                    .child(title)
            })
        };

        let body = div()
            .flex()
            .flex_row_in(dir)
            .flex_1()
            .min_h(px(0.0))
            .when_some(self.navigation_rail, |el, rail| {
                el.child(
                    div()
                        .flex_none()
                        .border_r(px(t.border.width_thin))
                        .border_color(color(c.border_default))
                        .bg(color(c.background_surface))
                        .child(rail),
                )
            })
            .when_some(self.sidebar, |el, sidebar| {
                el.child(
                    div()
                        .flex_none()
                        .border_r(px(t.border.width_thin))
                        .border_color(color(c.border_default))
                        .bg(color(c.background_surface))
                        .child(sidebar),
                )
            })
            .child(
                div()
                    .flex_1()
                    .min_w(px(0.0))
                    .p(px(t.space.s4))
                    .children(self.children),
            );

        let mut root = div()
            .id(self.id)
            .role(Role::Region)
            .relative()
            .flex()
            .flex_col()
            .w_full()
            .rounded(px(t.radius.md))
            .border(px(t.border.width_thin))
            .border_color(color(c.border_default))
            .bg(color(c.background_base))
            .overflow_hidden()
            .when_some(header, |el, h| el.child(h))
            .child(body)
            .when_some(self.tab_bar, |el, bar| {
                el.child(
                    div()
                        .flex_none()
                        .border_t(px(t.border.width_thin))
                        .border_color(color(c.border_default))
                        .bg(color(c.background_surface))
                        .child(bar),
                )
            })
            .when(self.drawer_open, |el| {
                el.when_some(self.drawer, |el, drawer| {
                    el.child(
                        div()
                            .absolute()
                            .inset_0()
                            .flex()
                            .flex_row_in(dir)
                            .bg(color(c.scrim))
                            .when_some(on_drawer_open_change, |backdrop, cb| {
                                backdrop.on_mouse_down(MouseButton::Left, move |_, window, cx| {
                                    cb(false, window, cx);
                                })
                            })
                            .child(
                                div()
                                    .flex_none()
                                    .h_full()
                                    .bg(color(c.background_surface))
                                    .border_r(px(t.border.width_thin))
                                    .border_color(color(c.border_default))
                                    .p(px(t.space.s4))
                                    .on_mouse_down(MouseButton::Left, |_, _, cx| {
                                        cx.stop_propagation();
                                    })
                                    .child(drawer),
                            ),
                    )
                })
            });

        root.style().refine(&self.style);
        root
    }
}
