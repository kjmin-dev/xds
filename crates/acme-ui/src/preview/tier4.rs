use gpui_kit::{Context, Div, ParentElement as _, Styled as _};

use crate::AspectRatio;
use crate::AspectRatioValue;
use crate::Badge;
use crate::ButtonVariant;
use crate::ControlSize;
use crate::NativeSelect;
use crate::NativeSelectOption;
use crate::NativeSelectSize;
use crate::ScrollArea;
use crate::ScrollOrientation;
use crate::Spoiler;
use crate::Stack;
use crate::StackAlign;
use crate::StackGap;
use crate::StackJustify;
use crate::StackLayout;
use crate::TextTone;
use crate::Toolbar;
use crate::ToolbarOrientation;
use crate::button;
use crate::text;
use crate::tour_target;

use super::{
    DesignPreview, Look, app_shell, form_wizard, lightbox, menubar, row, section, sortable_list,
    tour,
};

const NOTES: [&str; 8] = [
    "Unified tokens across all eleven clients.",
    "Added Tier 4 layout, media, and utility components.",
    "Verified WCAG AA contrast pairs in light and dark modes.",
    "Updated localized labels for all built-in locales.",
    "Menus open over the page, and their keys move between them.",
    "Toolbars are one stop of the tab order.",
    "Scroll areas fade at an edge with more beyond it.",
    "Rows are dragged into order by their handles.",
];

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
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
        .child(app_shell::render(preview, look, cx))
        .child(menubar::render(preview, look, cx))
        .child(
            tour_target(
                tour::TOOLBAR,
                Toolbar::new("preview-tier4-toolbar", "Formatting")
                    .orientation(ToolbarOrientation::Horizontal)
                    .children(
                        [
                            ("bold", "Bold", false),
                            ("italic", "Italic", false),
                            ("strike", "Strikethrough", true),
                            ("code", "Code", false),
                        ]
                        .map(|(id, label, disabled)| {
                            button(format!("preview-tier4-tb-{id}"), label)
                                .variant(ButtonVariant::Ghost)
                                .control_size(ControlSize::Sm)
                                .disabled(disabled)
                        }),
                    ),
            )
            .scrolled_by(&preview.scroll),
        )
        .child(
            ScrollArea::new("preview-tier4-scroll", "Release notes")
                .orientation(ScrollOrientation::Vertical)
                .fade_edges(true)
                .max_height(120.0)
                .children(NOTES.map(text))
                .child(
                    tour_target(tour::NOTES, text("The last note, at the end."))
                        .scrolled_by(&preview.scroll),
                ),
        )
        .child(
            ScrollArea::new("preview-tier4-scroll-line", "Release branches")
                .orientation(ScrollOrientation::Horizontal)
                .fade_edges(true)
                .child(
                    row(look.t, look.dir)
                        .flex_none()
                        .flex_nowrap()
                        .w_auto()
                        .children(
                            (1..=24)
                                .map(|number| Badge::new(format!("release-{number}")).flex_none()),
                        ),
                ),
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
        .child(
            tour_target(tour::ORDER, sortable_list::render(preview, cx))
                .scrolled_by(&preview.scroll),
        )
        .child(
            Spoiler::new("preview-tier4-spoiler", "Additional details")
                .max_lines(2)
                .child(text(
                    "This long explanation can be collapsed to keep dense views scannable, \
                     then expanded on demand with the Show more toggle.",
                )),
        )
        .child(form_wizard::render(preview, cx))
        .child(lightbox::render(preview, look, cx))
        .child(tour::render(preview, look, cx))
}
