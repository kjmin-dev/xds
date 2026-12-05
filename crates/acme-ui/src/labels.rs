//! The names the components give their own parts, in the app's language: a banner's dismiss
//! button, a search field's clear button, a calendar's month buttons. The web libraries',
//! React Native's, Compose's and Flutter's `Labels` take the same keys, with the same English
//! defaults.
//!
//! GPUI has no context that reaches a part of the window and the overlays opened from it, so the
//! labels apply to the whole app, as the theme and the defaults do.

use gpui_kit::{App, Global, SharedString};

/// The labels the components give their own parts, by key. Register them with [`set_labels`];
/// a label a component is given wins.
///
/// ```ignore
/// set_labels(
///     Labels { dismiss: "닫기".into(), clear: "지우기".into(), ..Labels::default() },
///     cx,
/// );
/// ```
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Labels {
    // keep-sorted start
    pub back: SharedString,
    pub breadcrumb: SharedString,
    pub browse_files: SharedString,
    pub clear: SharedString,
    pub close: SharedString,
    pub collapse: SharedString,
    pub color_area: SharedString,
    pub decrement: SharedString,
    pub dismiss: SharedString,
    pub done: SharedString,
    pub drop_files: SharedString,
    pub end: SharedString,
    pub expand: SharedString,
    pub hex_color: SharedString,
    pub hue: SharedString,
    pub increment: SharedString,
    pub next_month: SharedString,
    pub next_page: SharedString,
    pub next_slide: SharedString,
    pub no_matches: SharedString,
    pub pagination: SharedString,
    pub pin_digit: SharedString,
    pub previous_month: SharedString,
    pub previous_page: SharedString,
    pub previous_slide: SharedString,
    pub remove_item: SharedString,
    pub resize_pane: SharedString,
    pub sorted_ascending: SharedString,
    pub sorted_descending: SharedString,
    pub start: SharedString,
    pub step_completed: SharedString,
    // keep-sorted end
}

/// The English labels. `labels` in design/components.json lists the same keys and defaults; the
/// test below holds them to it.
impl Default for Labels {
    fn default() -> Self {
        Self {
            // keep-sorted start
            back: "Back".into(),
            breadcrumb: "Breadcrumb".into(),
            browse_files: "Choose files".into(),
            clear: "Clear".into(),
            close: "Close".into(),
            collapse: "Collapse".into(),
            color_area: "Color area".into(),
            decrement: "Decrease".into(),
            dismiss: "Dismiss".into(),
            done: "Done".into(),
            drop_files: "Drop files here".into(),
            end: "End".into(),
            expand: "Expand".into(),
            hex_color: "Hex color".into(),
            hue: "Hue".into(),
            increment: "Increase".into(),
            next_month: "Next month".into(),
            next_page: "Next page".into(),
            next_slide: "Next slide".into(),
            no_matches: "No matches".into(),
            pagination: "Pagination".into(),
            pin_digit: "Digit {index} of {length}".into(),
            previous_month: "Previous month".into(),
            previous_page: "Previous page".into(),
            previous_slide: "Previous slide".into(),
            remove_item: "Remove {name}".into(),
            resize_pane: "Resize pane".into(),
            sorted_ascending: "Sorted ascending".into(),
            sorted_descending: "Sorted descending".into(),
            start: "Start".into(),
            step_completed: "Completed".into(),
            // keep-sorted end
        }
    }
}

impl Global for Labels {}

/// Registers the labels the components take from the next frame on, in place of the ones
/// registered before, and redraws the windows.
pub fn set_labels(labels: Labels, cx: &mut App) {
    cx.set_global(labels);
    cx.refresh_windows();
}

/// The labels in effect: the registered ones, or the English ones.
pub fn labels(cx: &App) -> Labels {
    cx.try_global::<Labels>().cloned().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use super::Labels;

    #[test]
    fn the_built_in_labels_are_the_contracts_with_its_defaults() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../design/components.json");
        let contract: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(path).expect("the contract is readable"))
                .expect("the contract is JSON");
        let expected: BTreeMap<String, String> = contract["labels"]
            .as_object()
            .expect("the contract lists the labels")
            .iter()
            .filter_map(|(key, label)| {
                Some((key.clone(), label.get("default")?.as_str()?.to_owned()))
            })
            .collect();
        // The pattern names every field, so a label added to `Labels` does not compile until it
        // is listed here, by the contract's name.
        let Labels {
            // keep-sorted start
            back,
            breadcrumb,
            browse_files,
            clear,
            close,
            collapse,
            color_area,
            decrement,
            dismiss,
            done,
            drop_files,
            end,
            expand,
            hex_color,
            hue,
            increment,
            next_month,
            next_page,
            next_slide,
            no_matches,
            pagination,
            pin_digit,
            previous_month,
            previous_page,
            previous_slide,
            remove_item,
            resize_pane,
            sorted_ascending,
            sorted_descending,
            start,
            step_completed,
            // keep-sorted end
        } = Labels::default();
        let actual: BTreeMap<String, String> = [
            // keep-sorted start
            ("back", back),
            ("breadcrumb", breadcrumb),
            ("browseFiles", browse_files),
            ("clear", clear),
            ("close", close),
            ("collapse", collapse),
            ("colorArea", color_area),
            ("decrement", decrement),
            ("dismiss", dismiss),
            ("done", done),
            ("dropFiles", drop_files),
            ("end", end),
            ("expand", expand),
            ("hexColor", hex_color),
            ("hue", hue),
            ("increment", increment),
            ("nextMonth", next_month),
            ("nextPage", next_page),
            ("nextSlide", next_slide),
            ("noMatches", no_matches),
            ("pagination", pagination),
            ("pinDigit", pin_digit),
            ("previousMonth", previous_month),
            ("previousPage", previous_page),
            ("previousSlide", previous_slide),
            ("removeItem", remove_item),
            ("resizePane", resize_pane),
            ("sortedAscending", sorted_ascending),
            ("sortedDescending", sorted_descending),
            ("start", start),
            ("stepCompleted", step_completed),
            // keep-sorted end
        ]
        .into_iter()
        .map(|(key, label)| (key.to_owned(), label.to_string()))
        .collect();
        assert_eq!(actual, expected);
    }

    #[test]
    fn the_contract_lists_the_labels_in_alphabetical_order() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../design/components.json");
        let contract: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(path).expect("the contract is readable"))
                .expect("the contract is JSON");
        let keys: Vec<&str> = contract["labels"]
            .as_object()
            .expect("the contract lists the labels")
            .keys()
            .map(String::as_str)
            .filter(|key| !key.starts_with('$'))
            .collect();
        // Sorted, two changes that each add a label add it in different places, not both at the
        // end.
        assert!(
            keys.is_sorted(),
            "keep the keys of `labels` in design/components.json in alphabetical order: {keys:?}"
        );
    }
}
