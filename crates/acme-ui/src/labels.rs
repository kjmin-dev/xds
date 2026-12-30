//! The names the components give their own parts, in the app's language: a banner's dismiss
//! button, a search field's clear button, a calendar's month buttons. The web libraries',
//! React Native's, Compose's and Flutter's `Labels` take the same keys, with the same English
//! defaults.
//!
//! GPUI has no context that reaches a part of the window and the overlays opened from it, so the
//! labels apply to the whole app, as the theme and the defaults do.

use acme_tokens::{LabelLocale, LocaleDirection};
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
    pub approve: SharedString,
    pub approved: SharedString,
    pub assistant: SharedString,
    pub attach: SharedString,
    pub back: SharedString,
    pub breadcrumb: SharedString,
    pub browse_files: SharedString,
    pub cancel: SharedString,
    pub choose: SharedString,
    pub clear: SharedString,
    pub close: SharedString,
    pub collapse: SharedString,
    pub collapse_row: SharedString,
    pub color_area: SharedString,
    pub columns: SharedString,
    pub complete: SharedString,
    pub confirm: SharedString,
    pub copied: SharedString,
    pub copy: SharedString,
    pub create_option: SharedString,
    pub date_field: SharedString,
    pub decrement: SharedString,
    pub dismiss: SharedString,
    pub done: SharedString,
    pub drop_files: SharedString,
    pub edit: SharedString,
    pub edit_cell: SharedString,
    pub edited: SharedString,
    pub end: SharedString,
    pub expand: SharedString,
    pub expand_row: SharedString,
    pub filter_column: SharedString,
    pub finish: SharedString,
    pub helpful: SharedString,
    pub hex_color: SharedString,
    pub hue: SharedString,
    pub increment: SharedString,
    pub jump_to_latest: SharedString,
    pub model: SharedString,
    pub more_actions: SharedString,
    pub move_column: SharedString,
    pub move_down: SharedString,
    pub move_up: SharedString,
    pub navigation: SharedString,
    pub next: SharedString,
    pub next_branch: SharedString,
    pub next_month: SharedString,
    pub next_page: SharedString,
    pub next_slide: SharedString,
    pub no_matches: SharedString,
    pub not_helpful: SharedString,
    pub optional: SharedString,
    pub pagination: SharedString,
    pub pin_digit: SharedString,
    pub preview: SharedString,
    pub previous_branch: SharedString,
    pub previous_month: SharedString,
    pub previous_page: SharedString,
    pub previous_slide: SharedString,
    pub reasoning: SharedString,
    pub refresh: SharedString,
    pub regenerate: SharedString,
    pub reject: SharedString,
    pub rejected: SharedString,
    pub remove_item: SharedString,
    pub resize_column: SharedString,
    pub resize_pane: SharedString,
    pub risk_high: SharedString,
    pub risk_low: SharedString,
    pub risk_medium: SharedString,
    pub select_all: SharedString,
    pub select_row: SharedString,
    pub send: SharedString,
    pub show_less: SharedString,
    pub show_more: SharedString,
    pub skip: SharedString,
    pub sorted_ascending: SharedString,
    pub sorted_descending: SharedString,
    pub sources: SharedString,
    pub start: SharedString,
    pub state_collapsed: SharedString,
    pub state_expanded: SharedString,
    pub state_loading: SharedString,
    pub state_selected: SharedString,
    pub status_error: SharedString,
    pub status_pending: SharedString,
    pub status_running: SharedString,
    pub status_success: SharedString,
    pub step_completed: SharedString,
    pub step_progress: SharedString,
    pub stop: SharedString,
    pub system: SharedString,
    pub time_field: SharedString,
    pub tool_input: SharedString,
    pub tool_output: SharedString,
    pub trend: SharedString,
    pub user: SharedString,
    pub zoom: SharedString,
    // keep-sorted end
}

