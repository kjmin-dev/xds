//! Tier 4 application shell, layout, media, navigation, and touch-first preview section.

use acme_tokens as tokens;
use nsh_core::prelude::*;

use super::{for_pointer, section_card};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::controls::switch;
use crate::components::tier4::{
    AppShell, AspectRatio, AspectRatioPreset, Fab, FabAction, FabSize, FabTone, FormWizard,
    FormWizardStep, Lightbox, LightboxItem, Menubar, MenubarItem, MenubarMenu, NativeSelect,
    NativeSelectOption, PullToRefresh, ScrollArea, ScrollOrientation, SortableList,
    SortableListItem, Spoiler, Stack, StackAlign, StackGap, StackLayout, SwipeAction,
    SwipeActionTone, SwipeableRow, Toolbar, ToolbarOrientation, Tour, TourStep, WheelOption,
    WheelPicker, tour_target,
};
use crate::components::typography::{TextTone, TextVariant, text as acme_text};
use crate::theme::{Input, input, theme, token_color};

pub(super) fn render() -> AnyElement {
    let tok = theme();
    let drawer_open = signal(false);
    let lightbox_open = signal(false);
    let tour_open = signal(false);
    let fab_open = signal(false);
    let wizard_step = signal(0_usize);
    let selected_tz = signal(SharedString::from("utc"));
    let wheel_val = signal(SharedString::from("md"));

    let place = move |name: &'static str| {
        view()
            .p(px(tok.space.s3))
            .child(acme_text(name).variant(TextVariant::Detail))
    };
    // One of the three, by the width the shell has, and a drawer over the page.
    let shell = AppShell::new()
        .title("Acme Workspace")
        .tab_bar(place("Tab bar"))
        .navigation_rail(place("Navigation rail"))
        .sidebar(move || place("Sidebar"))
        .drawer(move || place("Drawer"))
        .drawer_open(drawer_open)
        .on_drawer_open_change(move |open| drawer_open.set(open))
        .child(
            acme_text("Main content region inside AppShell")
                .variant(TextVariant::Body)
                .tone(TextTone::Secondary),
        );

    let ratio = AspectRatio::new()
        .ratio(AspectRatioPreset::SixteenNine)
        .child(
            view()
                .flex_1()
                .w_full()
                .bg(token_color(|c| c.background_raised))
                .items_center()
                .justify_center()
                .child(acme_text("16:9 AspectRatio").variant(TextVariant::Detail)),
        );

    let stack = Stack::new()
        .layout(StackLayout::Horizontal)
        .gap(StackGap::Sm)
        .align(StackAlign::Center)
        .wrap(true)
        .child(acme_text("Item A").variant(TextVariant::Body))
        .child(acme_text("Item B").variant(TextVariant::Body))
        .child(acme_text("Item C").variant(TextVariant::Body));

    let spoiler = Spoiler::new("Release notes")
        .max_lines(2)
        .child(
            acme_text(
                "Tier 4 introduces AppShell, AspectRatio, Stack, Spoiler, SortableList, FormWizard, NativeSelect, Lightbox, Tour, pointer-only Menubar/ScrollArea/Toolbar, and touch-only Fab/PullToRefresh/SwipeableRow/WheelPicker.",
            )
            .variant(TextVariant::Body)
            .tone(TextTone::Secondary),
        );

    let priorities = signal(vec![
        SortableListItem::new("1", "Design tokens").description("DTCG source of truth"),
        SortableListItem::new("2", "Component contract").description("Shared cross-client API"),
        SortableListItem::new("3", "Preview coverage").description("Light, dark, and RTL"),
        SortableListItem::new("4", "Release").disabled(true),
    ]);
    let sortable = SortableList::new("Priority order", priorities).on_reorder(move |ids| {
        priorities.update(|items| {
            items.sort_by_key(|item| ids.iter().position(|id| *id == item.id));
        });
    });

    let wizard = FormWizard::new(
        "Workspace setup",
        [
            FormWizardStep::new("s1", "Basics").description("Choose workspace name."),
            FormWizardStep::new("s2", "Members")
                .description("Invite your team.")
                .optional(true),
            FormWizardStep::new("s3", "Review").description("Confirm settings."),
        ],
        wizard_step,
    )
    .summary("Ready to provision workspace.")
    .on_step_change(move |step| wizard_step.set(step))
    .on_complete(|| {});

    let native_select = dynamic(move || {
        NativeSelect::new(
            "Timezone",
            [
                NativeSelectOption::new("utc", "UTC"),
                NativeSelectOption::new("pst", "Pacific (PST)"),
                NativeSelectOption::new("kst", "Korea (KST)"),
            ],
        )
        .value(selected_tz.get())
        .on_change(move |val| selected_tz.set(val))
        .into_element()
    });

    let overlays_row = view()
        .flex_row()
        .flex_wrap()
        .gap(px(tok.space.s2))
        .child(tour_target(
            "lightbox",
            button("Open Lightbox")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm)
                .on_press(move || lightbox_open.set(true)),
        ))
        .child(
            button("Start Tour")
                .variant(ButtonVariant::Secondary)
                .control_size(ControlSize::Sm)
                .on_press(move || tour_open.set(true)),
        )
        .child(
            Lightbox::new(
                lightbox_open,
                [
                    LightboxItem::new("img-1", "Design preview")
                        .caption("Token-backed media viewer"),
                    LightboxItem::new("img-2", "Component contract"),
                ],
            )
            .on_open_change(move |open| lightbox_open.set(open)),
        )
        .child(
            Tour::new(
                tour_open,
                [
                    TourStep::new("t1", "Welcome", "Explore Tier 4 components across inputs."),
                    TourStep::new("t2", "Media", "Opens the pictures over the page.")
                        .target("lightbox"),
                    TourStep::new("t3", "Order", "Drag a row, or use its buttons.")
                        .target("priorities"),
                ],
            )
            .on_open_change(move |open| tour_open.set(open)),
        );

    let mut body = view()
        .flex_col()
        .gap(px(tok.space.s3))
        .child(shell)
        .child(ratio)
        .child(stack)
        .child(spoiler)
        .child(tour_target("priorities", sortable))
        .child(wizard)
        .child(native_select)
        .child(overlays_row);

    if for_pointer() {
        let menubar = Menubar::new(
            "Application menu",
            [
                MenubarMenu::new(
                    "file",
                    "File",
                    [
                        MenubarItem::new("new", "New").shortcut("Cmd+N"),
                        MenubarItem::new("open", "Open").shortcut("Cmd+O"),
                        MenubarItem::new("recent", "Open recent").items([
                            MenubarItem::new("report", "Weekly report"),
                            MenubarItem::new("roadmap", "Roadmap"),
                        ]),
                        MenubarItem::new("line", "").separator(true),
                        MenubarItem::new("revert", "Revert").disabled(true),
                        MenubarItem::new("delete", "Delete").danger(true),
                    ],
                ),
                MenubarMenu::new(
                    "edit",
                    "Edit",
                    [MenubarItem::new("copy", "Copy").shortcut("Cmd+C")],
                ),
            ],
        )
        .on_select(|_| {});

        let toolbar = Toolbar::new("Formatting")
            .orientation(ToolbarOrientation::Horizontal)
            .child(
                button("Bold")
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm),
            )
            .child(
                button("Italic")
                    .variant(ButtonVariant::Ghost)
                    .control_size(ControlSize::Sm),
            )
            .child(switch(false).label("Spelling"));

        let scroll_area = ScrollArea::new("Recent events")
            .orientation(ScrollOrientation::Vertical)
            .fade_edges(true)
            .max_height(96.0)
            .child(acme_text("Event 1 · Tokens compiled").variant(TextVariant::Detail))
            .child(acme_text("Event 2 · Contrast verified").variant(TextVariant::Detail))
            .child(acme_text("Event 3 · Preview rendered").variant(TextVariant::Detail))
            .child(acme_text("Event 4 · Screens compared").variant(TextVariant::Detail))
            .child(acme_text("Event 5 · Library published").variant(TextVariant::Detail));

        body = body.child(menubar).child(toolbar).child(scroll_area);
    }

    if input() == Input::Touch {
        let fab = dynamic(move || {
            Fab::new(tokens::Icon::Plus, "Create")
                .size(FabSize::Md)
                .tone(FabTone::Accent)
                .open(fab_open.get())
                .actions([
                    FabAction::new("note", "New note").icon(tokens::Icon::FileText),
                    FabAction::new("task", "New task").icon(tokens::Icon::Check),
                ])
                .on_open_change(move |open| fab_open.set(open))
                .on_action(|_| {})
                .into_element()
        });

        let refreshing = signal(false);
        let ptr = PullToRefresh::new(refreshing)
            .on_refresh(move || {
                refreshing.set(true);
                set_timeout(std::time::Duration::from_secs(1), move || {
                    refreshing.set(false);
                });
            })
            .child(
                acme_text("Pull down to sync the feed.")
                    .variant(TextVariant::Detail)
                    .py(px(tok.space.s6)),
            );

        let swipe = SwipeableRow::new("Inbox message")
            .leading_actions([SwipeAction::new("pin", "Pin")
                .icon(tokens::Icon::Pin)
                .tone(SwipeActionTone::Accent)])
            .trailing_actions([SwipeAction::new("delete", "Delete")
                .icon(tokens::Icon::Trash)
                .tone(SwipeActionTone::Danger)])
            .on_action(|_| {})
            .child(acme_text("Swipe for the actions").variant(TextVariant::Body));

        let wheel = WheelPicker::new(
            "Density",
            [
                WheelOption::new("sm", "Compact"),
                WheelOption::new("md", "Comfortable"),
                WheelOption::new("lg", "Spacious"),
                WheelOption::new("xl", "Billboard").disabled(true),
            ],
            wheel_val,
        )
        .on_change(move |val| wheel_val.set(val));

        body = body.child(fab).child(ptr).child(swipe).child(wheel);
    }

    section_card(
        "Tier 4 Shell, Layout & Touch/Pointer",
        "AppShell, AspectRatio, Stack, Spoiler, SortableList, FormWizard, NativeSelect, Lightbox, Tour, plus pointer-only and touch-only controls.",
        body,
    )
}
