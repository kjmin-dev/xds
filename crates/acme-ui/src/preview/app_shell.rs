use gpui_kit::{Context, Div, ParentElement as _, Styled as _, px};

use crate::AppShell;
use crate::AppShellSizeClass;
use crate::ButtonVariant;
use crate::ControlSize;
use crate::SegmentedControl;
use crate::SizeClass;
use crate::TextTone;
use crate::TextVariant;
use crate::button;
use crate::text;

use super::{DesignPreview, Look, column};

const SIZES: [(&str, AppShellSizeClass); 4] = [
    ("Auto", AppShellSizeClass::Auto),
    ("Compact", AppShellSizeClass::Compact),
    ("Medium", AppShellSizeClass::Medium),
    ("Expanded", AppShellSizeClass::Expanded),
];

#[derive(Default)]
pub(super) struct State {
    /// Which of [`SIZES`] the shell is given.
    given: usize,
    shown: Option<SizeClass>,
    drawer_open: bool,
}

pub(super) fn render(preview: &DesignPreview, look: Look, cx: &mut Context<DesignPreview>) -> Div {
    let state = &preview.app_shell;
    let drawer = cx.processor(|this, open: bool, _, cx| {
        this.app_shell.drawer_open = open;
        cx.notify();
    });
    let shown = cx.processor(|this, shown: SizeClass, _, cx| {
        this.app_shell.shown = Some(shown);
        cx.notify();
    });
    column(look.t)
        .child(
            SegmentedControl::new("preview-tier4-app-shell-size", SIZES.map(|(name, _)| name))
                .label("Size class")
                .selected(state.given)
                .on_change(cx.listener(|this, given: &usize, _, cx| {
                    this.app_shell.given = *given;
                    cx.notify();
                })),
        )
        .child(
            AppShell::new("preview-tier4-app-shell")
                .title("Acme Workspace")
                .size_class(SIZES[state.given].1)
                .on_size_class_change(shown)
                .sidebar(text("Sidebar navigation").p(px(look.t.space.s4)))
                .navigation_rail(text("Rail").p(px(look.t.space.s3)))
                .drawer_open(state.drawer_open)
                .on_drawer_open_change(drawer)
                .child(text("Main workspace content"))
                .child(
                    text(match state.shown {
                        Some(SizeClass::Compact) => "Compact: the sidebar is in the drawer",
                        Some(SizeClass::Medium) => "Medium: the navigation rail",
                        Some(SizeClass::Expanded) => "Expanded: the sidebar",
                        None => "Not laid out yet",
                    })
                    .variant(TextVariant::Detail)
                    .tone(TextTone::Secondary),
                )
                .children((state.shown == Some(SizeClass::Compact)).then(|| {
                    button("preview-tier4-app-shell-open", "Open the drawer")
                        .variant(ButtonVariant::Secondary)
                        .control_size(ControlSize::Sm)
                        .on_click(cx.listener(|this, _, _, cx| {
                            this.app_shell.drawer_open = true;
                            cx.notify();
                        }))
                })),
        )
}
