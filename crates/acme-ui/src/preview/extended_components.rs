use gpui_kit::{Context, Div, ParentElement as _, Styled as _, div, px};

use crate::{
    AlertDialog, AlertDialogTone, ButtonVariant, CodeBlock, Collapsible, CommandPalette,
    CommandPaletteItem, CopyButton, DateTimePicker, Fieldset, FormField, TagInput, button, text,
    theme,
};

use super::DesignPreview;

pub(super) fn render(preview: &DesignPreview, cx: &mut Context<DesignPreview>) -> Div {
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
        .child(CodeBlock::new("preview-code-ts", "// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return \"0.00\";\n  return sum(prices).toFixed(2);\n}").title("total.ts").language("ts"))
        .child(
            DateTimePicker::new("preview-datetime", "Publish window")
                .default_value("2026-03-10T09:30")
                .clearable(true)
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
                .default_values(["design-systems", "desktop"])
                .suggestions([
                    "accessibility",
                    "android",
                    "design-systems",
                    "desktop",
                    "ios",
                    "web",
                ])
                .placeholder("Add a tag..."),
        )
        .child(
            AlertDialog::new("preview-alert", false, "Delete workspace?")
                .tone(AlertDialogTone::Danger),
        )
        .child(
            button("preview-palette-open", "Open palette")
                .variant(ButtonVariant::Secondary)
                .self_start()
                .on_click(cx.listener(|this, _, _, cx| {
                    this.palette_open = true;
                    cx.notify();
                })),
        )
        .child(
            CommandPalette::new(
                "preview-palette",
                preview.palette_open,
                "Command palette",
                [
                    CommandPaletteItem::new("new", "New document")
                        .group("Create")
                        .shortcut("⌘N"),
                    CommandPaletteItem::new("export", "Export as PDF")
                        .group("Create")
                        .description("The document as it is shown")
                        .shortcut("⌘E"),
                    CommandPaletteItem::new("theme", "Toggle theme")
                        .group("Preferences")
                        .shortcut("⌘T"),
                ],
            )
            .placeholder("Type a command...")
            .on_open_change(cx.processor(|this, open: bool, _, cx| {
                this.palette_open = open;
                cx.notify();
            })),
        )
}
