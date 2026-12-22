//! Localized built-in part labels matching `design/components.json` `labels`.
//!
//! Defaults use [`SharedString::from_static`] so constructing `Labels::default()` performs
//! zero heap allocations.

use acme_tokens::{LabelLocale, LocaleDirection};
use nsh_core::prelude::*;

/// The labels components give their own built-in parts, by key.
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
    pub status_error: SharedString,
    pub status_pending: SharedString,
    pub status_running: SharedString,
    pub status_success: SharedString,
    pub step_completed: SharedString,
    pub step_progress: SharedString,
    pub stop: SharedString,
    pub system: SharedString,
    pub tool_input: SharedString,
    pub tool_output: SharedString,
    pub user: SharedString,
    pub zoom: SharedString,
    // keep-sorted end
}

impl Default for Labels {
    fn default() -> Self {
        Self {
            // keep-sorted start
            approve: SharedString::from("Approve"),
            approved: SharedString::from("Approved"),
            assistant: SharedString::from("Assistant"),
            attach: SharedString::from("Attach"),
            back: SharedString::from("Back"),
            breadcrumb: SharedString::from("Breadcrumb"),
            browse_files: SharedString::from("Choose files"),
            cancel: SharedString::from("Cancel"),
            clear: SharedString::from("Clear"),
            close: SharedString::from("Close"),
            collapse: SharedString::from("Collapse"),
            collapse_row: SharedString::from("Collapse row"),
            color_area: SharedString::from("Color area"),
            columns: SharedString::from("Columns"),
            complete: SharedString::from("Complete"),
            confirm: SharedString::from("Confirm"),
            copied: SharedString::from("Copied"),
            copy: SharedString::from("Copy"),
            decrement: SharedString::from("Decrease"),
            dismiss: SharedString::from("Dismiss"),
            done: SharedString::from("Done"),
            drop_files: SharedString::from("Drop files here"),
            edit: SharedString::from("Edit"),
            edit_cell: SharedString::from("Edit cell"),
            edited: SharedString::from("Edited"),
            end: SharedString::from("End"),
            expand: SharedString::from("Expand"),
            expand_row: SharedString::from("Expand row"),
            filter_column: SharedString::from("Filter column"),
            finish: SharedString::from("Finish"),
            helpful: SharedString::from("Helpful"),
            hex_color: SharedString::from("Hex color"),
            hue: SharedString::from("Hue"),
            increment: SharedString::from("Increase"),
            jump_to_latest: SharedString::from("Jump to latest"),
            model: SharedString::from("Model"),
            more_actions: SharedString::from("More actions"),
            move_down: SharedString::from("Move down"),
            move_up: SharedString::from("Move up"),
            navigation: SharedString::from("Navigation"),
            next: SharedString::from("Next"),
            next_branch: SharedString::from("Next branch"),
            next_month: SharedString::from("Next month"),
            next_page: SharedString::from("Next page"),
            next_slide: SharedString::from("Next slide"),
            no_matches: SharedString::from("No matches"),
            not_helpful: SharedString::from("Not helpful"),
            optional: SharedString::from("Optional"),
            pagination: SharedString::from("Pagination"),
            pin_digit: SharedString::from("Digit {index} of {length}"),
            preview: SharedString::from("Preview"),
            previous_branch: SharedString::from("Previous branch"),
            previous_month: SharedString::from("Previous month"),
            previous_page: SharedString::from("Previous page"),
            previous_slide: SharedString::from("Previous slide"),
            reasoning: SharedString::from("Reasoning"),
            refresh: SharedString::from("Refresh"),
            regenerate: SharedString::from("Regenerate"),
            reject: SharedString::from("Reject"),
            rejected: SharedString::from("Rejected"),
            remove_item: SharedString::from("Remove {name}"),
            resize_column: SharedString::from("Resize column"),
            resize_pane: SharedString::from("Resize pane"),
            risk_high: SharedString::from("High risk"),
            risk_low: SharedString::from("Low risk"),
            risk_medium: SharedString::from("Medium risk"),
            select_all: SharedString::from("Select all"),
            select_row: SharedString::from("Select row"),
            send: SharedString::from("Send"),
            show_less: SharedString::from("Show less"),
            show_more: SharedString::from("Show more"),
            skip: SharedString::from("Skip"),
            sorted_ascending: SharedString::from("Sorted ascending"),
            sorted_descending: SharedString::from("Sorted descending"),
            sources: SharedString::from("Sources"),
            start: SharedString::from("Start"),
            status_error: SharedString::from("Error"),
            status_pending: SharedString::from("Pending"),
            status_running: SharedString::from("Running"),
            status_success: SharedString::from("Success"),
            step_completed: SharedString::from("Completed"),
            step_progress: SharedString::from("Step {index} of {length}"),
            stop: SharedString::from("Stop"),
            system: SharedString::from("System"),
            tool_input: SharedString::from("Input"),
            tool_output: SharedString::from("Output"),
            user: SharedString::from("User"),
            zoom: SharedString::from("Zoom"),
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
            approve: SharedString::from(preset.approve),
            approved: SharedString::from(preset.approved),
            assistant: SharedString::from(preset.assistant),
            attach: SharedString::from(preset.attach),
            back: SharedString::from(preset.back),
            breadcrumb: SharedString::from(preset.breadcrumb),
            browse_files: SharedString::from(preset.browse_files),
            cancel: SharedString::from(preset.cancel),
            clear: SharedString::from(preset.clear),
            close: SharedString::from(preset.close),
            collapse: SharedString::from(preset.collapse),
            collapse_row: SharedString::from(preset.collapse_row),
            color_area: SharedString::from(preset.color_area),
            columns: SharedString::from(preset.columns),
            complete: SharedString::from(preset.complete),
            confirm: SharedString::from(preset.confirm),
            copied: SharedString::from(preset.copied),
            copy: SharedString::from(preset.copy),
            decrement: SharedString::from(preset.decrement),
            dismiss: SharedString::from(preset.dismiss),
            done: SharedString::from(preset.done),
            drop_files: SharedString::from(preset.drop_files),
            edit: SharedString::from(preset.edit),
            edit_cell: SharedString::from(preset.edit_cell),
            edited: SharedString::from(preset.edited),
            end: SharedString::from(preset.end),
            expand: SharedString::from(preset.expand),
            expand_row: SharedString::from(preset.expand_row),
            filter_column: SharedString::from(preset.filter_column),
            finish: SharedString::from(preset.finish),
            helpful: SharedString::from(preset.helpful),
            hex_color: SharedString::from(preset.hex_color),
            hue: SharedString::from(preset.hue),
            increment: SharedString::from(preset.increment),
            jump_to_latest: SharedString::from(preset.jump_to_latest),
            model: SharedString::from(preset.model),
            more_actions: SharedString::from(preset.more_actions),
            move_down: SharedString::from(preset.move_down),
            move_up: SharedString::from(preset.move_up),
            navigation: SharedString::from(preset.navigation),
            next: SharedString::from(preset.next),
            next_branch: SharedString::from(preset.next_branch),
            next_month: SharedString::from(preset.next_month),
            next_page: SharedString::from(preset.next_page),
            next_slide: SharedString::from(preset.next_slide),
            no_matches: SharedString::from(preset.no_matches),
            not_helpful: SharedString::from(preset.not_helpful),
            optional: SharedString::from(preset.optional),
            pagination: SharedString::from(preset.pagination),
            pin_digit: SharedString::from(preset.pin_digit),
            preview: SharedString::from(preset.preview),
            previous_branch: SharedString::from(preset.previous_branch),
            previous_month: SharedString::from(preset.previous_month),
            previous_page: SharedString::from(preset.previous_page),
            previous_slide: SharedString::from(preset.previous_slide),
            reasoning: SharedString::from(preset.reasoning),
            refresh: SharedString::from(preset.refresh),
            regenerate: SharedString::from(preset.regenerate),
            reject: SharedString::from(preset.reject),
            rejected: SharedString::from(preset.rejected),
            remove_item: SharedString::from(preset.remove_item),
            resize_column: SharedString::from(preset.resize_column),
            resize_pane: SharedString::from(preset.resize_pane),
            risk_high: SharedString::from(preset.risk_high),
            risk_low: SharedString::from(preset.risk_low),
            risk_medium: SharedString::from(preset.risk_medium),
            select_all: SharedString::from(preset.select_all),
            select_row: SharedString::from(preset.select_row),
            send: SharedString::from(preset.send),
            show_less: SharedString::from(preset.show_less),
            show_more: SharedString::from(preset.show_more),
            skip: SharedString::from(preset.skip),
            sorted_ascending: SharedString::from(preset.sorted_ascending),
            sorted_descending: SharedString::from(preset.sorted_descending),
            sources: SharedString::from(preset.sources),
            start: SharedString::from(preset.start),
            status_error: SharedString::from(preset.status_error),
            status_pending: SharedString::from(preset.status_pending),
            status_running: SharedString::from(preset.status_running),
            status_success: SharedString::from(preset.status_success),
            step_completed: SharedString::from(preset.step_completed),
            step_progress: SharedString::from(preset.step_progress),
            stop: SharedString::from(preset.stop),
            system: SharedString::from(preset.system),
            tool_input: SharedString::from(preset.tool_input),
            tool_output: SharedString::from(preset.tool_output),
            user: SharedString::from(preset.user),
            zoom: SharedString::from(preset.zoom),
            // keep-sorted end
        }
    }

