//! Clipboard copy button with icon/label feedback using GPUI's native clipboard.

use std::rc::Rc;
use std::time::Duration;

use acme_tokens as tokens;
use gpui_kit::{
    App, ClipboardItem, Context, ElementId, InteractiveElement as _, IntoElement,
    ParentElement as _, Refineable as _, RenderOnce, Role, SharedString,
    StatefulInteractiveElement as _, StyleRefinement, Styled, Task, Window, accesskit, div,
};

use crate::a11y::a11y_live;
use crate::defaults::defaults;
use crate::labels::labels;
use crate::{ButtonVariant, ControlSize, button};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum CopyButtonVariant {
    #[default]
    Secondary,
    Ghost,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum CopyButtonSize {
    Sm,
    #[default]
    Md,
}

type CopyHandler = Rc<dyn Fn(&SharedString, &mut Window, &mut App)>;

/// Whether the button says that it copied: while the task that ends it is there.
#[derive(Default)]
struct Copied(Option<Task<()>>);

impl Copied {
    /// Says so for `duration`, from now on if it did already.
    fn show(&mut self, duration: Duration, window: &Window, cx: &mut Context<Self>) {
        self.0 = Some(cx.spawn_in(window, async move |copied, cx| {
            cx.background_executor().timer(duration).await;
            // The button may be gone by then.
            let _ = copied.update(cx, |copied, cx| {
                copied.0 = None;
                cx.notify();
            });
        }));
        cx.notify();
    }
}

/// A button that puts `value` on the clipboard, and says for `copied_duration` milliseconds that
/// it did, in its label, its icon and to assistive technology.
#[derive(IntoElement)]
pub struct CopyButton {
    id: ElementId,
    value: SharedString,
    label: Option<SharedString>,
    copied_label: Option<SharedString>,
    variant: Option<CopyButtonVariant>,
    size: Option<CopyButtonSize>,
    disabled: bool,
    copied_duration: u64,
    on_copy: Option<CopyHandler>,
    style: StyleRefinement,
}

impl CopyButton {
    pub fn new(id: impl Into<ElementId>, value: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            value: value.into(),
            label: None,
            copied_label: None,
            variant: None,
            size: None,
            disabled: false,
            copied_duration: 2000,
            on_copy: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn value(mut self, value: impl Into<SharedString>) -> Self {
        self.value = value.into();
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn copied_label(mut self, label: impl Into<SharedString>) -> Self {
        self.copied_label = Some(label.into());
        self
    }

    pub const fn variant(mut self, variant: CopyButtonVariant) -> Self {
        self.variant = Some(variant);
        self
    }

    pub const fn size(mut self, size: CopyButtonSize) -> Self {
        self.size = Some(size);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub const fn copied_duration(mut self, ms: u64) -> Self {
        self.copied_duration = ms;
        self
    }

    pub fn on_copy(
        mut self,
        handler: impl Fn(&SharedString, &mut Window, &mut App) + 'static,
    ) -> Self {
        self.on_copy = Some(Rc::new(handler));
        self
    }
}

impl Styled for CopyButton {
    fn style(&mut self) -> &mut StyleRefinement {
        &mut self.style
    }
}

impl RenderOnce for CopyButton {
    fn render(self, window: &mut Window, cx: &mut App) -> impl IntoElement {
        let d = defaults(cx).copy_button;
        let l = labels(cx);
        let variant = match self.variant.or(d.variant).unwrap_or_default() {
            CopyButtonVariant::Secondary => ButtonVariant::Secondary,
            CopyButtonVariant::Ghost => ButtonVariant::Ghost,
        };
        let size = match self.size.or(d.size).unwrap_or_default() {
            CopyButtonSize::Sm => ControlSize::Sm,
            CopyButtonSize::Md => ControlSize::Md,
        };
        let state =
            window.use_keyed_state((self.id.clone(), "copied"), cx, |_, _| Copied::default());
        let copied = state.read(cx).0.is_some();
        let copied_label = self.copied_label.unwrap_or(l.copied);
        let text = if copied {
            copied_label.clone()
        } else {
            self.label.unwrap_or(l.copy)
        };
        let value = self.value;
        let on_copy = self.on_copy;
        let duration = Duration::from_millis(self.copied_duration);

        let btn = button(self.id.clone(), text)
            .variant(variant)
            .control_size(size)
            .icon_start(if copied {
                tokens::Icon::Check
            } else {
                tokens::Icon::Copy
            })
            .disabled(self.disabled)
            .on_click(move |_, window, cx| {
                cx.write_to_clipboard(ClipboardItem::new_string(value.to_string()));
                state.update(cx, |copied, cx| copied.show(duration, window, cx));
                if let Some(cb) = &on_copy {
                    cb(&value, window, cx);
                }
            });
        // There before it has something to say, so that a screen reader hears it change.
        let said = if copied {
            copied_label
        } else {
            SharedString::default()
        };
        // Only while there is something to say: a live region without words is one that a screen
        // reader still stops at.
        let status = (!said.is_empty()).then(|| {
            a11y_live(
                div()
                    .id((self.id, "status"))
                    .role(Role::Status)
                    .aria_label(said.clone())
                    .aria_value(said),
                accesskit::Live::Polite,
            )
        });

        let mut wrap = div().child(btn).children(status);
        wrap.style().refine(&self.style);
        wrap
    }
}
