//! Keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for pointer clients.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ElementId, InteractiveElement as _, IntoElement, MouseButton, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::controls::{IconSize, icon};
use crate::kbd::Kbd;
use crate::labels::labels;
use crate::theme::{TypographyExt as _, color, palette, theme};
use crate::virtual_rows::{VIRTUAL_ROWS_FROM, VirtualRows, virtual_list};

#[derive(Debug, Clone)]
pub struct CommandPaletteItem {
    pub id: SharedString,
    pub label: SharedString,
    pub description: Option<SharedString>,
    pub group: Option<SharedString>,
    pub shortcut: Option<SharedString>,
    pub disabled: bool,
    pub keywords: Vec<SharedString>,
}

impl CommandPaletteItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            description: None,
            group: None,
            shortcut: None,
            disabled: false,
            keywords: Vec::new(),
        }
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn group(mut self, group: impl Into<SharedString>) -> Self {
        self.group = Some(group.into());
        self
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

type OpenChangeHandler = Rc<dyn Fn(bool, &mut Window, &mut App)>;
type SelectHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct CommandPalette {
    id: ElementId,
    open: bool,
    label: SharedString,
    commands: Vec<CommandPaletteItem>,
    placeholder: Option<SharedString>,
    empty: Option<SharedString>,
    shortcut: bool,
    on_open_change: Option<OpenChangeHandler>,
    on_select: Option<SelectHandler>,
    style: StyleRefinement,
}

impl CommandPalette {
    pub fn new(
        id: impl Into<ElementId>,
        open: bool,
        label: impl Into<SharedString>,
        commands: impl IntoIterator<Item = CommandPaletteItem>,
    ) -> Self {
        Self {
            id: id.into(),
            open,
            label: label.into(),
            commands: commands.into_iter().collect(),
            placeholder: None,
            empty: None,
            shortcut: true,
            on_open_change: None,
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = label.into();
        self
    }

    pub fn commands(mut self, commands: impl IntoIterator<Item = CommandPaletteItem>) -> Self {
        self.commands = commands.into_iter().collect();
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    pub const fn shortcut(mut self, shortcut: bool) -> Self {
        self.shortcut = shortcut;
        self
    }

    pub fn on_open_change(
        mut self,
        handler: impl Fn(bool, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }

    pub fn on_select(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

impl Styled for CommandPalette {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for CommandPalette {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        if !self.open {
            return div().id(self.id);
        }
        let t = theme(cx);
        let c = palette(cx);
        let l = labels(cx);
        let empty_text = self.empty.unwrap_or(l.no_matches);

        let mut list = div()
            .flex()
            .flex_col()
            .gap(px(t.space.s1))
            .p(px(t.space.s2));

        if self.commands.is_empty() {
            list = list.child(
                div()
                    .p(px(t.space.s4))
                    .text_color(color(c.text_secondary))
                    .typography(t.typography.body)
                    .child(empty_text),
            );
        } else if self.commands.len() >= VIRTUAL_ROWS_FROM {
            let rows = virtual_list((self.id.clone(), "rows"), window, cx);
            let commands = Rc::new(self.commands);
            let count = commands.len();
            let id = self.id.clone();
            let on_select = self.on_select.clone();
            let on_open_change = self.on_open_change.clone();
            list = list.child(
                VirtualRows::new(&rows, count, px(t.pointer.list_row), move |index, _, _| {
                    let item = &commands[index];
                    let item_id = item.id.clone();
                    let on_select = on_select.clone();
                    let on_open_change = on_open_change.clone();
                    let disabled = item.disabled;
                    div()
                        .id((id.clone(), item.id.clone()))
                        .role(Role::ListBoxOption)
                        .aria_label(item.label.clone())
                        .aria_position_in_set(index + 1)
                        .aria_size_of_set(count)
                        .flex()
                        .items_center()
                        .justify_between()
                        .gap(px(t.space.s3))
                        .px(px(t.space.s3))
                        .py(px(t.space.s2))
                        .rounded(px(t.radius.md))
                        .text_color(color(c.menu_text))
                        .when(!disabled, |el| {
                            el.cursor_pointer()
                                .hover(|s| s.bg(color(c.menu_item_background_hover)))
                                .on_mouse_down(MouseButton::Left, move |_, window, cx| {
                                    if let Some(cb) = &on_select {
                                        cb(&item_id, window, cx);
                                    }
                                    if let Some(cb) = &on_open_change {
                                        cb(false, window, cx);
                                    }
                                })
                        })
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .child(
                                    div()
                                        .typography(t.typography.label)
                                        .child(item.label.clone()),
                                )
                                .when_some(item.description.clone(), |el, desc| {
                                    el.child(
                                        div()
                                            .typography(t.typography.detail)
                                            .text_color(color(c.text_secondary))
                                            .child(desc),
                                    )
                                }),
                        )
                        .when_some(item.shortcut.clone(), |el, sc| el.child(Kbd::new(sc)))
                        .into_any_element()
                })
                .gap(px(t.space.s1)),
            );
        } else {
            for item in self.commands {
                let item_id = item.id.clone();
                let on_select = self.on_select.clone();
                let on_open_change = self.on_open_change.clone();
                let disabled = item.disabled;
                list = list.child(
                    div()
                        .id((self.id.clone(), item.id.clone()))
                        .role(Role::ListBoxOption)
                        .aria_label(item.label.clone())
                        .flex()
                        .items_center()
                        .justify_between()
                        .gap(px(t.space.s3))
                        .px(px(t.space.s3))
                        .py(px(t.space.s2))
                        .rounded(px(t.radius.md))
                        .text_color(color(c.menu_text))
                        .when(!disabled, |el| {
                            el.cursor_pointer()
                                .hover(|s| s.bg(color(c.menu_item_background_hover)))
                                .on_mouse_down(MouseButton::Left, move |_, window, cx| {
                                    if let Some(cb) = &on_select {
                                        cb(&item_id, window, cx);
                                    }
                                    if let Some(cb) = &on_open_change {
                                        cb(false, window, cx);
                                    }
                                })
                        })
                        .child(
                            div()
                                .flex()
                                .flex_col()
                                .child(div().typography(t.typography.label).child(item.label))
                                .when_some(item.description, |el, desc| {
                                    el.child(
                                        div()
                                            .typography(t.typography.detail)
                                            .text_color(color(c.text_secondary))
                                            .child(desc),
                                    )
                                }),
                        )
                        .when_some(item.shortcut, |el, sc| el.child(Kbd::new(sc))),
                );
            }
        }

        let mut surface = div()
            .id(self.id)
            .role(Role::Dialog)
            .aria_label(self.label)
            .flex()
            .flex_col()
            .w(px(520.0))
            .rounded(px(t.radius.lg))
            .border(px(t.border.width_thin))
            .border_color(color(c.dialog_border))
            .bg(color(c.dialog_background))
            .overflow_hidden()
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(t.space.s2))
                    .px(px(t.space.s3))
                    .py(px(t.space.s2))
                    .border_b(px(t.border.width_thin))
                    .border_color(color(c.border_default))
                    .child(
                        icon(tokens::Icon::Search)
                            .icon_size(IconSize::Sm)
                            .text_color(color(c.text_secondary)),
                    )
                    .child(
                        div()
                            .typography(t.typography.body)
                            .text_color(color(c.field_placeholder))
                            .child(self.placeholder.unwrap_or_else(|| "Search...".into())),
                    ),
            )
            .child(list);
        surface.style().refine(&self.style);
        surface
    }
}
