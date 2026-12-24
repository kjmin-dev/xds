//! Accessibility and builder-delegation helpers for `acme-ui-nsh`.

use nsh_base::ButtonElement;
use nsh_core::AccessibilityValue;
use nsh_core::prelude::*;

/// Delegates `Styled` and `FluentBuilder` to a builder struct's `style: StyleRefinement`.
macro_rules! styled_root {
    ($($name:ident),* $(,)?) => {$(
        impl nsh_core::prelude::Styled for $name {
            fn style(&mut self) -> &mut nsh_core::element::StyleRefinement {
                &mut self.style
            }
        }

        impl nsh_core::prelude::FluentBuilder for $name {}
    )*};
}

pub(crate) use styled_root;

/// Applies an app's [`StyleRefinement`](nsh_core::element::StyleRefinement) after a component's
/// own defaults, keeping every static declaration, bound style, and state variant (`.hover`,
/// `.active`, `.dark`, etc.).
pub(crate) fn apply_style<S: Styled>(element: S, style: nsh_core::element::StyleRefinement) -> S {
    if style.is_empty() {
        element
    } else {
        element.style_when(true, |_| style)
    }
}

/// What a screen reader hears of a field beside what it holds. To NSH the label over a field and
/// the message under it are texts of their own, tied to nothing, so the field says them itself.
#[derive(Debug, Clone, Default)]
pub(crate) struct Said {
    /// The field's label.
    pub(crate) name: Option<SharedString>,
    /// The error under it, or else the help.
    pub(crate) message: Option<SharedString>,
    /// What it holds was refused.
    pub(crate) invalid: bool,
}

impl Said {
    pub(crate) fn of(
        label: Option<&SharedString>,
        description: Option<&SharedString>,
        error: Option<&SharedString>,
    ) -> Self {
        Self {
            name: label.cloned(),
            message: error.or(description).cloned(),
            invalid: error.is_some(),
        }
    }

    /// The same of one of the fields a component is made of, by a name of its own.
    pub(crate) fn named(&self, name: Option<SharedString>) -> Self {
        Self {
            name,
            ..self.clone()
        }
    }

    fn state(&self) -> AccessibilityState {
        AccessibilityState {
            invalid: self.invalid,
            ..AccessibilityState::default()
        }
    }

    /// Said of a view, or of a text input.
    pub(crate) fn on<E: Accessible>(self, element: E) -> E {
        let element = element.accessibility_state(self.state());
        let element = match self.name {
            Some(name) => element.label(name),
            None => element,
        };
        match self.message {
            Some(message) => element.accessibility_description(message),
            None => element,
        }
    }

    /// Said of a button that shows what the field holds. Its name takes the place of that text,
    /// so the text is its value.
    pub(crate) fn on_button(
        self,
        button: ButtonElement,
        shown: impl Fn() -> SharedString + 'static,
    ) -> ButtonElement {
        let named = self.name.is_some();
        let button = button
            .accessibility_state(self.state())
            .accessibility_label(self.name)
            .accessibility_value(move || {
                named
                    .then(&shown)
                    .filter(|shown| !shown.is_empty())
                    .map(|shown| AccessibilityValue {
                        text: Some(shown.as_ref().into()),
                        ..AccessibilityValue::default()
                    })
            });
        match self.message {
            Some(message) => button.accessibility_description(message),
            None => button,
        }
    }
}

/// Replaces `{name}` in a label template (e.g., `"Remove {name}"`).
#[must_use]
pub fn format_remove_label(template: &str, name: &str) -> String {
    template.replace("{name}", name)
}

/// Replaces `{index}` and `{length}` in a PIN digit label template.
#[must_use]
pub fn format_pin_digit_label(template: &str, index: usize, length: usize) -> String {
    template
        .replace("{index}", &index.to_string())
        .replace("{length}", &length.to_string())
}