    /// Resolves a BCP-47 locale tag to its built-in [`Labels`] preset, falling back to English.
    #[must_use]
    pub fn for_locale(tag: &str) -> Self {
        Self::from_preset(LabelLocale::from_tag(tag))
    }
}

/// Registers labels for all subscribing components on the current NSH engine.
pub fn set_labels(labels: Labels) {
    if let Some(sig) = try_global::<Labels>() {
        sig.set(labels);
    }
}

/// Maps a built-in [`LabelLocale`] to its [`Direction`](crate::Direction).
#[must_use]
pub const fn direction_for_locale(locale: LabelLocale) -> crate::Direction {
    match locale.direction() {
        LocaleDirection::Ltr => crate::Direction::Ltr,
        LocaleDirection::Rtl => crate::Direction::Rtl,
    }
}

/// Applies a built-in [`LabelLocale`] preset and optionally updates the writing direction.
pub fn set_locale(locale: LabelLocale, apply_direction: bool) {
    batch(|| {
        set_labels(Labels::from_preset(locale));
        if apply_direction {
            crate::set_direction(direction_for_locale(locale));
        }
    });
}

/// Resolves a BCP-47 locale tag and applies its built-in labels (and optionally direction).
pub fn set_locale_tag(tag: &str, apply_direction: bool) {
    set_locale(LabelLocale::from_tag(tag), apply_direction);
}