/// The English labels. `labels` in design/components.json lists the same keys and defaults; the
/// test below holds them to it.
impl Default for Labels {
    fn default() -> Self {
        Self {
            // keep-sorted start
            approve: "Approve".into(),
            approved: "Approved".into(),
            assistant: "Assistant".into(),
            attach: "Attach".into(),
            back: "Back".into(),
            breadcrumb: "Breadcrumb".into(),
            browse_files: "Choose files".into(),
            cancel: "Cancel".into(),
            choose: "Select…".into(),
            clear: "Clear".into(),
            close: "Close".into(),
            collapse: "Collapse".into(),
            collapse_row: "Collapse row".into(),
            color_area: "Color area".into(),
            columns: "Columns".into(),
            complete: "Complete".into(),
            confirm: "Confirm".into(),
            copied: "Copied".into(),
            copy: "Copy".into(),
            create_option: "Create \"{name}\"".into(),
            date_field: "{name} date".into(),
            decrement: "Decrease".into(),
            dismiss: "Dismiss".into(),
            done: "Done".into(),
            drop_files: "Drop files here".into(),
            edit: "Edit".into(),
            edit_cell: "Edit cell".into(),
            edited: "Edited".into(),
            end: "End".into(),
            expand: "Expand".into(),
            expand_row: "Expand row".into(),
            filter_column: "Filter column".into(),
            finish: "Finish".into(),
            helpful: "Helpful".into(),
            hex_color: "Hex color".into(),
            hue: "Hue".into(),
            increment: "Increase".into(),
            jump_to_latest: "Jump to latest".into(),
            model: "Model".into(),
            more_actions: "More actions".into(),
            move_column: "Move column".into(),
            move_down: "Move down".into(),
            move_up: "Move up".into(),
            navigation: "Navigation".into(),
            next: "Next".into(),
            next_branch: "Next branch".into(),
            next_month: "Next month".into(),
            next_page: "Next page".into(),
            next_slide: "Next slide".into(),
            no_matches: "No matches".into(),
            not_helpful: "Not helpful".into(),
            optional: "Optional".into(),
            pagination: "Pagination".into(),
            pin_digit: "Digit {index} of {length}".into(),
            preview: "Preview".into(),
            previous_branch: "Previous branch".into(),
            previous_month: "Previous month".into(),
            previous_page: "Previous page".into(),
            previous_slide: "Previous slide".into(),
            reasoning: "Reasoning".into(),
            refresh: "Refresh".into(),
            regenerate: "Regenerate".into(),
            reject: "Reject".into(),
            rejected: "Rejected".into(),
            remove_item: "Remove {name}".into(),
            resize_column: "Resize column".into(),
            resize_pane: "Resize pane".into(),
            risk_high: "High risk".into(),
            risk_low: "Low risk".into(),
            risk_medium: "Medium risk".into(),
            select_all: "Select all".into(),
            select_row: "Select row".into(),
            send: "Send".into(),
            show_less: "Show less".into(),
            show_more: "Show more".into(),
            skip: "Skip".into(),
            sorted_ascending: "Sorted ascending".into(),
            sorted_descending: "Sorted descending".into(),
            sources: "Sources".into(),
            start: "Start".into(),
            state_collapsed: "Collapsed".into(),
            state_expanded: "Expanded".into(),
            state_loading: "Loading".into(),
            state_selected: "Selected".into(),
            status_error: "Error".into(),
            status_pending: "Pending".into(),
            status_running: "Running".into(),
            status_success: "Success".into(),
            step_completed: "Completed".into(),
            step_progress: "Step {index} of {length}".into(),
            stop: "Stop".into(),
            system: "System".into(),
            time_field: "{name} time".into(),
            tool_input: "Input".into(),
            tool_output: "Output".into(),
            trend: "{name} trend".into(),
            user: "User".into(),
            zoom: "Zoom".into(),
            // keep-sorted end
        }
    }
}

