//! Overlays, dialogs, popovers, menus, tooltips, and command palette:
//! [`Dialog`], [`AlertDialog`], [`Drawer`], [`Popover`], [`HoverCard`],
//! [`Menu`], [`Tooltip`], [`CommandPalette`].

use std::collections::HashMap;
use std::rc::Rc;

use acme_tokens as tokens;
use nsh_core::element::StyleRefinement;
use nsh_core::keymap::{Keystroke, When};
use nsh_core::prelude::*;

use crate::a11y::{apply_style, styled_root};
use crate::components::buttons::{ButtonVariant, ControlSize, button};
use crate::components::cascade::{Cascade, surface};
use crate::components::glass::Surface;
use crate::components::media::{IconSize, icon};
use crate::components::pickers::fold_search;
use crate::components::sheet::{
    LIST_SHARE, Row, SheetOptions, heading, opener, row, sheet, trigger,
};
use crate::components::typography::{Kbd, divider};
use crate::defaults::defaults;
use crate::labels::labels;
use crate::rows::rows_of;
use crate::theme::{Input, TypographyExt as _, active_hsla, input, sizes, theme, token_color};
use crate::variants::{TooltipVariant, TooltipVariantStyle};

/// `over`, which places a panel in the window, on the scrim behind it, which hands a press on it to
/// `on_press`. A view of its own under the panel: a press on the panel is none on the scrim.
fn on_scrim(over: View, on_press: Option<Rc<dyn Fn()>>) -> AnyElement {
    let mut scrim = view()
        .test_id("scrim")
        .absolute()
        .inset_0()
        .bg(token_color(|c| c.scrim))
        // The pointer's alone: a screen reader has Escape and the close button.
        .focusable(false)
        .accessibility_elements_hidden(true);
    if let Some(on_press) = on_press {
        scrim = scrim.on_press(move || on_press());
    }
    view()
        .flex_1()
        .child(scrim)
        .child(over.flex_1().pointer_events(PointerEvents::BoxNone))
        .into_element()
}

/// Modal dialog with title, description, body, actions, and backdrop dismissal.
pub struct Dialog {
    open: bool,
    title: SharedString,
    description: Option<SharedString>,
    children: Vec<AnyElement>,
    actions: Vec<AnyElement>,
    dismissible: bool,
    dismiss_on_press_outside: bool,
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
            dismiss_on_press_outside: true,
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

