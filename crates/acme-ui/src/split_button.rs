//! Primary action button paired with an attached menu trigger for related secondary actions.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{
    App, ClickEvent, ElementId, InteractiveElement as _, IntoElement, ParentElement as _,
    Refineable as _, RenderOnce, Role, SharedString, StatefulInteractiveElement as _,
    StyleRefinement, Styled, Window, div, px,
};

use crate::ButtonVariant;
use crate::ControlSize;
use crate::DirectionalExt as _;
use crate::Menu;
use crate::MenuAlign;
use crate::MenuItem;
use crate::button;
use crate::defaults;
use crate::direction;
use crate::icon_button;
use crate::labels;
use crate::theme;

/// Visual variant of a [`SplitButton`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum SplitButtonVariant {
    Primary,
    #[default]
    Secondary,
}

/// One secondary action in a [`SplitButton`]'s dropdown menu.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SplitButtonItem {
    pub id: SharedString,
    pub label: SharedString,
    pub disabled: bool,
    pub danger: bool,
}

impl SplitButtonItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            disabled: false,
            danger: false,
        }
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn danger(mut self, danger: bool) -> Self {
        self.danger = danger;
        self
    }
}

type ClickHandler = Rc<dyn Fn(&ClickEvent, &mut Window, &mut App)>;
type SelectHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

#[derive(IntoElement)]
pub struct SplitButton {
    id: ElementId,
    label: SharedString,
    items: Vec<SplitButtonItem>,
    variant: Option<SplitButtonVariant>,
    size: Option<ControlSize>,
    disabled: bool,
    menu_label: Option<SharedString>,
    on_click: Option<ClickHandler>,
    on_select: Option<SelectHandler>,
    style: StyleRefinement,
}

impl SplitButton {
    pub fn new(
        id: impl Into<ElementId>,
        label: impl Into<SharedString>,
        items: impl IntoIterator<Item = SplitButtonItem>,
    ) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            items: items.into_iter().collect(),
            variant: None,
            size: None,
            disabled: false,
            menu_label: None,
            on_click: None,
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn variant(mut self, variant: SplitButtonVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub const fn size(mut self, size: ControlSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn menu_label(mut self, label: impl Into<SharedString>) -> Self {
        self.menu_label = Some(label.into());
        self
    }

    pub fn on_click(
        mut self,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_click = Some(Rc::new(handler));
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

impl Styled for SplitButton {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for SplitButton {
    fn render(self, _window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let d = defaults(cx).split_button;
        let l = labels(cx);

        let variant = match self.variant.or(d.variant).unwrap_or_default() {
            SplitButtonVariant::Primary => ButtonVariant::Primary,
            SplitButtonVariant::Secondary => ButtonVariant::Secondary,
        };
        let size = self.size.or(d.size).unwrap_or(ControlSize::Md);
        let menu_label = self.menu_label.unwrap_or(l.more_actions);

        let action_id: ElementId = (self.id.clone(), "action").into();
        let trigger_id: ElementId = (self.id.clone(), "trigger").into();
        let menu_id: ElementId = (self.id.clone(), "menu").into();

        let mut primary = button(action_id, self.label)
            .variant(variant)
            .control_size(size)
            .disabled(self.disabled);
        if let Some(cb) = self.on_click {
            primary = primary.on_click(move |event, window, cx| cb(event, window, cx));
        }

        let trigger = icon_button(trigger_id, tokens::Icon::ChevronDown, menu_label.clone())
            .variant(variant)
            .control_size(size)
            .disabled(self.disabled);

        let mut menu = Menu::new(menu_id, menu_label)
            .align(MenuAlign::End)
            .trigger(trigger);

        for item in self.items {
            let mut menu_item = MenuItem::new(item.label)
                .disabled(self.disabled || item.disabled)
                .danger(item.danger);
            if let Some(on_select) = self.on_select.clone() {
                let item_id = item.id;
                menu_item = menu_item.on_select(move |_, window, cx| {
                    on_select(&item_id, window, cx);
                });
            }
            menu = menu.item(menu_item);
        }

        let mut root = div()
            .id(self.id)
            .role(Role::Group)
            .flex()
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s1))
            .child(primary)
            .child(menu);

        root.style().refine(&self.style);
        root
    }
}