impl Labels {
    /// Builds [`Labels`] from one of the generated built-in locale presets.
    #[must_use]
    pub fn from_preset(locale: LabelLocale) -> Self {
        let preset = locale.labels();
        Self {
            // keep-sorted start
            approve: preset.approve.into(),
            approved: preset.approved.into(),
            assistant: preset.assistant.into(),
            attach: preset.attach.into(),
            back: preset.back.into(),
            breadcrumb: preset.breadcrumb.into(),
            browse_files: preset.browse_files.into(),
            cancel: preset.cancel.into(),
            choose: preset.choose.into(),
            clear: preset.clear.into(),
            close: preset.close.into(),
            collapse: preset.collapse.into(),
            collapse_row: preset.collapse_row.into(),
            color_area: preset.color_area.into(),
            columns: preset.columns.into(),
            complete: preset.complete.into(),
            confirm: preset.confirm.into(),
            copied: preset.copied.into(),
            copy: preset.copy.into(),
            create_option: preset.create_option.into(),
            date_field: preset.date_field.into(),
            decrement: preset.decrement.into(),
            dismiss: preset.dismiss.into(),
            done: preset.done.into(),
            drop_files: preset.drop_files.into(),
            edit: preset.edit.into(),
            edit_cell: preset.edit_cell.into(),
            edited: preset.edited.into(),
            end: preset.end.into(),
            expand: preset.expand.into(),
            expand_row: preset.expand_row.into(),
            filter_column: preset.filter_column.into(),
            finish: preset.finish.into(),
            helpful: preset.helpful.into(),
            hex_color: preset.hex_color.into(),
            hue: preset.hue.into(),
            increment: preset.increment.into(),
            jump_to_latest: preset.jump_to_latest.into(),
            model: preset.model.into(),
            more_actions: preset.more_actions.into(),
            move_column: preset.move_column.into(),
            move_down: preset.move_down.into(),
            move_up: preset.move_up.into(),
            navigation: preset.navigation.into(),
            next: preset.next.into(),
            next_branch: preset.next_branch.into(),
            next_month: preset.next_month.into(),
            next_page: preset.next_page.into(),
            next_slide: preset.next_slide.into(),
            no_matches: preset.no_matches.into(),
            not_helpful: preset.not_helpful.into(),
            optional: preset.optional.into(),
            pagination: preset.pagination.into(),
            pin_digit: preset.pin_digit.into(),
            preview: preset.preview.into(),
            previous_branch: preset.previous_branch.into(),
            previous_month: preset.previous_month.into(),
            previous_page: preset.previous_page.into(),
            previous_slide: preset.previous_slide.into(),
            reasoning: preset.reasoning.into(),
            refresh: preset.refresh.into(),
            regenerate: preset.regenerate.into(),
            reject: preset.reject.into(),
            rejected: preset.rejected.into(),
            remove_item: preset.remove_item.into(),
            resize_column: preset.resize_column.into(),
            resize_pane: preset.resize_pane.into(),
            risk_high: preset.risk_high.into(),
            risk_low: preset.risk_low.into(),
            risk_medium: preset.risk_medium.into(),
            select_all: preset.select_all.into(),
            select_row: preset.select_row.into(),
            send: preset.send.into(),
            show_less: preset.show_less.into(),
            show_more: preset.show_more.into(),
            skip: preset.skip.into(),
            sorted_ascending: preset.sorted_ascending.into(),
            sorted_descending: preset.sorted_descending.into(),
            sources: preset.sources.into(),
            start: preset.start.into(),
            state_collapsed: preset.state_collapsed.into(),
            state_expanded: preset.state_expanded.into(),
            state_loading: preset.state_loading.into(),
            state_selected: preset.state_selected.into(),
            status_error: preset.status_error.into(),
            status_pending: preset.status_pending.into(),
            status_running: preset.status_running.into(),
            status_success: preset.status_success.into(),
            step_completed: preset.step_completed.into(),
            step_progress: preset.step_progress.into(),
            stop: preset.stop.into(),
            system: preset.system.into(),
            time_field: preset.time_field.into(),
            tool_input: preset.tool_input.into(),
            tool_output: preset.tool_output.into(),
            trend: preset.trend.into(),
            user: preset.user.into(),
            zoom: preset.zoom.into(),
            // keep-sorted end
        }
    }

