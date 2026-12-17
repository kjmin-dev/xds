//! Accessibility and builder-delegation helpers for `acme-ui-nsh`.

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
pub(crate) fn apply_style<S: nsh_core::prelude::Styled>(
    element: S,
    style: nsh_core::element::StyleRefinement,
) -> S {
    if style.is_empty() {
        element
    } else {
        element.style_when(true, |_| style)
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
