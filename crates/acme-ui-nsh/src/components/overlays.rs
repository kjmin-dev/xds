//! Overlays, dialogs, popovers, menus, tooltips, and command palette:
//! [`Dialog`], [`AlertDialog`], [`Drawer`], [`Popover`], [`HoverCard`],
//! [`Menu`], [`Tooltip`], [`CommandPalette`].

use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::keymap::{Keystroke, When};
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::media::{IconSize, icon};
use crate::components::sheet::{LIST_SHARE, Row, SheetOptions, opener, row, sheet, trigger};
use crate::components::typography::{Kbd, divider};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::theme::{Input, TypographyExt as _, active_hsla, input, sizes, theme, token_color};
use crate::variants::{TooltipVariant, TooltipVariantStyle};

/// Modal dialog with title, description, body, actions, and backdrop dismissal.
pub struct Dialog {
    open: bool,
    title: SharedString,
    description: Option<SharedString>,
    children: Vec<AnyElement>,
    actions: Vec<AnyElement>,
    dismissible: bool,
    on_close: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Dialog {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            open: true,
            title: title.into(),
            description: None,
            children: Vec::new(),
            actions: Vec::new(),
            dismissible: true,
            on_close: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.actions.push(action.into_element());
        self
    }

    pub const fn dismissible(mut self, dismissible: bool) -> Self {
        self.dismissible = dismissible;
        self
    }

    pub fn on_close(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }
}

styled_root!(Dialog);

impl IntoElement for Dialog {
    fn into_element(self) -> AnyElement {
        if !self.open {
            return view().into_element();
        }
        let t = theme();
        let l = labels();
        let on_close = self.on_close;

        let mut header = view()
            .flex_row()
            .items_center()
            .justify_between()
            .gap(px(t.space.s3))
            .child(
                text(self.title)
                    .typography(t.typography.heading)
                    .text_color(token_color(|c| c.text_primary)),
            );

        if self.dismissible
            && let Some(cb) = &on_close
        {
            let cb = cb.clone();
            header = header.child(
                nsh_base::button()
                    .accessibility_label(Some(l.close))
                    .size(px(28.0))
                    .items_center()
                    .justify_center()
                    .rounded(px(t.radius.sm))
                    .hover(|st| st.bg(token_color(|c| c.control_hover)))
                    .on_press(move |(): &()| cb())
                    .child(
                        icon(tokens::Icon::X)
                            .icon_size(IconSize::Sm)
                            .text_color(token_color(|c| c.text_secondary)),
                    ),
            );
        }

        let mut panel = view()
            .flex_col()
            .gap(px(t.space.s3))
            .w(px(440.0))
            .p(px(t.space.s5))
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_raised))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .child(header);

        if let Some(desc) = self.description {
            panel = panel.child(
                text(desc)
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        if !self.children.is_empty() {
            panel = panel.child(
                view()
                    .flex_col()
                    .gap(px(t.space.s2))
                    .children(self.children),
            );
        }
        if !self.actions.is_empty() {
            panel = panel.child(
                view()
                    .flex_row()
                    .items_center()
                    .justify_end()
                    .gap(px(t.space.s2))
                    .pt(px(t.space.s2))
                    .children(self.actions),
            );
        }

        let panel = apply_style(panel, self.style);
        let mut dlg = nsh_core::element::modal()
            .close_on_escape(self.dismissible)
            .child(
                view()
                    .flex_1()
                    .items_center()
                    .justify_center()
                    .bg(token_color(|c| c.scrim))
                    .child(panel),
            );
        if self.dismissible
            && let Some(cb) = on_close
        {
            dlg = dlg.on_cancel(move || cb());
        }
        dlg.into_element()
    }
}

/// Semantic tone for [`AlertDialog`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum AlertDialogTone {
    #[default]
    Default,
    Danger,
}