    /// Whether a press outside asks to close, while the dialog is `dismissible`. Off, Escape and
    /// the close button still do: for a form that a stray press should not lose.
    pub const fn dismiss_on_press_outside(mut self, dismiss: bool) -> Self {
        self.dismiss_on_press_outside = dismiss;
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
        let outside = on_close
            .clone()
            .filter(|_| self.dismissible && self.dismiss_on_press_outside);
        let mut dlg = nsh_core::element::modal()
            .close_on_escape(self.dismissible)
            .child(on_scrim(
                view().items_center().justify_center().child(panel),
                outside,
            ));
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
    dismiss_on_press_outside: bool,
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
            dismiss_on_press_outside: true,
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

    /// Whether a press outside asks to close, while the drawer is `dismissible`. Off, Escape and
    /// the close button still do: for a form that a stray press should not lose.
    pub const fn dismiss_on_press_outside(mut self, dismiss: bool) -> Self {
        self.dismiss_on_press_outside = dismiss;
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
        let outside = on_close
            .clone()
            .filter(|_| self.dismissible && self.dismiss_on_press_outside);
        let mut container = view().flex_row();
        container = match self.side {
            DrawerSide::Left => container.justify_start().child(panel),
            DrawerSide::Right => container.justify_end().child(panel),
        };

        let mut dlg = nsh_core::element::modal()
            .close_on_escape(self.dismissible)
            .child(on_scrim(container, outside));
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
#[derive(Clone)]
pub struct MenuItem {
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub shortcut: Option<SharedString>,
    pub danger: bool,
    pub disabled: bool,
    /// The current choice among its neighbours, marked with a check at the end of its row.
    pub selected: bool,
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
            selected: false,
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

    /// Marks the current choice among its neighbours, as in a menu of ways to sort.
    pub const fn selected(mut self, selected: bool) -> Self {
        self.selected = selected;
        self
    }

    pub fn on_select(mut self, handler: impl Fn() + 'static) -> Self {
        self.on_select = Some(Rc::new(handler));
        self
    }
}

/// More items of a [`Menu`] under one name. Under a pointer they open in a menu of their own beside
/// its row; where a finger presses it, the sheet shows them in place of its own, with a way back.
/// Any of them may be a submenu again.
#[derive(Clone)]
pub struct Submenu {
    pub label: SharedString,
    pub icon: Option<tokens::Icon>,
    pub disabled: bool,
    pub(crate) entries: Vec<MenuEntry>,
}

impl Submenu {
    pub fn new(label: impl Into<SharedString>) -> Self {
        Self {
            label: label.into(),
            icon: None,
            disabled: false,
            entries: Vec::new(),
        }
    }

    pub const fn icon(mut self, icon: tokens::Icon) -> Self {
        self.icon = Some(icon);
        self
    }

    pub const fn disabled(mut self, disabled: bool) -> Self {
        self.disabled = disabled;
        self
    }

    pub fn item(mut self, item: impl Into<MenuEntry>) -> Self {
        self.entries.push(item.into());
        self
    }

    pub fn separator(mut self) -> Self {
        self.entries.push(MenuEntry::Separator);
        self
    }
}

/// What a [`Menu`] and a [`Submenu`] take as an item, and the lines between them.
#[derive(Clone)]
pub enum MenuEntry {
    Item(MenuItem),
    Submenu(Submenu),
    Separator,
}

impl From<MenuItem> for MenuEntry {
    fn from(item: MenuItem) -> Self {
        Self::Item(item)
    }
}

impl From<Submenu> for MenuEntry {
    fn from(submenu: Submenu) -> Self {
        Self::Submenu(submenu)
    }
}

/// A list of actions that opens from its trigger: a popup of compact rows lined up with it,
/// built over `nsh_base::menu`, and where a finger presses it a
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

    /// A [`MenuItem`], or a [`Submenu`] of more of them.
    pub fn item(mut self, item: impl Into<MenuEntry>) -> Self {
        self.entries.push(item.into());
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
    /// The menu as a sheet, for a finger. Shortcuts are a keyboard's, so its rows show none. The
    /// items of a submenu take the place of its own, under that one's label.
    fn into_sheet(self) -> AnyElement {
        let open = signal(self.default_open);
        let levels = Levels {
            label: self.label.clone(),
            entries: self.entries.into(),
            path: signal(Vec::new()),
            left: stored(None),
        };
        let started = levels.clone();
        let trigger = opener(
            self.trigger,
            self.trigger_mode == MenuTriggerMode::Context,
            move || open.get(),
            move || {
                started.path.set(Vec::new());
                started.left.replace(None);
                open.set(true);
            },
        );
        let (heading, back) = (levels.clone(), levels.clone());
        let panel = sheet(
            move || open.get(),
            Rc::new(move || open.set(false)),
            SheetOptions {
                title: self.label,
                heading: Some(dynamic(move || heading.heading())),
                back: Some(Rc::new(move || back.go_back())),
                ..SheetOptions::default()
            },
            when(
                move || open.get(),
                move || {
                    let levels = levels.clone();
                    dynamic(move || levels.rows(open))
                },
            ),
        );
        apply_style(view().child(trigger).child(panel), self.style).into_element()
    }
}

/// What the sheet of a [`Menu`] shows of its items and those of its submenus.
#[derive(Clone)]
struct Levels {
    label: Option<SharedString>,
    entries: Rc<[MenuEntry]>,
    /// The submenus it has gone into, each the place of its row among those before it.
    path: Signal<Vec<usize>>,
    /// The row that the last step back came from.
    left: Stored<Option<usize>>,
}

impl Levels {
    /// The items that show, and what they are called.
    fn shown(&self) -> (Option<SharedString>, Rc<[MenuEntry]>) {
        let mut shown = (self.label.clone(), Rc::clone(&self.entries));
        for index in self.path.get() {
            let Some(MenuEntry::Submenu(submenu)) = shown.1.get(index) else {
                break;
            };
            shown = (
                Some(submenu.label.clone()),
                submenu.entries.as_slice().into(),
            );
        }
        shown
    }

    /// Goes back to the items before, if there are any.
    fn go_back(&self) -> bool {
        let mut path = self.path.get_untracked();
        let Some(last) = path.pop() else {
            return false;
        };
        self.left.replace(Some(last));
        self.path.set(path);
        true
    }

    fn heading(&self) -> AnyElement {
        let Some(label) = self.shown().0 else {
            return view().into_element();
        };
        let title = element_ref();
        if !self.path.get_untracked().is_empty() && self.left.get().is_none() {
            // A screen reader goes on from the name of what came.
            nsh_core::element::after_render(move || title.set_accessibility_focus());
        }
        heading(label, Surface::Solid)
            .element_ref(&title)
            .into_element()
    }

    fn rows(&self, open: Signal<bool>) -> AnyElement {
        let t = theme();
        let (label, entries) = self.shown();
        let left = self.left.get();
        let mut rows = view().flex_col().w_full().gap(px(t.space.s0_5));
        if let Some(label) = label {
            rows = rows.role(AccessibilityRole::Menu).label(label);
        }
        for (index, entry) in entries.iter().enumerate() {
            let place = element_ref();
            if left == Some(index) {
                // Back at the row it went in from, in sight.
                nsh_core::element::after_render(move || {
                    place.reveal(RevealOptions::default());
                    place.set_accessibility_focus();
                });
            }
            rows = rows.child(match entry {
                MenuEntry::Separator => divider().my(px(t.space.s1)).into_element(),
                MenuEntry::Item(item) => {
                    let on_select = item.on_select.clone();
                    row(
                        Row {
                            icon: item.icon,
                            danger: item.danger,
                            disabled: item.disabled,
                            ..Row::new(item.label.clone())
                        },
                        item.selected
                            .then(|| -> Rc<dyn Fn() -> bool> { Rc::new(|| true) }),
                        move || {
                            open.set(false);
                            if let Some(on_select) = &on_select {
                                on_select();
                            }
                        },
                    )
                }
                MenuEntry::Submenu(submenu) => {
                    let levels = self.clone();
                    row(
                        Row {
                            icon: submenu.icon,
                            disabled: submenu.disabled,
                            opens: true,
                            place: Some(place),
                            ..Row::new(submenu.label.clone())
                        },
                        None,
                        move || {
                            levels.left.replace(None);
                            levels.path.update(|path| path.push(index));
                        },
                    )
                }
            });
        }
        // A long menu scrolls inside the sheet, which keeps the page showing above it.
        let list = scroll()
            .w_full()
            .max_h(px(window().height.0 * LIST_SHARE))
            .child(rows);
        if self.path.get().is_empty() {
            return list.into_element();
        }
        let levels = self.clone();
        view()
            .flex_col()
            .w_full()
            // Over the rows, however far they are scrolled.
            .child(row(
                Row {
                    icon: Some(tokens::Icon::ChevronLeft),
                    ..Row::new(labels().back)
                },
                None,
                move || {
                    levels.go_back();
                },
            ))
            .child(divider().my(px(t.space.s1)))
            .child(list)
            .into_element()
    }
}

impl IntoElement for Menu {
    fn into_element(self) -> AnyElement {
        if input() == Input::Touch {
            return self.into_sheet();
        }
        let t = theme();
        let open = signal(self.default_open);
        let align = match self.align {
            MenuAlign::Start => Align::Start,
            MenuAlign::End => Align::End,
        };
        let context = self.trigger_mode == MenuTriggerMode::Context;
        let cascade = Cascade::new();
        Cascade::bind_keys(
            move || open.get(),
            move |onward| {
                cascade.turn(onward);
            },
        );
        let change = move |next: bool| {
            cascade.reset();
            open.set(next);
        };
        let label = self.label;
        let entries: Rc<[MenuEntry]> = self.entries.into();
        let menu = nsh_base::menu()
            .open(move || Some(open.get()))
            .on_open_change(move |event: &nsh_base::MenuEvent| {
                if let nsh_base::MenuEvent::OpenChange(next, _) = *event {
                    // A context menu opens on its own request: the region keeps its presses.
                    if !(next && context) {
                        change(next);
                    }
                }
            })
            .presentation(nsh_base::MenuPresentation::Popover)
            .align(align)
            .offset(px(t.space.s1))
            .popup_style(surface)
            .child(dynamic(move || cascade.rows(label.clone(), &entries)));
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
                        move |_| {
                            cascade.enter_first();
                            change(true);
                        },
                    );
                }
            });
            menu.trigger(
                view().focusable(false).child(
                    view()
                        .element_ref(&region)
                        .on_context_menu(move |_: &ContextMenuEvent| change(true))
                        .child(self.trigger),
                ),
            )
        } else {
            menu.trigger(trigger(self.trigger))
        };

        apply_style(view().child(host), self.style).into_element()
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

    /// The name this command and those of the same group are listed under.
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