    /// Resolves a BCP-47 locale tag (such as `"ko-KR"`, `"zh-CN"`, or `"ar-SA"`) to its built-in
    /// [`Labels`] preset, falling back to English.
    #[must_use]
    pub fn for_locale(tag: &str) -> Self {
        Self::from_preset(LabelLocale::from_tag(tag))
    }
}

impl Global for Labels {}

/// Registers the labels the components take from the next frame on, in place of the ones
/// registered before, and redraws the windows.
pub fn set_labels(labels: Labels, cx: &mut App) {
    cx.set_global(labels);
    cx.refresh_windows();
}

/// Maps a built-in [`LabelLocale`] to its GPUI [`Direction`](crate::Direction).
#[must_use]
pub const fn direction_for_locale(locale: LabelLocale) -> crate::Direction {
    match locale.direction() {
        LocaleDirection::Ltr => crate::Direction::Ltr,
        LocaleDirection::Rtl => crate::Direction::Rtl,
    }
}

/// Applies a built-in [`LabelLocale`] preset and, when `apply_direction` is true, updates the
/// app's writing direction to match (`Rtl` for Arabic, `Ltr` otherwise).
pub fn set_locale(locale: LabelLocale, apply_direction: bool, cx: &mut App) {
    set_labels(Labels::from_preset(locale), cx);
    if apply_direction {
        crate::set_direction(direction_for_locale(locale), cx);
    }
}

/// Resolves a BCP-47 locale tag (such as `"ar-SA"` or `"ko-KR"`) and applies its built-in labels
/// (and optionally its writing direction when `apply_direction` is true).
pub fn set_locale_tag(tag: &str, apply_direction: bool, cx: &mut App) {
    set_locale(LabelLocale::from_tag(tag), apply_direction, cx);
}

