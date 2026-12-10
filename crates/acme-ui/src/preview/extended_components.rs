use gpui_kit::{App, Div, ParentElement as _, Styled as _, div, px};

use crate::{
    AlertDialog, AlertDialogTone, CodeBlock, Collapsible, CommandPalette, CommandPaletteItem,
    CopyButton, DateTimePicker, Fieldset, FormField, TagInput, text, theme,
};

pub fn render(cx: &App) -> Div {
    let t = theme(cx);
    div()
        .flex()
        .flex_col()
        .gap(px(t.space.s4))
        .child(
            Collapsible::new("preview-collapsible", "Release notes")
                .default_open(true)
                .child(text(
                    "Includes density tokens, reduced motion, and new components.",
                )),
        )
        .child(CopyButton::new("preview-copy", "npx xds create my-app").label("Copy command"))
        .child(
            CodeBlock::new("preview-code", "cargo add xds-ui\nxds doctor")
                .title("Install")
                .language("sh")
                .show_line_numbers(true),
        )
        .child(
            DateTimePicker::new("preview-datetime", "Publish window")
                .value("2026-03-10T09:30")
                .description("Scheduled in your local time zone."),
        )
        .child(
            FormField::new("preview-form-field", "Workspace slug")
                .required(true)
                .description("Lowercase letters and hyphens only.")
                .child(text("acme-design")),
        )
        .child(
            Fieldset::new("preview-fieldset", "Notification defaults")
                .description("Choose how release updates reach your team.")
                .child(text("Email digest enabled")),
        )
        .child(
            TagInput::new("preview-tags", "Reviewers")
                .values(["design-systems", "desktop"])
                .placeholder("Add a tag..."),
        )
        .child(
            AlertDialog::new("preview-alert", false, "Delete workspace?")
                .tone(AlertDialogTone::Danger),
        )
        .child(CommandPalette::new(
            "preview-palette",
            false,
            "Command palette",
            [CommandPaletteItem::new("new", "New document").shortcut("⌘N")],
        ))
}
