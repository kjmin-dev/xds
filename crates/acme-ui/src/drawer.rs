use crate::Dialog;
use crate::base::ext::*;
use gpui_kit::AnyElement;
use gpui_kit::App;
use gpui_kit::ElementId;
use gpui_kit::IntoElement;
use gpui_kit::ParentElement;
use gpui_kit::RenderOnce;
use gpui_kit::SharedString;
use gpui_kit::StyleRefinement;
use gpui_kit::Styled;
use gpui_kit::Window;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum DrawerSide {
    Start,
    #[default]
    End,
}

/// A modal side panel sharing the dialog's focus and nested overlay behavior.
#[derive(IntoElement)]
pub struct Drawer {
    inner: Dialog,
    side: DrawerSide,
    close_label: Option<SharedString>,
}
impl Drawer {
    pub fn new(id: impl Into<ElementId>, title: impl Into<SharedString>) -> Self {
        Self {
            inner: Dialog::new(id, title),
            side: DrawerSide::End,
            close_label: None,
        }
    }
    pub fn open(mut self, open: bool) -> Self {
        self.inner = self.inner.open(open);
        self
    }
    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.inner = self.inner.description(description);
        self
    }
    pub fn dismissible(mut self, dismissible: bool) -> Self {
        self.inner = self.inner.dismissible(dismissible);
        self
    }
    /// Whether a press on the scrim asks to close, while the drawer is `dismissible`. Escape and the
    /// close button still do when it is off.
    pub fn dismiss_on_press_outside(mut self, dismiss: bool) -> Self {
        self.inner = self.inner.dismiss_on_press_outside(dismiss);
        self
    }
    pub const fn side(mut self, side: DrawerSide) -> Self {
        self.side = side;
        self
    }
    pub fn close_label(mut self, label: impl Into<SharedString>) -> Self {
        self.close_label = Some(label.into());
        self
    }
    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.inner = self.inner.action(action);
        self
    }
    pub fn on_close(mut self, handler: impl Fn(&(), &mut Window, &mut App) + 'static) -> Self {
        self.inner = self.inner.on_close(handler);
        self
    }
}
impl ParentElement for Drawer {
    fn extend(&mut self, elements: impl IntoIterator<Item = AnyElement>) {
        self.inner.extend(elements);
    }
}
impl Styled for Drawer {
    fn style(&mut self) -> &mut StyleRefinement {
        self.inner.style()
    }
}
impl RenderOnce for Drawer {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        self.inner
            .with_drawer_layout(self.side, self.close_label)
            .render(window, cx)
    }
}
