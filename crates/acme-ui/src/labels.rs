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
    pub close: SharedString,
    pub back: SharedString,
    pub dismiss: SharedString,
    pub clear: SharedString,
    pub previous_month: SharedString,
    pub next_month: SharedString,
    pub start: SharedString,
    pub end: SharedString,
    pub done: SharedString,
    pub breadcrumb: SharedString,
    pub pagination: SharedString,
    pub previous_page: SharedString,
    pub next_page: SharedString,
    pub no_matches: SharedString,
    pub sorted_ascending: SharedString,
    pub sorted_descending: SharedString,
}

/// The English labels. `labels` in design/components.json lists the same keys and defaults; the
/// test below holds them to it.
impl Default for Labels {
    fn default() -> Self {
        Self {
            close: "Close".into(),
            back: "Back".into(),
            dismiss: "Dismiss".into(),
            clear: "Clear".into(),
            previous_month: "Previous month".into(),
            next_month: "Next month".into(),
            start: "Start".into(),
            end: "End".into(),
            done: "Done".into(),
            breadcrumb: "Breadcrumb".into(),
            pagination: "Pagination".into(),
            previous_page: "Previous page".into(),
            next_page: "Next page".into(),
            no_matches: "No matches".into(),
            sorted_ascending: "Sorted ascending".into(),
            sorted_descending: "Sorted descending".into(),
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
            close,
            back,
            dismiss,
            clear,
            previous_month,
            next_month,
            start,
            end,
            done,
            breadcrumb,
            pagination,
            previous_page,
            next_page,
            no_matches,
            sorted_ascending,
            sorted_descending,
        } = Labels::default();
        let actual: BTreeMap<String, String> = [
            ("close", close),
            ("back", back),
            ("dismiss", dismiss),
            ("clear", clear),
            ("previousMonth", previous_month),
            ("nextMonth", next_month),
            ("start", start),
            ("end", end),
            ("done", done),
            ("breadcrumb", breadcrumb),
            ("pagination", pagination),
            ("previousPage", previous_page),
            ("nextPage", next_page),
            ("noMatches", no_matches),
            ("sortedAscending", sorted_ascending),
            ("sortedDescending", sorted_descending),
        ]
        .into_iter()
        .map(|(key, label)| (key.to_owned(), label.to_string()))
        .collect();
        assert_eq!(actual, expected);
    }
}
