use gpui_kit::{App, Div, ParentElement as _};

use crate::AppShell;
use crate::AspectRatio;
use crate::AspectRatioValue;
use crate::ButtonVariant;
use crate::ControlSize;
use crate::FormWizard;
use crate::FormWizardStep;
use crate::Lightbox;
use crate::LightboxItem;
use crate::Menubar;
use crate::MenubarItem;
use crate::MenubarMenu;
use crate::NativeSelect;
use crate::NativeSelectOption;
use crate::NativeSelectSize;
use crate::ScrollArea;
use crate::ScrollOrientation;
use crate::SortableList;
use crate::SortableListItem;
use crate::Spoiler;
use crate::Stack;
use crate::StackAlign;
use crate::StackGap;
use crate::StackJustify;
use crate::StackLayout;
use crate::TextTone;
use crate::Toolbar;
use crate::ToolbarOrientation;
use crate::Tour;
use crate::TourStep;
use crate::button;
use crate::text;

use super::{Look, section};

pub fn render(look: Look, _cx: &App) -> Div {
    section("Tier 4 Layout, Media & Utilities", look.t)
        .child(
            Stack::new()
                .layout(StackLayout::Horizontal)
                .gap(StackGap::Md)
                .align(StackAlign::Center)
                .justify(StackJustify::Between)
                .wrap(true)
                .child(text("Stack start"))
                .child(text("Stack middle").tone(TextTone::Secondary))
                .child(text("Stack end")),
        )
        .child(
            AspectRatio::new()
                .ratio(AspectRatioValue::Ratio16x9)
                .child(text("16:9 AspectRatio frame")),
        )
        .child(
            AppShell::new("preview-tier4-app-shell")
                .title("Acme Workspace")
                .sidebar(text("Sidebar navigation"))
                .child(text("Main workspace content")),
        )
        .child(Menubar::new(
            "preview-tier4-menubar",
            "Application menu",
            [
                MenubarMenu::new(
                    "file",
                    "File",
                    [
                        MenubarItem::new("new", "New File").shortcut("⌘N"),
                        MenubarItem::new("save", "Save").shortcut("⌘S"),
                    ],
                ),
                MenubarMenu::new(
                    "edit",
                    "Edit",
                    [
                        MenubarItem::new("undo", "Undo").shortcut("⌘Z"),
                        MenubarItem::new("redo", "Redo").shortcut("⇧⌘Z"),
                    ],
                ),
            ],
        ))
        .child(
            Toolbar::new("preview-tier4-toolbar", "Formatting")
                .orientation(ToolbarOrientation::Horizontal)
                .child(
                    button("preview-tier4-tb-bold", "Bold")
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm),
                )
                .child(
                    button("preview-tier4-tb-italic", "Italic")
                        .variant(ButtonVariant::Ghost)
                        .control_size(ControlSize::Sm),
                ),
        )
        .child(
            ScrollArea::new("preview-tier4-scroll", "Release notes")
                .orientation(ScrollOrientation::Vertical)
                .fade_edges(true)
                .max_height(120.0)
                .child(text(
                    "Line 1: Unified tokens across all eleven clients.\n\
                     Line 2: Added Tier 4 layout, media, and utility components.\n\
                     Line 3: Verified WCAG AA contrast pairs in light and dark modes.\n\
                     Line 4: Updated localized labels for all built-in locales.",
                )),
        )
        .child(
            NativeSelect::new(
                "preview-tier4-native-select",
                "Region",
                [
                    NativeSelectOption::new("us-west", "US West"),
                    NativeSelectOption::new("eu-central", "EU Central"),
                    NativeSelectOption::new("ap-northeast", "AP Northeast"),
                ],
            )
            .value("us-west")
            .size(NativeSelectSize::Md),
        )
        .child(SortableList::new(
            "preview-tier4-sortable",
            "Deployment order",
            [
                SortableListItem::new("tokens", "Build design tokens")
                    .description("Generates platform token files"),
                SortableListItem::new("checks", "Run contract tests")
                    .description("Validates component APIs"),
                SortableListItem::new("publish", "Publish release artifacts"),
            ],
        ))
        .child(
            Spoiler::new("preview-tier4-spoiler", "Additional details")
                .max_lines(2)
                .child(text(
                    "This long explanation can be collapsed to keep dense views scannable, \
                     then expanded on demand with the Show more toggle.",
                )),
        )
        .child(
            FormWizard::new(
                "preview-tier4-wizard",
                "Project setup",
                [
                    FormWizardStep::new("basics", "Basics").description("Name your workspace."),
                    FormWizardStep::new("clients", "Clients").description("Pick target platforms."),
                    FormWizardStep::new("review", "Review").optional(true),
                ],
                1,
            )
            .summary("2 of 3 steps configured")
            .child(text("Select which client frameworks to scaffold.")),
        )
        .child(
            Lightbox::new(
                "preview-tier4-lightbox",
                false,
                [
                    LightboxItem::new("img-1", "Token architecture diagram")
                        .src("docs/assets/tokens.png")
                        .caption("Single DTCG token source compiled for every client."),
                    LightboxItem::new("img-2", "Contrast matrix").src("docs/assets/contrast.png"),
                ],
            )
            .index(0),
        )
        .child(
            Tour::new(
                "preview-tier4-tour",
                false,
                [
                    TourStep::new(
                        "welcome",
                        "Welcome to Acme",
                        "Explore components across light, dark, and high-contrast modes.",
                    ),
                    TourStep::new(
                        "tokens",
                        "Token-driven styling",
                        "Every color, radius, and spacing value flows from design/tokens.",
                    ),
                ],
            )
            .current_step(0),
        )
}