/// The labels in effect: the registered ones, or the English ones.
pub fn labels(cx: &App) -> Labels {
    cx.try_global::<Labels>().cloned().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use acme_tokens::{LabelLocale, LocaleDirection};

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
            approve,
            approved,
            assistant,
            attach,
            back,
            breadcrumb,
            browse_files,
            cancel,
            choose,
            clear,
            close,
            collapse,
            collapse_row,
            color_area,
            columns,
            complete,
            confirm,
            copied,
            copy,
            create_option,
            date_field,
            decrement,
            dismiss,
            done,
            drop_files,
            edit,
            edit_cell,
            edited,
            end,
            expand,
            expand_row,
            filter_column,
            finish,
            helpful,
            hex_color,
            hue,
            increment,
            jump_to_latest,
            model,
            more_actions,
            move_column,
            move_down,
            move_up,
            navigation,
            next,
            next_branch,
            next_month,
            next_page,
            next_slide,
            no_matches,
            not_helpful,
            optional,
            pagination,
            pin_digit,
            preview,
            previous_branch,
            previous_month,
            previous_page,
            previous_slide,
            reasoning,
            refresh,
            regenerate,
            reject,
            rejected,
            remove_item,
            resize_column,
            resize_pane,
            risk_high,
            risk_low,
            risk_medium,
            select_all,
            select_row,
            send,
            show_less,
            show_more,
            skip,
            sorted_ascending,
            sorted_descending,
            sources,
            start,
            state_collapsed,
            state_expanded,
            state_loading,
            state_selected,
            status_error,
            status_pending,
            status_running,
            status_success,
            step_completed,
            step_progress,
            stop,
            system,
            time_field,
            tool_input,
            tool_output,
            trend,
            user,
            zoom,
            // keep-sorted end
        } = Labels::default();
        let actual: BTreeMap<String, String> = [
            // keep-sorted start
            ("approve", approve),
            ("approved", approved),
            ("assistant", assistant),
            ("attach", attach),
            ("back", back),
            ("breadcrumb", breadcrumb),
            ("browseFiles", browse_files),
            ("cancel", cancel),
            ("choose", choose),
            ("clear", clear),
            ("close", close),
            ("collapse", collapse),
            ("collapseRow", collapse_row),
            ("colorArea", color_area),
            ("columns", columns),
            ("complete", complete),
            ("confirm", confirm),
            ("copied", copied),
            ("copy", copy),
            ("createOption", create_option),
            ("dateField", date_field),
            ("decrement", decrement),
            ("dismiss", dismiss),
            ("done", done),
            ("dropFiles", drop_files),
            ("edit", edit),
            ("editCell", edit_cell),
            ("edited", edited),
            ("end", end),
            ("expand", expand),
            ("expandRow", expand_row),
            ("filterColumn", filter_column),
            ("finish", finish),
            ("helpful", helpful),
            ("hexColor", hex_color),
            ("hue", hue),
            ("increment", increment),
            ("jumpToLatest", jump_to_latest),
            ("model", model),
            ("moreActions", more_actions),
            ("moveColumn", move_column),
            ("moveDown", move_down),
            ("moveUp", move_up),
            ("navigation", navigation),
            ("next", next),
            ("nextBranch", next_branch),
            ("nextMonth", next_month),
            ("nextPage", next_page),
            ("nextSlide", next_slide),
            ("noMatches", no_matches),
            ("notHelpful", not_helpful),
            ("optional", optional),
            ("pagination", pagination),
            ("pinDigit", pin_digit),
            ("preview", preview),
            ("previousBranch", previous_branch),
            ("previousMonth", previous_month),
            ("previousPage", previous_page),
            ("previousSlide", previous_slide),
            ("reasoning", reasoning),
            ("refresh", refresh),
            ("regenerate", regenerate),
            ("reject", reject),
            ("rejected", rejected),
            ("removeItem", remove_item),
            ("resizeColumn", resize_column),
            ("resizePane", resize_pane),
            ("riskHigh", risk_high),
            ("riskLow", risk_low),
            ("riskMedium", risk_medium),
            ("selectAll", select_all),
            ("selectRow", select_row),
            ("send", send),
            ("showLess", show_less),
            ("showMore", show_more),
            ("skip", skip),
            ("sortedAscending", sorted_ascending),
            ("sortedDescending", sorted_descending),
            ("sources", sources),
            ("start", start),
            ("stateCollapsed", state_collapsed),
            ("stateExpanded", state_expanded),
            ("stateLoading", state_loading),
            ("stateSelected", state_selected),
            ("statusError", status_error),
            ("statusPending", status_pending),
            ("statusRunning", status_running),
            ("statusSuccess", status_success),
            ("stepCompleted", step_completed),
            ("stepProgress", step_progress),
            ("stop", stop),
            ("system", system),
            ("timeField", time_field),
            ("toolInput", tool_input),
            ("toolOutput", tool_output),
            ("trend", trend),
            ("user", user),
            ("zoom", zoom),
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

    #[test]
    fn built_in_locale_presets_resolve_bcp47_tags_and_direction() {
        assert_eq!(LabelLocale::from_tag("ko-KR"), LabelLocale::Ko);
        assert_eq!(LabelLocale::from_tag("zh-CN"), LabelLocale::ZhHans);
        assert_eq!(LabelLocale::from_tag("zh-TW"), LabelLocale::En);
        assert_eq!(LabelLocale::from_tag("ar-SA"), LabelLocale::Ar);
        assert_eq!(LabelLocale::from_tag("unknown"), LabelLocale::En);
        assert_eq!(LabelLocale::Ar.direction(), LocaleDirection::Rtl);
        assert_eq!(LabelLocale::Ko.direction(), LocaleDirection::Ltr);
        assert_eq!(Labels::for_locale("en"), Labels::default());
        assert_eq!(Labels::for_locale("ko-KR").close.as_ref(), "닫기");
        assert_eq!(Labels::for_locale("ar-SA").close.as_ref(), "إغلاق");
        assert_eq!(
            super::direction_for_locale(LabelLocale::Ar),
            crate::Direction::Rtl
        );
        assert_eq!(
            super::direction_for_locale(LabelLocale::Ko),
            crate::Direction::Ltr
        );
    }
}