/// A line of a [`CommandPalette`]: the name of a group, or a command by its place among those
/// given.
#[derive(Debug, Clone, PartialEq, Eq)]
enum CommandLine {
    Heading(SharedString),
    Command(usize),
}

/// How well a command answers `words`, those of the query `needle`, from 0, the best: its label
/// starts with the query, words of its label start with every one, its label holds every one, or
/// they are in `all` it is searched by. `None` where one is in none of them. The same as the web's
/// `commandRank`.
fn command_rank(label: &str, all: &str, needle: &str, words: &[&str]) -> Option<usize> {
    // A word of the label starts after anything but a letter or a digit.
    let starts_word = |word: &str| {
        label.match_indices(word).any(|(at, _)| {
            !label[..at]
                .chars()
                .next_back()
                .is_some_and(char::is_alphanumeric)
        })
    };
    if !words.iter().all(|word| all.contains(word)) {
        return None;
    }
    if label.starts_with(needle) {
        return Some(0);
    }
    if words.iter().all(|word| starts_word(word)) {
        return Some(1);
    }
    Some(if words.iter().all(|word| label.contains(word)) {
        2
    } else {
        3
    })
}

/// The commands at `found`, group by group, each under its name: the groups and the commands of
/// each in the order they are in there. The same as the web's `groupCommands`.
fn command_lines(commands: &[CommandPaletteItem], found: &[usize]) -> Vec<CommandLine> {
    let mut groups: Vec<(&Option<SharedString>, Vec<CommandLine>)> = Vec::new();
    let mut places: HashMap<&Option<SharedString>, usize> = HashMap::new();
    for &index in found {
        let group = &commands[index].group;
        let place = *places.entry(group).or_insert_with(|| {
            let heading = group.clone().map(CommandLine::Heading);
            groups.push((group, heading.into_iter().collect()));
            groups.len() - 1
        });
        groups[place].1.push(CommandLine::Command(index));
    }
    groups.into_iter().flat_map(|(_, lines)| lines).collect()
}

