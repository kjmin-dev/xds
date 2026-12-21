//! Desktop application menu bar with dropdown menus and keyboard shortcut hints.

use std::rc::Rc;

use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::DirectionalExt as _;
use crate::TypographyExt as _;
use crate::color;
use crate::direction;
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

/// Horizontal bar of top-level menus that open command lists on click.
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

impl RenderOnce for Menubar {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let c = palette(cx);
        let dir = direction(cx);

        let open_menu =
            window.use_keyed_state((self.id.clone(), "open"), cx, |_, _| Option::<usize>::None);
        let active_index = *open_menu.read(cx);

        let mut bar = div()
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
            let is_open = active_index == Some(index);
            let open_state = open_menu.clone();
            let trigger_id =
                ElementId::NamedInteger(format!("{}-trigger", self.id).into(), index as u64);

            bar = bar.child(
                div()
                    .id(trigger_id)
                    .role(Role::MenuItem)
                    .aria_label(menu.label.clone())
                    .px(px(t.space.s2))
                    .py(px(t.space.s1))
                    .rounded(px(t.radius.sm))
                    .typography(t.typography.body)
                    .text_color(color(c.text_primary))
                    .when(is_open, |el| el.bg(color(c.accent_subtle)))
                    .cursor_pointer()
                    .on_mouse_down(MouseButton::Left, move |_, _, cx| {
                        open_state.update(cx, |current, cx| {
                            *current = if *current == Some(index) {
                                None
                            } else {
                                Some(index)
                            };
                            cx.notify();
                        });
                    })
                    .child(menu.label.clone()),
            );
        }

        let popup = active_index
            .and_then(|idx| self.menus.get(idx))
            .map(|menu| {
                let mut list = div()
                    .id((self.id.clone(), "popup"))
                    .role(Role::Menu)
                    .aria_label(menu.label.clone())
                    .flex()
                    .flex_col()
                    .min_w(px(200.0))
                    .p(px(t.space.s1))
                    .rounded(px(t.radius.md))
                    .border(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .bg(color(c.background_surface));

                for (item_idx, item) in menu.items.iter().enumerate() {
                    if item.separator {
                        list = list.child(
                            div()
                                .my(px(t.space.s1))
                                .h(px(t.border.width_thin))
                                .bg(color(c.border_default)),
                        );
                        continue;
                    }

                    let item_id = item.id.clone();
                    let on_select = self.on_select.clone();
                    let open_state = open_menu.clone();
                    let disabled = item.disabled;
                    let text_color = if disabled {
                        c.text_disabled
                    } else if item.danger {
                        c.status_danger
                    } else {
                        c.text_primary
                    };

                    let row_id = ElementId::NamedInteger(
                        format!("{}-item", self.id).into(),
                        item_idx as u64,
                    );

                    list = list.child(
                        div()
                            .id(row_id)
                            .role(Role::MenuItem)
                            .aria_label(item.label.clone())
                            .flex()
                            .flex_row_in(dir)
                            .items_center()
                            .justify_between()
                            .gap(px(t.space.s4))
                            .px(px(t.space.s2))
                            .py(px(t.space.s1))
                            .rounded(px(t.radius.sm))
                            .typography(t.typography.body)
                            .text_color(color(text_color))
                            .when(!disabled, |el| {
                                el.cursor_pointer().on_mouse_down(
                                    MouseButton::Left,
                                    move |_, window, cx| {
                                        open_state.update(cx, |current, cx| {
                                            *current = None;
                                            cx.notify();
                                        });
                                        if let Some(cb) = &on_select {
                                            cb(&item_id, window, cx);
                                        }
                                    },
                                )
                            })
                            .child(item.label.clone())
                            .when_some(item.shortcut.clone(), |el, shortcut| {
                                el.child(
                                    div()
                                        .typography(t.typography.footnote)
                                        .text_color(color(c.text_secondary))
                                        .child(shortcut),
                                )
                            }),
                    );
                }

                list
            });

        let mut root = div()
            .id(self.id)
            .role(Role::MenuBar)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .child(bar)
            .when_some(popup, |el, p| el.child(p));

        root.style().refine(&self.style);
        root
    }
}
