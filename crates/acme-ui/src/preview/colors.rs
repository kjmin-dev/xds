//! Colors: the semantic colors as swatches, grouped by the first word of their name.

use acme_tokens as tokens;
use gpui_kit::{Div, ParentElement as _, Styled as _, div, px};

use crate::TextVariant;
use crate::TypographyExt as _;
use crate::color;
use crate::text;

use super::Look;
use super::row;
use super::section;

/// Component colors are shown by the components that use them, not as swatches.
const COMPONENT_COLORS: &[&str] = &[
    // keep-sorted start
    "accordion-",
    "avatar-",
    "badge-",
    "banner-",
    "breadcrumb-",
    "button-",
    "card-",
    "carousel-",
    "checkbox-",
    "chip-",
    "code-block-",
    "color-",
    "date-picker-",
    "dialog-",
    "empty-state-",
    "field-",
    "kbd-",
    "link-",
    "list-row-",
    "menu-",
    "pagination-",
    "popover-",
    "progress-",
    "radio-",
    "rating-",
    "segmented-",
    "sheet-",
    "sidebar-",
    "skeleton-",
    "slider-",
    "splitter-",
    "switch-",
    "tab-bar-",
    "tabs-",
    "thumbnail-",
    "toast-",
    "tooltip-",
    "top-bar-",
    "tree-",
    // keep-sorted end
];

pub(super) fn render(look: Look) -> Div {
    let Look {
        t,
        dir,
        colors,
        secondary,
    } = look;
    let mut groups: Vec<(&str, Vec<(&str, tokens::Color)>)> = Vec::new();
    for (name, value) in colors.entries() {
        if COMPONENT_COLORS
            .iter()
            .any(|prefix| name.starts_with(prefix))
        {
            continue;
        }
        let group = name.split('-').next().unwrap_or(name);
        match groups.last_mut() {
            Some((last, entries)) if *last == group => entries.push((name, value)),
            _ => groups.push((group, vec![(name, value)])),
        }
    }
    let color_groups = groups.into_iter().map(|(group, entries)| {
        let swatches = entries.into_iter().map(|(name, value)| {
            row(t, dir)
                .w(px(210.0))
                .gap(px(t.space.s2))
                .child(
                    div()
                        .flex_none()
                        .size(px(28.0))
                        .rounded(px(t.radius.sm))
                        .border(px(t.border.width_thin))
                        .border_color(color(colors.border_default))
                        .bg(color(value)),
                )
                .child(
                    div()
                        .typography(t.typography.footnote)
                        .text_color(color(secondary))
                        .child(name),
                )
        });
        div()
            .flex()
            .flex_col()
            .gap(px(t.space.s2))
            .child(
                text(group)
                    .variant(TextVariant::Label)
                    .text_color(color(secondary)),
            )
            .child(row(t, dir).gap(px(t.space.s2)).children(swatches))
    });

    section("Colors", t).children(color_groups)
}

#[cfg(test)]
mod tests {
    use super::COMPONENT_COLORS;

    #[test]
    fn every_component_color_is_left_out_of_the_swatches() {
        let colors = acme_tokens::DEFAULT_THEME.colors(acme_tokens::Mode::Light);
        for group in [
            // keep-sorted start
            "accordion",
            "breadcrumb",
            "chip",
            "code-block",
            "date-picker",
            "dialog",
            "empty-state",
            "kbd",
            "link",
            "menu",
            "pagination",
            "popover",
            "radio",
            "sidebar",
            "skeleton",
            "slider",
            "tabs",
            "thumbnail",
            "toast",
            "tooltip",
            // keep-sorted end
        ] {
            let names = colors
                .entries()
                .into_iter()
                .map(|(name, _)| name)
                .filter(|name| name.starts_with(&format!("{group}-")))
                .collect::<Vec<_>>();
            assert!(!names.is_empty(), "no `{group}` colors");
            for name in names {
                assert!(
                    COMPONENT_COLORS
                        .iter()
                        .any(|prefix| name.starts_with(prefix)),
                    "`{name}` is shown as a swatch"
                );
            }
        }
    }
}