/// Confirmation dialog with cancel and confirm actions.
pub struct AlertDialog {
    open: bool,
    title: SharedString,
    description: Option<SharedString>,
    tone: Option<AlertDialogTone>,
    confirm_label: Option<SharedString>,
    cancel_label: Option<SharedString>,
    loading: bool,
    on_confirm: Option<Rc<dyn Fn()>>,
    on_cancel: Option<Rc<dyn Fn()>>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl AlertDialog {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            open: true,
            title: title.into(),
            description: None,
            tone: None,
            confirm_label: None,
            cancel_label: None,
            loading: false,
            on_confirm: None,
            on_cancel: None,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub const fn tone(mut self, tone: AlertDialogTone) -> Self {
        self.tone = Some(tone);
        self
    }

    pub fn confirm_label(mut self, label: impl Into<SharedString>) -> Self {
        self.confirm_label = Some(label.into());
        self
    }

    pub fn cancel_label(mut self, label: impl Into<SharedString>) -> Self {
        self.cancel_label = Some(label.into());
        self
    }

    pub const fn loading(mut self, loading: bool) -> Self {
        self.loading = loading;
        self
    }

    pub fn on_confirm(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_confirm = Some(Rc::new(handler));
        self
    }

    pub fn on_cancel(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_cancel = Some(Rc::new(handler));
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(AlertDialog);

impl IntoElement for AlertDialog {
    fn into_element(self) -> AnyElement {
        if !self.open {
            return view().into_element();
        }
        let tone = self
            .tone
            .or_else(|| defaults().alert_dialog.tone)
            .unwrap_or_default();
        let l = labels();
        let confirm_variant = match tone {
            AlertDialogTone::Default => ButtonVariant::Primary,
            AlertDialogTone::Danger => ButtonVariant::Danger,
        };
        let on_cancel = self.on_cancel;
        let on_open_cancel = self.on_open_change.clone();
        let on_open_confirm = self.on_open_change;
        let on_confirm = self.on_confirm;

        let cancel_btn = button(self.cancel_label.unwrap_or(l.cancel))
            .variant(ButtonVariant::Secondary)
            .control_size(ControlSize::Md)
            .disabled(self.loading)
            .on_press(move || {
                if let Some(cb) = &on_cancel {
                    cb();
                }
                if let Some(cb) = &on_open_cancel {
                    cb(false);
                }
            });

        let confirm_btn = button(self.confirm_label.unwrap_or(l.confirm))
            .variant(confirm_variant)
            .control_size(ControlSize::Md)
            .loading(self.loading)
            .on_press(move || {
                if let Some(cb) = &on_confirm {
                    cb();
                }
                if let Some(cb) = &on_open_confirm {
                    cb(false);
                }
            });

        let mut dlg = Dialog::new(self.title)
            .open(self.open)
            .dismissible(false)
            .action(cancel_btn)
            .action(confirm_btn);
        if let Some(desc) = self.description {
            dlg = dlg.description(desc);
        }
        apply_style(dlg, self.style).into_element()
    }
}

/// Edge that a [`Drawer`] slides in from.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum DrawerSide {
    Left,
    #[default]
    Right,
}

/// Side-anchored modal drawer panel.
pub struct Drawer {
    open: bool,
    title: SharedString,
    description: Option<SharedString>,
    children: Vec<AnyElement>,
    actions: Vec<AnyElement>,
    side: DrawerSide,
    dismissible: bool,
    close_label: Option<SharedString>,
    on_close: Option<Rc<dyn Fn()>>,
    style: StyleRefinement,
}

impl Drawer {
    pub fn new(title: impl Into<SharedString>) -> Self {
        Self {
            open: true,
            title: title.into(),
            description: None,
            children: Vec::new(),
            actions: Vec::new(),
            side: DrawerSide::Right,
            dismissible: true,
            close_label: None,
            on_close: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn description(mut self, description: impl Into<SharedString>) -> Self {
        self.description = Some(description.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub fn action(mut self, action: impl IntoElement) -> Self {
        self.actions.push(action.into_element());
        self
    }

    pub const fn side(mut self, side: DrawerSide) -> Self {
        self.side = side;
        self
    }

    pub const fn dismissible(mut self, dismissible: bool) -> Self {
        self.dismissible = dismissible;
        self
    }

    pub fn close_label(mut self, label: impl Into<SharedString>) -> Self {
        self.close_label = Some(label.into());
        self
    }

    pub fn on_close(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_close = Some(Rc::new(handler));
        self
    }
}

styled_root!(Drawer);

impl IntoElement for Drawer {
    fn into_element(self) -> AnyElement {
        if !self.open {
            return view().into_element();
        }
        let t = theme();
        let l = labels();
        let on_close = self.on_close;

        let mut header = view().flex_row().items_center().justify_between().child(
            text(self.title)
                .typography(t.typography.heading)
                .text_color(token_color(|c| c.text_primary)),
        );

        if self.dismissible
            && let Some(cb) = &on_close
        {
            let cb = cb.clone();
            let close_lbl = self.close_label.unwrap_or(l.close);
            header = header.child(
                nsh_base::button()
                    .accessibility_label(Some(close_lbl))
                    .size(px(28.0))
                    .items_center()
                    .justify_center()
                    .rounded(px(t.radius.sm))
                    .hover(|st| st.bg(token_color(|c| c.control_hover)))
                    .on_press(move |(): &()| cb())
                    .child(
                        icon(tokens::Icon::X)
                            .icon_size(IconSize::Sm)
                            .text_color(token_color(|c| c.text_secondary)),
                    ),
            );
        }

        let mut panel = view()
            .flex_col()
            .w(px(360.0))
            .h_full()
            .p(px(t.space.s5))
            .gap(px(t.space.s3))
            .bg(token_color(|c| c.background_raised))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .child(header);

        if let Some(desc) = self.description {
            panel = panel.child(
                text(desc)
                    .typography(t.typography.body)
                    .text_color(token_color(|c| c.text_secondary)),
            );
        }
        if !self.children.is_empty() {
            panel = panel.child(
                view()
                    .flex_col()
                    .flex_1()
                    .gap(px(t.space.s2))
                    .children(self.children),
            );
        }
        if !self.actions.is_empty() {
            panel = panel.child(
                view()
                    .flex_row()
                    .justify_end()
                    .gap(px(t.space.s2))
                    .children(self.actions),
            );
        }

        let panel = apply_style(panel, self.style);
        let mut container = view().flex_1().flex_row().bg(token_color(|c| c.scrim));
        container = match self.side {
            DrawerSide::Left => container.justify_start().child(panel),
            DrawerSide::Right => container.justify_end().child(panel),
        };

        let mut dlg = nsh_core::element::modal()
            .close_on_escape(self.dismissible)
            .child(container);
        if self.dismissible
            && let Some(cb) = on_close
        {
            dlg = dlg.on_cancel(move || cb());
        }
        dlg.into_element()
    }
}

/// Placement side for [`Popover`], [`HoverCard`], and [`Tooltip`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum PopoverPlacement {
    Top,
    #[default]
    Bottom,
    Left,
    Right,
}

impl PopoverPlacement {
    const fn to_nsh(self) -> Placement {
        match self {
            Self::Top => Placement::Top,
            Self::Bottom => Placement::Bottom,
            Self::Left => Placement::Left,
            Self::Right => Placement::Right,
        }
    }
}

/// A surface beside its trigger, built directly on `nsh_base::popover`. Where a finger presses
/// it, a [`BottomSheet`](crate::BottomSheet) titled with `title`, which `placement` does not
/// move and `close_label` names the closing of.
pub struct Popover {
    title: Option<SharedString>,
    trigger: AnyElement,
    children: Vec<AnyElement>,
    placement: PopoverPlacement,
    close_label: Option<SharedString>,
    open: Option<Reactive<bool>>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl Popover {
    pub fn new(trigger: impl IntoElement) -> Self {
        Self {
            title: None,
            trigger: trigger.into_element(),
            children: Vec::new(),
            placement: PopoverPlacement::Bottom,
            close_label: None,
            open: None,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn title(mut self, title: impl Into<SharedString>) -> Self {
        self.title = Some(title.into());
        self
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub const fn placement(mut self, placement: PopoverPlacement) -> Self {
        self.placement = placement;
        self
    }

    pub fn close_label(mut self, label: impl Into<SharedString>) -> Self {
        self.close_label = Some(label.into());
        self
    }

    /// Whether it shows, where the app keeps that: a signal or a closure opens and closes it in
    /// place as it changes, where a plain value only decides once.
    pub fn open(mut self, open: impl IntoReactive<bool>) -> Self {
        self.open = Some(open.into_reactive());
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(Popover);

impl Popover {
    /// The popover as a sheet, for a finger: its own state unless the app gave `open`, which
    /// then only `on_open_change` changes.
    fn into_sheet(self) -> AnyElement {
        let t = theme();
        let controlled = self.open;
        let own = signal(false);
        // A memo, which the trigger and the panel both read.
        let shown = computed(move || controlled.as_ref().map_or_else(|| own.get(), Reactive::get));
        let shown = move || shown.get();
        let on_open_change = self.on_open_change;
        let change: Rc<dyn Fn(bool)> = Rc::new(move |open| {
            own.set(open);
            if let Some(on_open_change) = &on_open_change {
                on_open_change(open);
            }
        });
        let opened = change.clone();
        let trigger = opener(self.trigger, false, shown, move || opened(true));
        let panel = sheet(
            shown,
            Rc::new(move || change(false)),
            SheetOptions {
                title: self.title,
                close_label: self.close_label,
                ..SheetOptions::default()
            },
            view()
                .flex_col()
                .gap(px(t.space.s3))
                .w_full()
                .children(self.children),
        );
        apply_style(view().child(trigger).child(panel), self.style).into_element()
    }
}

impl IntoElement for Popover {
    fn into_element(self) -> AnyElement {
        if input() == Input::Touch {
            return self.into_sheet();
        }
        let t = theme();
        let trigger = trigger(self.trigger);
        let mut pop = nsh_base::popover()
            .placement(self.placement.to_nsh())
            .offset(px(6.0))
            .popup_style(move |st| {
                st.p(px(t.space.s3))
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
            })
            .trigger(trigger);

        if let Some(open) = self.open {
            pop = pop.open(move || Some(open.get()));
        }
        if let Some(cb) = self.on_open_change {
            pop = pop.on_open_change(move |ev: &nsh_base::PopoverEvent| {
                if let nsh_base::PopoverEvent::OpenChange(open, _) = *ev {
                    cb(open);
                }
            });
        }
        if let Some(title) = self.title {
            pop = pop.child(
                text(title)
                    .pb(px(t.space.s1))
                    .typography(t.typography.label)
                    .text_color(token_color(|c| c.text_primary)),
            );
        }
        pop = pop.children(self.children);
        apply_style(view().child(pop), self.style).into_element()
    }
}

/// Hover-triggered preview card built directly on `nsh_base::hover_card`.
pub struct HoverCard {
    trigger: AnyElement,
    children: Vec<AnyElement>,
    placement: PopoverPlacement,
    open: Option<Reactive<bool>>,
    default_open: bool,
    open_delay: u64,
    close_delay: u64,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    style: StyleRefinement,
}

impl HoverCard {
    pub fn new(trigger: impl IntoElement) -> Self {
        Self {
            trigger: trigger.into_element(),
            children: Vec::new(),
            placement: PopoverPlacement::Bottom,
            open: None,
            default_open: false,
            open_delay: 300,
            close_delay: 150,
            on_open_change: None,
            style: StyleRefinement::default(),
        }
    }

    pub fn child(mut self, child: impl IntoElement) -> Self {
        self.children.push(child.into_element());
        self
    }

    pub const fn placement(mut self, placement: PopoverPlacement) -> Self {
        self.placement = placement;
        self
    }

    /// Whether it shows, where the app keeps that: a signal or a closure opens and closes it in
    /// place as it changes, where a plain value only decides once.
    pub fn open(mut self, open: impl IntoReactive<bool>) -> Self {
        self.open = Some(open.into_reactive());
        self
    }

    pub const fn default_open(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }

    pub const fn open_delay(mut self, millis: u64) -> Self {
        self.open_delay = millis;
        self
    }

    pub const fn close_delay(mut self, millis: u64) -> Self {
        self.close_delay = millis;
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(HoverCard);

impl IntoElement for HoverCard {
    fn into_element(self) -> AnyElement {
        let t = theme();
        let trigger = self.trigger;
        let mut hc = nsh_base::hover_card()
            .placement(self.placement.to_nsh())
            .default_open(self.default_open)
            .open_delay(self.open_delay as f64)
            .close_delay(self.close_delay as f64)
            .popup_style(move |st| {
                st.p(px(t.space.s3))
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
            })
            .trigger(trigger)
            .children(self.children);

        if let Some(open) = self.open {
            hc = hc.open(move || Some(open.get()));
        }
        if let Some(cb) = self.on_open_change {
            hc = hc.on_open_change(move |ev: &nsh_base::HoverCardEvent| {
                if let nsh_base::HoverCardEvent::OpenChange(open, _) = *ev {
                    cb(open);
                }
            });
        }
        apply_style(view().child(hc), self.style).into_element()
    }
}

/// Alignment for [`Menu`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum MenuAlign {
    #[default]
    Start,
    End,
}

/// Trigger interaction mode for [`Menu`].
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, PropEnum)]
pub enum MenuTriggerMode {
    #[default]
    Press,
    Context,
}

/// One action item inside a [`Menu`].
pub struct MenuItem {
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub shortcut: Option<SharedString>,
    pub danger: bool,
    pub disabled: bool,
    pub on_select: Option<Rc<dyn Fn()>>,
}

impl MenuItem {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            icon: None,
            shortcut: None,
            danger: false,
            disabled: false,
            on_select: None,
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn danger(mut self, danger: bool) -> Self {
        self.danger = danger;
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn on_select(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

enum MenuEntry {
    Item(MenuItem),
    Separator,
}

/// A list of actions that opens from its trigger: a popup of compact rows lined up with it,
/// built over `nsh_base::popover`, and where a finger presses it a
/// [`BottomSheet`](crate::BottomSheet) titled with `label`, its items full list rows, which
/// `align` does not move. A context menu opens on a secondary click or Shift and F10, and
/// there on a long press.
pub struct Menu {
    trigger: AnyElement,
    entries: Vec<MenuEntry>,
    label: Option<SharedString>,
    align: MenuAlign,
    default_open: bool,
    trigger_mode: MenuTriggerMode,
    style: StyleRefinement,
}

impl Menu {
    pub fn new(trigger: impl IntoElement) -> Self {
        Self {
            trigger: trigger.into_element(),
            entries: Vec::new(),
            label: None,
            align: MenuAlign::Start,
            default_open: false,
            trigger_mode: MenuTriggerMode::Press,
            style: StyleRefinement::default(),
        }
    }

    pub fn item(mut self, item: MenuItem) -> Self {
        self.entries.push(MenuEntry::Item(item));
        self
    }

    pub fn separator(mut self) -> Self {
        self.entries.push(MenuEntry::Separator);
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub const fn align(mut self, align: MenuAlign) -> Self {
        self.align = align;
        self
    }

    pub const fn default_open(mut self, open: bool) -> Self {
        self.default_open = open;
        self
    }

    pub const fn trigger_mode(mut self, mode: MenuTriggerMode) -> Self {
        self.trigger_mode = mode;
        self
    }
}

styled_root!(Menu);

impl Menu {
    /// The menu as a sheet, for a finger. Shortcuts are a keyboard's, so its rows show none.
    fn into_sheet(self) -> AnyElement {
        let t = theme();
        let open = signal(self.default_open);
        let entries: Rc<[MenuEntry]> = Rc::from(self.entries);
        let label = self.label;
        let menu_label = label.clone();
        let trigger = opener(
            self.trigger,
            self.trigger_mode == MenuTriggerMode::Context,
            move || open.get(),
            move || open.set(true),
        );
        let content = when(
            move || open.get(),
            move || {
                let mut rows = view().flex_col().w_full().gap(px(t.space.s0_5));
                if let Some(label) = menu_label.clone() {
                    rows = rows.role(AccessibilityRole::Menu).label(label);
                }
                for entry in entries.iter() {
                    rows = match entry {
                        MenuEntry::Separator => rows.child(divider().my(px(t.space.s1))),
                        MenuEntry::Item(item) => {
                            let on_select = item.on_select.clone();
                            rows.child(row(
                                Row {
                                    label: item.label.clone(),
                                    icon: item.icon,
                                    danger: item.danger,
                                    disabled: item.disabled,
                                },
                                None,
                                move || {
                                    open.set(false);
                                    if let Some(on_select) = &on_select {
                                        on_select();
                                    }
                                },
                            ))
                        }
                    };
                }
                // A long menu scrolls inside the sheet, which keeps the page showing above it.
                scroll()
                    .w_full()
                    .max_h(px(window().height.0 * LIST_SHARE))
                    .child(rows)
            },
        );
        let panel = sheet(
            move || open.get(),
            Rc::new(move || open.set(false)),
            SheetOptions {
                title: label,
                ..SheetOptions::default()
            },
            content,
        );
        apply_style(view().child(trigger).child(panel), self.style).into_element()
    }
}

impl IntoElement for Menu {
    fn into_element(self) -> AnyElement {
        if input() == Input::Touch {
            return self.into_sheet();
        }
        let t = theme();
        let s = sizes();
        let open = signal(self.default_open);
        let align = match self.align {
            MenuAlign::Start => Align::Start,
            MenuAlign::End => Align::End,
        };
        let context = self.trigger_mode == MenuTriggerMode::Context;
        let entries: Rc<[MenuEntry]> = Rc::from(self.entries);
        let label = self.label;

        let list_col = when(
            move || open.get(),
            move || {
                let mut list_col = view().flex_col().min_w(px(180.0)).gap(px(2.0));
                if let Some(lbl) = label.clone() {
                    list_col = list_col.role(AccessibilityRole::Menu).label(lbl);
                }
                for entry in entries.iter() {
                    match entry {
                        MenuEntry::Separator => {
                            list_col = list_col.child(divider().my(px(t.space.s1)));
                        }
                        MenuEntry::Item(item) => {
                            let fg = if item.disabled {
                                token_color(|c| c.text_disabled)
                            } else if item.danger {
                                token_color(|c| c.status_danger)
                            } else {
                                token_color(|c| c.text_primary)
                            };
                            let mut row = nsh_base::button()
                                .disabled(item.disabled)
                                .role(Some(AccessibilityRole::Menuitem))
                                .flex_row()
                                .items_center()
                                .justify_between()
                                .gap(px(t.space.s3))
                                .w_full()
                                .h(px(s.control_sm))
                                .px(px(t.space.s2))
                                .rounded(px(t.radius.sm))
                                .hover(|st| st.bg(token_color(|c| c.control_hover)));

                            let mut left = view().flex_row().items_center().gap(px(t.space.s2));
                            if let Some(ic) = item.icon {
                                left = left.child(icon(ic).icon_size(IconSize::Sm).text_color(fg));
                            }
                            left = left.child(
                                text(item.label.clone())
                                    .typography(t.typography.body)
                                    .text_color(fg),
                            );
                            row = row.child(left);
                            if let Some(sc) = item.shortcut.clone() {
                                row = row.child(Kbd::new(sc));
                            }
                            if let Some(cb) = item.on_select.clone() {
                                let disabled = item.disabled;
                                row = row.on_press(move |(): &()| {
                                    if !disabled {
                                        open.set(false);
                                        cb();
                                    }
                                });
                            }
                            list_col = list_col.child(row);
                        }
                    }
                }
                list_col
            },
        );

        let pop = nsh_base::popover()
            .open(move || Some(open.get()))
            .on_open_change(move |ev: &nsh_base::PopoverEvent| {
                if let nsh_base::PopoverEvent::OpenChange(next, _) = *ev {
                    open.set(next);
                }
            })
            .placement(Placement::Bottom)
            .align(align)
            .offset(px(4.0))
            .popup_style(move |st| {
                st.p(px(t.space.s1))
                    .rounded(px(t.radius.md))
                    .bg(token_color(|c| c.background_raised))
                    .border_1()
                    .border_color(token_color(|c| c.border_default))
            });
        let host = if context {
            // The region keeps its own presses and those of what it holds, so it is what the
            // popup is placed against and not its trigger, which would take them.
            let region = element_ref();
            let within = signal(false);
            region.on_focus_in(move || within.set(true));
            region.on_focus_out(move || within.set(false));
            effect(move || {
                if within.get() {
                    // What the keyboard has for the secondary button.
                    on_key_with(
                        "shift+f10",
                        KeyOptions {
                            for_focus: true,
                            ..KeyOptions::default()
                        },
                        move |_| open.set(true),
                    );
                }
            });
            view()
                .child(
                    view()
                        .element_ref(&region)
                        .on_context_menu(move |_: &ContextMenuEvent| open.set(true))
                        .child(self.trigger),
                )
                .child(pop.anchor(region).child(list_col))
        } else {
            view().child(pop.trigger(trigger(self.trigger)).child(list_col))
        };

        apply_style(host, self.style).into_element()
    }
}

/// Placement for [`Tooltip`].
pub type TooltipPlacement = PopoverPlacement;

/// Hover/focus hint overlay built on `nsh_base::tooltip`.
pub struct Tooltip {
    variant: Option<TooltipVariantStyle>,
    label: SharedString,
    shortcut: Option<SharedString>,
    placement: TooltipPlacement,
    child: AnyElement,
    style: StyleRefinement,
}

/// Creates a [`Tooltip`] wrapping `child`.
pub fn tooltip(label: impl Into<SharedString>, child: impl IntoElement) -> Tooltip {
    Tooltip {
        variant: None,
        label: label.into(),
        shortcut: None,
        placement: TooltipPlacement::Top,
        child: child.into_element(),
        style: StyleRefinement::default(),
    }
}

impl Tooltip {
    pub fn variant(mut self, variant: impl Into<TooltipVariantStyle>) -> Self {
        self.variant = Some(variant.into());
        self
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn placement(mut self, placement: TooltipPlacement) -> Self {
        self.placement = placement;
        self
    }
}

styled_root!(Tooltip);

impl IntoElement for Tooltip {
    fn into_element(self) -> AnyElement {
        let variant = self
            .variant
            .or_else(|| defaults().tooltip.resolved_variant())
            .unwrap_or(TooltipVariantStyle::BuiltIn(TooltipVariant::Standard));
        let t = theme();
        let (bg, fg) = match variant {
            TooltipVariantStyle::BuiltIn(TooltipVariant::Standard) => (
                token_color(|c| c.tooltip_background),
                token_color(|c| c.tooltip_text),
            ),
            TooltipVariantStyle::Custom(custom) => (
                custom.appearance.background.resolve(),
                custom.appearance.foreground.resolve(),
            ),
        };

        let label = self.label;
        let shortcut = self.shortcut;
        let tip = nsh_base::tooltip()
            .placement(self.placement.to_nsh())
            .px(px(t.space.s2))
            .py(px(t.space.s1))
            .rounded(px(t.radius.sm))
            .bg(bg)
            .flex_row()
            .items_center()
            .gap(px(t.space.s2))
            .child(text(label).typography(t.typography.footnote).text_color(fg))
            .when_some(shortcut, |el, sc| {
                el.child(text(sc).typography(t.typography.footnote).text_color(fg))
            });

        apply_style(view().tooltip(tip).child(self.child), self.style).into_element()
    }
}

/// One searchable command inside a [`CommandPalette`].
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CommandPaletteItem {
    pub id: SharedString,
    pub label: SharedString,
    pub group: Option<SharedString>,
    pub shortcut: Option<SharedString>,
    pub icon: Option<tokens::Icon>,
    pub disabled: bool,
}

impl CommandPaletteItem {
    pub fn new(id: impl Into<SharedString>, label: impl Into<SharedString>) -> Self {
        Self {
            id: id.into(),
            label: label.into(),
            group: None,
            shortcut: None,
            icon: None,
            disabled: false,
        }
    }

    pub fn group(mut self, group: impl Into<SharedString>) -> Self {
        self.group = Some(group.into());
        self
    }

    pub fn shortcut(mut self, shortcut: impl Into<SharedString>) -> Self {
        self.shortcut = Some(shortcut.into());
        self
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }
}

/// The keys that open and close a [`CommandPalette`] from anywhere in its window.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub enum CommandPaletteShortcut {
    /// Command and K on Apple's platforms, Control and K elsewhere.
    #[default]
    Standard,
    /// These keys, as `"mod+shift+p"`. Text that names no keys is the standard ones.
    Keys(SharedString),
    /// None: only the app opens it.
    Off,
}

impl From<bool> for CommandPaletteShortcut {
    fn from(on: bool) -> Self {
        if on { Self::Standard } else { Self::Off }
    }
}

macro_rules! shortcut_from_text {
    ($($text:ty),*) => {$(
        impl From<$text> for CommandPaletteShortcut {
            fn from(keys: $text) -> Self {
                Self::Keys(keys.into())
            }
        }
    )*};
}

shortcut_from_text!(&'static str, String, SharedString);

impl CommandPaletteShortcut {
    /// The keystroke to bind, if any.
    fn keystroke(&self) -> Option<&str> {
        const STANDARD: &str = "mod+k";
        match self {
            Self::Off => None,
            Self::Keys(keys)
                if Keystroke::parse_with(keys, apple_keys())
                    .is_ok_and(|stroke| stroke.reserved(os()).is_none()) =>
            {
                Some(keys)
            }
            Self::Standard | Self::Keys(_) => Some(STANDARD),
        }
    }
}

/// Keyboard-driven modal command palette with live filtering and virtualized results. While it
/// is mounted, open or not, its shortcut asks the app to open or to close it.
pub struct CommandPalette {
    open: bool,
    label: Option<SharedString>,
    commands: Vec<CommandPaletteItem>,
    placeholder: Option<SharedString>,
    empty: Option<SharedString>,
    shortcut: CommandPaletteShortcut,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    on_select: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl CommandPalette {
    pub fn new(commands: impl IntoIterator<Item = CommandPaletteItem>) -> Self {
        Self {
            open: true,
            label: None,
            commands: commands.into_iter().collect(),
            placeholder: None,
            empty: None,
            shortcut: CommandPaletteShortcut::Standard,
            on_open_change: None,
            on_select: None,
            style: StyleRefinement::default(),
        }
    }

    pub const fn open(mut self, open: bool) -> Self {
        self.open = open;
        self
    }

    pub fn label(mut self, label: impl Into<SharedString>) -> Self {
        self.label = Some(label.into());
        self
    }

    pub fn placeholder(mut self, placeholder: impl Into<SharedString>) -> Self {
        self.placeholder = Some(placeholder.into());
        self
    }

    pub fn empty(mut self, empty: impl Into<SharedString>) -> Self {
        self.empty = Some(empty.into());
        self
    }

    /// Whether Command and K (Control and K off Apple's platforms) opens and closes it, or the
    /// keys that do instead.
    pub fn shortcut(mut self, shortcut: impl Into<CommandPaletteShortcut>) -> Self {
        self.shortcut = shortcut.into();
        self
    }

    pub fn on_open_change(mut self, handler: impl Fn(bool) + 'static) -> Self {
        self.on_open_change = Some(Rc::new(handler));
        self
    }

    pub fn on_select(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

styled_root!(CommandPalette);

impl IntoElement for CommandPalette {
    fn into_element(self) -> AnyElement {
        if let (Some(keys), Some(ask)) = (self.shortcut.keystroke(), &self.on_open_change) {
            let (ask, open) = (ask.clone(), self.open);
            on_key_with(
                keys,
                KeyOptions {
                    // Its own search field has the focus while it is open.
                    when: When::Always,
                    ..KeyOptions::default()
                },
                move |_| ask(!open),
            );
        }
        if !self.open {
            return view().into_element();
        }
        let t = theme();
        let s = sizes();
        let l = labels();
        let cmds: Rc<[CommandPaletteItem]> = Rc::from(self.commands);
        let query = signal(SharedString::from(""));
        let empty_text = self.empty.unwrap_or(l.no_matches);
        let on_open_change = self.on_open_change;
        let on_select = self.on_select;

        let lowercase_labels: Rc<[String]> = cmds.iter().map(|c| c.label.to_lowercase()).collect();
        let filtered = computed(move || {
            let needle = query.get().to_lowercase();
            let idxs: Vec<usize> = if needle.is_empty() {
                (0..lowercase_labels.len()).collect()
            } else {
                lowercase_labels
                    .iter()
                    .enumerate()
                    .filter_map(|(i, label)| label.contains(&needle).then_some(i))
                    .collect()
            };
            Rc::new(idxs)
        });

        let mut search = nsh_base::input()
            .value(move || query.get().to_string())
            .auto_focus(true)
            .flex_1()
            .typography(t.typography.body)
            .text_color(token_color(|c| c.text_primary))
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .on_change(move |raw: &str| query.set(SharedString::from(raw.to_owned())));
        if let Some(ph) = self.placeholder {
            search = search.placeholder(ph.to_string());
        }

        let cmds_render = cmds;
        let on_open_for_row = on_open_change.clone();
        let results_list = list(
            move || filtered.get().len(),
            move |pos: Position| {
                let idxs = filtered.get();
                let Some(&cmd_idx) = idxs.get(pos.index()) else {
                    return view().into_element();
                };
                let item = &cmds_render[cmd_idx];
                let id = item.id.clone();
                let lbl = item.label.clone();
                let disabled = item.disabled;
                let ic = item.icon;
                let sc = item.shortcut.clone();
                let on_sel = on_select.clone();
                let on_close = on_open_for_row.clone();
                let mut left = view().flex_row().items_center().gap(px(t.space.s2));
                if let Some(ic) = ic {
                    left = left.child(icon(ic).icon_size(IconSize::Sm));
                }
                left = left.child(text(lbl).typography(t.typography.body).text_color(
                    if disabled {
                        token_color(|c| c.text_disabled)
                    } else {
                        token_color(|c| c.text_primary)
                    },
                ));
                let mut btn = nsh_base::button()
                    .disabled(disabled)
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .w_full()
                    .h(px(s.control_md))
                    .px(px(t.space.s3))
                    .hover(|st| st.bg(token_color(|c| c.control_hover)))
                    .on_press(move |(): &()| {
                        if !disabled {
                            if let Some(cb) = &on_sel {
                                cb(id.clone());
                            }
                            if let Some(cb) = &on_close {
                                cb(false);
                            }
                        }
                    })
                    .child(left);
                if let Some(sc) = sc {
                    btn = btn.child(Kbd::new(sc));
                }
                btn.into_element()
            },
        )
        .estimated_item_size(px(s.control_md))
        .w_full()
        .h(move || {
            let count = filtered.get().len();
            px(((count as f32) * s.control_md).min(280.0).max(s.control_md))
        })
        .style_when(move || filtered.get().is_empty(), |st| st.hidden());

        let empty_view = view()
            .p(px(t.space.s4))
            .items_center()
            .style_when(move || !filtered.get().is_empty(), |st| st.hidden())
            .child(
                text(empty_text)
                    .typography(t.typography.detail)
                    .text_color(token_color(|c| c.text_secondary)),
            );

        let mut panel = view()
            .flex_col()
            .w(px(520.0))
            .rounded(px(t.radius.lg))
            .bg(token_color(|c| c.background_raised))
            .border_1()
            .border_color(token_color(|c| c.border_default))
            .overflow_hidden()
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap(px(t.space.s2))
                    .h(px(s.control_lg))
                    .px(px(t.space.s3))
                    .border_b_1()
                    .border_color(token_color(|c| c.border_default))
                    .child(
                        icon(tokens::Icon::Search)
                            .icon_size(IconSize::Sm)
                            .text_color(token_color(|c| c.text_tertiary)),
                    )
                    .child(search),
            )
            .child(empty_view)
            .child(results_list);

        if let Some(lbl) = self.label {
            panel = panel.label(lbl);
        }

        let panel = apply_style(panel, self.style);
        let mut dlg = nsh_core::element::modal().child(
            view()
                .flex_1()
                .items_center()
                .pt(px(80.0))
                .bg(token_color(|c| c.scrim))
                .child(panel),
        );
        if let Some(cb) = on_open_change {
            dlg = dlg.on_cancel(move || cb(false));
        }
        dlg.into_element()
    }
}