/// The line a step leads to from `current`, past the names of groups and the commands that
/// cannot be chosen, going round at the ends.
fn step_command(
    commands: &[CommandPaletteItem],
    lines: &[CommandLine],
    current: Option<usize>,
    back: bool,
) -> Option<usize> {
    let can =
        |line: &CommandLine| matches!(line, CommandLine::Command(at) if !commands[*at].disabled);
    let enabled: Vec<usize> = (0..lines.len()).filter(|&line| can(&lines[line])).collect();
    let at = current.and_then(|line| enabled.iter().position(|&known| known == line));
    let next = match (at, back) {
        (None, false) => 0,
        (None, true) => enabled.len().checked_sub(1)?,
        (Some(at), false) => (at + 1) % enabled.len(),
        (Some(at), true) => (at + enabled.len() - 1) % enabled.len(),
    };
    enabled.get(next).copied()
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

/// Commands to search and run, over the whole window, each under the name of its group. The arrow
/// keys go through those that can be chosen and Enter chooses. While it is mounted, open or not, its shortcut asks the app to open or to close it.
pub struct CommandPalette {
    open: Reactive<bool>,
    label: Option<SharedString>,
    commands: Reactive<Vec<CommandPaletteItem>>,
    placeholder: Option<SharedString>,
    empty: Option<SharedString>,
    shortcut: CommandPaletteShortcut,
    filter: bool,
    loading: Reactive<bool>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    on_select: Option<Rc<dyn Fn(SharedString)>>,
    on_query_change: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl CommandPalette {
    pub fn new(commands: impl IntoIterator<Item = CommandPaletteItem>) -> Self {
        Self {
            open: Reactive::Static(true),
            label: None,
            commands: Reactive::Static(commands.into_iter().collect()),
            placeholder: None,
            empty: None,
            shortcut: CommandPaletteShortcut::Standard,
            filter: true,
            loading: Reactive::Static(false),
            on_open_change: None,
            on_select: None,
            on_query_change: None,
            style: StyleRefinement::default(),
        }
    }

    /// Whether it shows. A signal or a closure opens and closes the one palette, which
    /// `on_query_change` needs to tell that its field is empty again; a plain value only decides
    /// once.
    pub fn open(mut self, open: impl IntoReactive<bool>) -> Self {
        self.open = open.into_reactive();
        self
    }

    /// The commands as a signal or a closure gives them, in place of those of `new`: for an app
    /// that searches by itself, whose answers come while the palette is open.
    pub fn commands(mut self, commands: impl IntoReactive<Vec<CommandPaletteItem>>) -> Self {
        self.commands = commands.into_reactive();
        self
    }

    /// Off, the commands show as they are given, whatever is typed: for an app that searches by
    /// itself, such as on a server, as `on_query_change` tells it what is typed.
    pub const fn filter(mut self, filter: bool) -> Self {
        self.filter = filter;
        self
    }

    /// While the app gets the commands: an empty list says so, in place of saying that nothing
    /// matches. Commands that are already listed stay until others come.
    pub fn loading(mut self, loading: impl IntoReactive<bool>) -> Self {
        self.loading = loading.into_reactive();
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

    /// Hears what is typed each time it changes, and that it is empty as the palette opens again.
    pub fn on_query_change(mut self, handler: impl Fn(SharedString) + 'static) -> Self {
        self.on_query_change = Some(Rc::new(handler));
        self
    }
}

styled_root!(CommandPalette);

impl IntoElement for CommandPalette {
    fn into_element(self) -> AnyElement {
        let open = self.open;
        if let (Some(keys), Some(ask)) = (self.shortcut.keystroke(), &self.on_open_change) {
            let (ask, open) = (ask.clone(), open.clone());
            on_key_with(
                keys,
                KeyOptions {
                    // Its own search field has the focus while it is open.
                    when: When::Always,
                    ..KeyOptions::default()
                },
                move |_| ask(!untracked(|| open.get())),
            );
        }
        let query = signal(SharedString::from(""));
        // Tells the app once each time what is typed changes.
        let search: Rc<dyn Fn(SharedString)> = {
            let on_query_change = self.on_query_change;
            Rc::new(move |next| {
                if query.get_untracked() == next {
                    return;
                }
                query.set(next.clone());
                if let Some(cb) = &on_query_change {
                    cb(next);
                }
            })
        };
        {
            let (open, search) = (open.clone(), search.clone());
            effect(move || {
                if open.get() {
                    untracked(|| search(SharedString::from("")));
                }
            });
        }
        let palette = Rc::new(PaletteBody {
            query,
            search,
            commands: self.commands,
            filter: self.filter,
            loading: self.loading,
            label: self.label,
            placeholder: self.placeholder,
            empty: self.empty,
            on_open_change: self.on_open_change,
            on_select: self.on_select,
            style: self.style,
        });
        when(move || open.get(), move || palette.build()).into_element()
    }
}

/// What an open [`CommandPalette`] shows, made again each time it opens.
struct PaletteBody {
    query: Signal<SharedString>,
    search: Rc<dyn Fn(SharedString)>,
    commands: Reactive<Vec<CommandPaletteItem>>,
    filter: bool,
    loading: Reactive<bool>,
    label: Option<SharedString>,
    placeholder: Option<SharedString>,
    empty: Option<SharedString>,
    on_open_change: Option<Rc<dyn Fn(bool)>>,
    on_select: Option<Rc<dyn Fn(SharedString)>>,
    style: StyleRefinement,
}

impl PaletteBody {
    fn build(&self) -> AnyElement {
        let t = theme();
        let s = sizes();
        let l = labels();
        let (query, filter) = (self.query, self.filter);
        let cmds = {
            let given = self.commands.clone();
            computed(move || -> Rc<[CommandPaletteItem]> { Rc::from(given.get()) })
        };
        let empty_text = self.empty.clone().unwrap_or(l.no_matches);
        let on_open_change = self.on_open_change.clone();
        let on_select = self.on_select.clone();

        let folded = computed(move || -> Rc<[String]> {
            let folded = |cmd: &CommandPaletteItem| fold_search(&cmd.label);
            cmds.with(|cmds| cmds.iter().map(folded).collect())
        });
        let filtered = {
            computed(move || {
                let cmds = cmds.get();
                if !filter {
                    let all: Vec<usize> = (0..cmds.len()).collect();
                    return Rc::new(command_lines(&cmds, &all));
                }
                let folded = folded.get();
                let typed = fold_search(&query.get());
                let words: Vec<&str> = typed.split_whitespace().collect();
                let needle = words.join(" ");
                // The best answers first; nothing typed, every label answers as well.
                let mut ranked: [Vec<usize>; 4] = Default::default();
                for (at, label) in folded.iter().enumerate() {
                    if let Some(rank) = command_rank(label, label, &needle, &words) {
                        ranked[rank].push(at);
                    }
                }
                Rc::new(command_lines(&cmds, &ranked.concat()))
            })
        };
        // The command the arrow keys reached. Without one, Enter chooses the first.
        let reached = signal(None::<SharedString>);
        let active = {
            computed(move || {
                let (cmds, lines) = (cmds.get(), filtered.get());
                let chosen = reached.get().and_then(|id| {
                    lines.iter().position(|line| {
                        matches!(line, CommandLine::Command(at)
                            if cmds[*at].id == id && !cmds[*at].disabled)
                    })
                });
                chosen.or_else(|| step_command(&cmds, &lines, None, false))
            })
        };
        let choose = {
            let (on_select, on_close) = (on_select, on_open_change.clone());
            move |id: &SharedString| {
                if let Some(cb) = &on_select {
                    cb(id.clone());
                }
                if let Some(cb) = &on_close {
                    cb(false);
                }
            }
        };
        let results = element_ref();
        // Its own search field has the focus while it is open.
        let from_field = || KeyOptions {
            when: When::Always,
            repeat: true,
            ..KeyOptions::default()
        };
        for (key, back) in [("down", false), ("up", true)] {
            on_key_with(key, from_field(), move |_| {
                let (cmds, lines) = (cmds.get_untracked(), filtered.get_untracked());
                let Some(line) = step_command(&cmds, &lines, active.get_untracked(), back) else {
                    return;
                };
                if let CommandLine::Command(at) = &lines[line] {
                    reached.set(Some(cmds[*at].id.clone()));
                    let line = u32::try_from(line).unwrap_or(u32::MAX);
                    results.scroll_to_index(line, percentage(0.5), px(0.0), false);
                }
            });
        }
        {
            let choose = choose.clone();
            let once = KeyOptions {
                repeat: false,
                ..from_field()
            };
            on_key_with("enter", once, move |_| {
                let line = active.get_untracked();
                let (cmds, lines) = (cmds.get_untracked(), filtered.get_untracked());
                if let Some(CommandLine::Command(at)) = line.and_then(|line| lines.get(line)) {
                    choose(&cmds[*at].id);
                }
            });
        }

        let search = self.search.clone();
        let mut field = nsh_base::input()
            .optional_label(self.label.clone())
            .value(move || query.get().to_string())
            .auto_focus(true)
            .flex_1()
            .typography(t.typography.body)
            .text_color(token_color(|c| c.text_primary))
            .placeholder_color(move || active_hsla(|c| c.text_tertiary))
            .on_change(move |raw: &str| {
                reached.set(None);
                search(SharedString::from(raw.to_owned()));
            });
        if let Some(ph) = &self.placeholder {
            field = field.placeholder(ph.to_string());
        }

        let heading_h = t.typography.footnote.line_height_px() + t.space.s1 * 2.0;
        let results_list = rows_of(
            move || filtered.get().len(),
            move |pos: Position| {
                let (cmds, lines) = (cmds.get(), filtered.get());
                let cmd_idx = match lines.get(pos.index()) {
                    None => return view().into_element(),
                    Some(CommandLine::Heading(group)) => {
                        return view()
                            .w_full()
                            .h(px(heading_h))
                            .px(px(t.space.s3))
                            .py(px(t.space.s1))
                            .child(
                                text(group.clone())
                                    .typography(t.typography.footnote)
                                    .text_color(token_color(|c| c.text_secondary)),
                            )
                            .into_element();
                    }
                    Some(CommandLine::Command(at)) => *at,
                };
                let Some(item) = cmds.get(cmd_idx) else {
                    return view().into_element();
                };
                let id = item.id.clone();
                let disabled = item.disabled;
                let choose = choose.clone();
                let mut left = view().flex_row().items_center().gap(px(t.space.s2));
                if let Some(ic) = item.icon {
                    left = left.child(icon(ic).icon_size(IconSize::Sm));
                }
                left = left.child(
                    text(item.label.clone())
                        .typography(t.typography.body)
                        .text_color(if disabled {
                            token_color(|c| c.text_disabled)
                        } else {
                            token_color(|c| c.text_primary)
                        }),
                );
                let mut btn = nsh_base::button()
                    .disabled(disabled)
                    .selected(move || active.get() == Some(pos.index()))
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .w_full()
                    .h(px(s.control_md))
                    .px(px(t.space.s3))
                    .hover(|st| st.bg(token_color(|c| c.control_hover)))
                    .style_when(
                        move || active.get() == Some(pos.index()),
                        |st| st.bg(token_color(|c| c.control_hover)),
                    )
                    .on_press(move |(): &()| {
                        if !disabled {
                            choose(&id);
                        }
                    })
                    .child(left);
                if let Some(sc) = item.shortcut.clone() {
                    btn = btn.child(Kbd::new(sc));
                }
                btn.into_element()
            },
        )
        .element_ref(&results)
        .estimated_item_size(px(s.control_md))
        .w_full()
        .h(move || {
            let height: f32 = filtered.with(|lines| {
                let of = |line: &CommandLine| match line {
                    CommandLine::Heading(_) => heading_h,
                    CommandLine::Command(_) => s.control_md,
                };
                lines.iter().map(of).sum()
            });
            px(height.min(280.0).max(s.control_md))
        })
        .style_when(move || filtered.get().is_empty(), |st| st.hidden());

        let loading = self.loading.clone();
        let empty_view = view()
            .p(px(t.space.s4))
            .items_center()
            .style_when(move || !filtered.get().is_empty(), |st| st.hidden())
            .child(
                text(move || {
                    if loading.get() {
                        l.state_loading.clone()
                    } else {
                        empty_text.clone()
                    }
                })
                .role(AccessibilityRole::Status)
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
                    .child(field),
            )
            .child(empty_view)
            .child(results_list);

        if let Some(lbl) = self.label.clone() {
            panel = panel.label(lbl);
        }

        let panel = apply_style(panel, self.style.clone());
        let outside = on_open_change
            .clone()
            .map(|ask| -> Rc<dyn Fn()> { Rc::new(move || ask(false)) });
        let mut dlg = nsh_core::element::modal().child(on_scrim(
            view().items_center().pt(px(80.0)).child(panel),
            outside,
        ));
        if let Some(cb) = on_open_change {
            dlg = dlg.on_cancel(move || cb(false));
        }
        dlg.into_element()
    }
}
