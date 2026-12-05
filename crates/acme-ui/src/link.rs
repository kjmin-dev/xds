//! The link: text that takes the person somewhere, on its own or in a sentence.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::component::ThemeStyled as _;
use gpui_kit::prelude::FluentBuilder as _;
use gpui_kit::{
    App, ClickEvent, ElementId, InteractiveElement as _, IntoElement, MouseButton,
    ParentElement as _, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Window, div, px,
};

use crate::a11y::a11y_disabled;
use crate::controls::{ClickHandler, IconSize, focus_handle, icon};
use crate::direction::{DirectionalExt as _, direction};
use crate::overlays::described;
use crate::theme::{color, palette, theme};

/// Text that takes the person somewhere: another view of the app, a page or a site. It is
/// underlined, so it does not depend on color alone, and takes the type of the text around it;
/// give it another with `.typography`.
///
/// `.href` opens an address with the system, `.on_click` does anything else, and a link given
/// both does both. `.external` marks one that leaves the app with an icon after its text.
#[derive(IntoElement)]
pub struct Link {
    id: ElementId,
    style: StyleRefinement,
    label: SharedString,
    href: Option<SharedString>,
    external: bool,
    disabled: bool,
    on_click: Option<ClickHandler>,
}

impl Link {
    pub fn new(id: impl Into<ElementId>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            style: StyleRefinement::default(),
            label: label.into(),
            href: None,
            external: false,
            disabled: false,
            on_click: None,
        }
    }

    /// The address the link opens, in the system's browser or the app registered for it.
    pub fn href(mut self, href: impl Into<SharedString>) -> Self {
        self.href = Some(href.into());
        self
    }

    /// Draws the external-link icon after the text. The address opens outside the app either
    /// way, since the system opens it.
    pub const fn external(mut self, external: bool) -> Self {
        self.external = external;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    /// Called before the link opens its `href`, if it has one.
    pub fn on_click(
        mut self,
        handler: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_click = Some(Rc::new(handler));
        self
    }
}

impl Styled for Link {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

/// The largest icon that is no taller than the text, so that the icon reads as part of it.
fn icon_size_for(font_size: f32, t: &tokens::Theme) -> IconSize {
    [IconSize::Sm, IconSize::Md, IconSize::Lg]
        .into_iter()
        .take_while(|size| size.side(t) <= font_size)
        .last()
        .unwrap_or(IconSize::Xs)
}

impl RenderOnce for Link {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let t = theme(cx);
        let dir = direction(cx);
        let c = palette(cx);
        // The component is drawn while the elements around it are laid out, so the window's
        // text style is the one the link takes from them, and the app's own goes over it.
        let mut text_style = window.text_style();
        text_style.refine(&self.style.text);
        let font_size = f32::from(text_style.font_size.to_pixels(window.rem_size()));

        let enabled = !self.disabled;
        let focus = enabled.then(|| focus_handle(&self.id, window, cx));
        let focused = focus.as_ref().is_some_and(|focus| focus.is_focused(window));
        let href = self.href;
        let on_click = self.on_click;

        let mut link = div()
            .id(self.id)
            .role(Role::Link)
            .aria_label(self.label.clone())
            .flex()
            // The external-link icon follows the words, on their left right to left.
            .flex_row_in(dir)
            .items_center()
            .gap(px(t.space.s1))
            // The ring is drawn on the link's edge; the corners keep it off the letters.
            .rounded(px(t.radius.sm))
            .underline()
            .text_color(color(if enabled {
                c.link_text
            } else {
                c.link_disabled_text
            }))
            .child(self.label)
            .when(self.external, |link| {
                link.child(icon(tokens::Icon::ExternalLink).icon_size(icon_size_for(font_size, t)))
            });
        link.style().refine(&self.style);
        let link = link
            .when_some(focus, |link, focus| {
                link.track_focus(&focus.tab_index(0).tab_stop(true))
                    // GPUI Component's link buttons take the pointing hand; so does this.
                    .cursor_pointer()
                    .hover(|link| link.text_color(color(c.link_text_hover)))
                    .active(|link| link.text_color(color(c.link_text_pressed)))
                    // A click does not move the focus here, as on a button, so the ring shows
                    // only when the keyboard got there.
                    .on_mouse_down(MouseButton::Left, |_, window, _| window.prevent_default())
                    .on_click(move |event, window, cx| {
                        if let Some(on_click) = &on_click {
                            on_click(event, window, cx);
                        }
                        if let Some(href) = &href {
                            cx.open_url(href);
                        }
                    })
            })
            .when(focused, |link| link.focus_ring_style(window, cx));
        // GPUI has no setter for it, so a disabled link would be reported as one that can be
        // pressed.
        described(a11y_disabled(link, self.disabled), cx)
    }
}

#[cfg(test)]
mod tests {
    use super::{IconSize, icon_size_for};

    #[test]
    fn the_external_icon_is_no_taller_than_the_text() {
        let t = &acme_tokens::DEFAULT_THEME;
        assert_eq!(icon_size_for(t.typography.body.size, t), IconSize::Sm);
        assert_eq!(icon_size_for(t.typography.detail.size, t), IconSize::Xs);
        assert_eq!(icon_size_for(t.typography.footnote.size, t), IconSize::Xs);
    }
}