/// The active [`Labels`].
#[must_use]
pub fn labels() -> Labels {
    try_global::<Labels>().map_or_else(Labels::default, |s| s.get())
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;

    use acme_tokens::{LabelLocale, LocaleDirection};

    use super::Labels;

    #[test]
    fn built_in_labels_match_contract_defaults() {
        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../design/components.json");
        let contract: serde_json::Value =
            serde_json::from_str(&std::fs::read_to_string(path).expect("contract is readable"))
                .expect("contract is JSON");
        let expected: BTreeMap<String, String> = contract["labels"]
            .as_object()
            .expect("contract lists labels")
            .iter()
            .filter_map(|(key, label)| {
                Some((key.clone(), label.get("default")?.as_str()?.to_owned()))
            })
            .collect();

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
            status_error,
            status_pending,
            status_running,
            status_success,
            step_completed,
            step_progress,
            stop,
            system,
            tool_input,
            tool_output,
            user,
            zoom,
            // keep-sorted end
        } = Labels::default();

        let actual: BTreeMap<String, String> = BTreeMap::from([
            ("approve".to_owned(), approve.to_string()),
            ("approved".to_owned(), approved.to_string()),
            ("assistant".to_owned(), assistant.to_string()),
            ("attach".to_owned(), attach.to_string()),
            ("back".to_owned(), back.to_string()),
            ("breadcrumb".to_owned(), breadcrumb.to_string()),
            ("browseFiles".to_owned(), browse_files.to_string()),
            ("cancel".to_owned(), cancel.to_string()),
            ("clear".to_owned(), clear.to_string()),
            ("close".to_owned(), close.to_string()),
            ("collapse".to_owned(), collapse.to_string()),
            ("collapseRow".to_owned(), collapse_row.to_string()),
            ("colorArea".to_owned(), color_area.to_string()),
            ("columns".to_owned(), columns.to_string()),
            ("complete".to_owned(), complete.to_string()),
            ("confirm".to_owned(), confirm.to_string()),
            ("copied".to_owned(), copied.to_string()),
            ("copy".to_owned(), copy.to_string()),
            ("decrement".to_owned(), decrement.to_string()),
            ("dismiss".to_owned(), dismiss.to_string()),
            ("done".to_owned(), done.to_string()),
            ("dropFiles".to_owned(), drop_files.to_string()),
            ("edit".to_owned(), edit.to_string()),
            ("editCell".to_owned(), edit_cell.to_string()),
            ("edited".to_owned(), edited.to_string()),
            ("end".to_owned(), end.to_string()),
            ("expand".to_owned(), expand.to_string()),
            ("expandRow".to_owned(), expand_row.to_string()),
            ("filterColumn".to_owned(), filter_column.to_string()),
            ("finish".to_owned(), finish.to_string()),
            ("helpful".to_owned(), helpful.to_string()),
            ("hexColor".to_owned(), hex_color.to_string()),
            ("hue".to_owned(), hue.to_string()),
            ("increment".to_owned(), increment.to_string()),
            ("jumpToLatest".to_owned(), jump_to_latest.to_string()),
            ("model".to_owned(), model.to_string()),
            ("moreActions".to_owned(), more_actions.to_string()),
            ("moveDown".to_owned(), move_down.to_string()),
            ("moveUp".to_owned(), move_up.to_string()),
            ("navigation".to_owned(), navigation.to_string()),
            ("next".to_owned(), next.to_string()),
            ("nextBranch".to_owned(), next_branch.to_string()),
            ("nextMonth".to_owned(), next_month.to_string()),
            ("nextPage".to_owned(), next_page.to_string()),
            ("nextSlide".to_owned(), next_slide.to_string()),
            ("noMatches".to_owned(), no_matches.to_string()),
            ("notHelpful".to_owned(), not_helpful.to_string()),
            ("optional".to_owned(), optional.to_string()),
            ("pagination".to_owned(), pagination.to_string()),
            ("pinDigit".to_owned(), pin_digit.to_string()),
            ("preview".to_owned(), preview.to_string()),
            ("previousBranch".to_owned(), previous_branch.to_string()),
            ("previousMonth".to_owned(), previous_month.to_string()),
            ("previousPage".to_owned(), previous_page.to_string()),
            ("previousSlide".to_owned(), previous_slide.to_string()),
            ("reasoning".to_owned(), reasoning.to_string()),
            ("refresh".to_owned(), refresh.to_string()),
            ("regenerate".to_owned(), regenerate.to_string()),
            ("reject".to_owned(), reject.to_string()),
            ("rejected".to_owned(), rejected.to_string()),
            ("removeItem".to_owned(), remove_item.to_string()),
            ("resizeColumn".to_owned(), resize_column.to_string()),
            ("resizePane".to_owned(), resize_pane.to_string()),
            ("riskHigh".to_owned(), risk_high.to_string()),
            ("riskLow".to_owned(), risk_low.to_string()),
            ("riskMedium".to_owned(), risk_medium.to_string()),
            ("selectAll".to_owned(), select_all.to_string()),
            ("selectRow".to_owned(), select_row.to_string()),
            ("send".to_owned(), send.to_string()),
            ("showLess".to_owned(), show_less.to_string()),
            ("showMore".to_owned(), show_more.to_string()),
            ("skip".to_owned(), skip.to_string()),
            ("sortedAscending".to_owned(), sorted_ascending.to_string()),
            ("sortedDescending".to_owned(), sorted_descending.to_string()),
            ("sources".to_owned(), sources.to_string()),
            ("start".to_owned(), start.to_string()),
            ("statusError".to_owned(), status_error.to_string()),
            ("statusPending".to_owned(), status_pending.to_string()),
            ("statusRunning".to_owned(), status_running.to_string()),
            ("statusSuccess".to_owned(), status_success.to_string()),
            ("stepCompleted".to_owned(), step_completed.to_string()),
            ("stepProgress".to_owned(), step_progress.to_string()),
            ("stop".to_owned(), stop.to_string()),
            ("system".to_owned(), system.to_string()),
            ("toolInput".to_owned(), tool_input.to_string()),
            ("toolOutput".to_owned(), tool_output.to_string()),
            ("user".to_owned(), user.to_string()),
            ("zoom".to_owned(), zoom.to_string()),
        ]);
        assert_eq!(actual, expected);

        let korean = Labels::for_locale("ko-KR");
        assert_ne!(korean.close, Labels::default().close);
        assert_eq!(LabelLocale::Ar.direction(), LocaleDirection::Rtl);
    }
}
