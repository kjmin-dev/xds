use nsh_core::element::{JsHost, JsIn, JsOwned, PropError, TsTypes};
use nsh_core::prelude::*;

use super::{
    AlertDialogTone, CommandPaletteItem, DrawerSide, IconName, MenuAlign, MenuTriggerMode,
    PopoverPlacement, TooltipPlacement, TooltipVariant, held, place, slot,
};
use crate::components::overlays as c;

/// The props of [`AlertDialog`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct AlertDialogProps {
    /// Whether it shows. The app keeps it, and closes it when the component asks.
    pub open: Prop<Option<bool>>,
    /// Its title.
    pub title: Prop<SharedString>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// The meaning its color carries.
    pub tone: Prop<Option<AlertDialogTone>>,
    /// What its confirming action says.
    pub confirm_label: Prop<Option<SharedString>>,
    /// What its cancelling action says.
    pub cancel_label: Prop<Option<SharedString>>,
    /// Something is under way: it shows a spinner and takes no press.
    pub loading: Prop<Option<bool>>,
}

/// The events of a [`AlertDialog`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum AlertDialogEvent {
    /// Its confirming action was pressed.
    Confirm,
    /// Its cancelling action was pressed, or it was dismissed.
    Cancel,
    /// It asks to open or to close: the next state.
    OpenChange(bool),
}

/// A modal confirmation dialog for important or destructive actions that blocks accidental scrim dismissal and defaults focus to the safe cancel action.
#[component]
pub fn AlertDialog(props: AlertDialogProps, cx: Scope<AlertDialogEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::AlertDialog::new(props.title.get());
        if let Some(value) = props.open.get() {
            it = it.open(value);
        }
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        if let Some(value) = props.tone.get() {
            it = it.tone(value);
        }
        if let Some(value) = props.confirm_label.get() {
            it = it.confirm_label(value);
        }
        if let Some(value) = props.cancel_label.get() {
            it = it.cancel_label(value);
        }
        if let Some(value) = props.loading.get() {
            it = it.loading(value);
        }
        it = it.on_confirm(move || cx.emit(AlertDialogEvent::Confirm));
        it = it.on_cancel(move || cx.emit(AlertDialogEvent::Cancel));
        it = it.on_open_change(move |value| cx.emit(AlertDialogEvent::OpenChange(value)));
        it.into_element()
    })
}

/// A command palette's shortcut as TSX writes it: `true`, `false` or the keys.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct PaletteShortcut(pub c::CommandPaletteShortcut);

impl JsValue for PaletteShortcut {
    fn ts_type(_: &mut TsTypes) -> String {
        "boolean | string".into()
    }

    fn from_js(value: JsIn<'_>) -> Result<Self, PropError> {
        value
            .as_bool()
            .map(Into::into)
            .or_else(|| value.as_string().map(Into::into))
            .map(Self)
            .ok_or_else(|| value.expected("a boolean or the keys as a string"))
    }

    fn to_js<'a>(&self, host: &'a dyn JsHost) -> Result<JsOwned<'a>, PropError> {
        let value = match &self.0 {
            c::CommandPaletteShortcut::Standard => host.new_bool(true),
            c::CommandPaletteShortcut::Off => host.new_bool(false),
            c::CommandPaletteShortcut::Keys(keys) => host.new_string(keys)?,
        };
        Ok(JsOwned::new(host, value))
    }
}

/// The props of [`CommandPalette`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CommandPaletteProps {
    /// Whether it shows. The app keeps it, and closes it when the component asks.
    pub open: Prop<Option<bool>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// The commands it lists.
    #[prop(default)]
    pub commands: Prop<Vec<CommandPaletteItem>>,
    /// What shows in its place while it is empty.
    pub placeholder: Prop<Option<SharedString>>,
    /// What it says while there is nothing to list.
    pub empty: Prop<Option<SharedString>>,
    /// Whether Command and K (Control and K off Apple's platforms) asks to open and to close it,
    /// which it does unless this is false, or the keys that do instead: `"mod+shift+p"`.
    pub shortcut: Prop<Option<PaletteShortcut>>,
    /// Off, it lists what the app gives, whatever is typed: for an app that searches by itself,
    /// as `onQueryChange` tells it what is typed.
    pub filter: Prop<Option<bool>>,
    /// The app is getting them: an empty list says so, in place of saying that nothing matches.
    pub loading: Prop<Option<bool>>,
}

/// The events of a [`CommandPalette`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CommandPaletteEvent {
    /// It asks to open or to close: the next state.
    OpenChange(bool),
    /// A command was chosen: its id.
    Select(SharedString),
    /// What is typed changed: the text, or an empty one once the list opens again.
    QueryChange(SharedString),
}

/// A keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for filtering and running grouped application commands on pointer clients.
#[component]
pub fn CommandPalette(
    props: CommandPaletteProps,
    cx: Scope<CommandPaletteEvent>,
) -> impl IntoElement {
    dynamic(move || {
        // An answer to a search, and its opening, change the one palette: made again, it would
        // lose what is typed. Closed, it still hears its shortcut.
        let mut it = c::CommandPalette::new([])
            .commands(move || -> Vec<c::CommandPaletteItem> {
                props.commands.get().into_iter().map(Into::into).collect()
            })
            .loading(move || props.loading.get() == Some(true))
            .open(move || props.open.get() == Some(true));
        if let Some(value) = props.filter.get() {
            it = it.filter(value);
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.placeholder.get() {
            it = it.placeholder(value);
        }
        if let Some(value) = props.empty.get() {
            it = it.empty(value);
        }
        if let Some(value) = props.shortcut.get() {
            it = it.shortcut(value.0);
        }
        it = it.on_open_change(move |value| cx.emit(CommandPaletteEvent::OpenChange(value)));
        it = it.on_select(move |value| cx.emit(CommandPaletteEvent::Select(value)));
        it = it.on_query_change(move |value| cx.emit(CommandPaletteEvent::QueryChange(value)));
        it.into_element()
    })
}

/// The props of [`Dialog`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DialogProps {
    /// Whether it shows. The app keeps it, and closes it when the component asks.
    pub open: Prop<Option<bool>>,
    /// Its title.
    pub title: Prop<SharedString>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What it holds.
    #[prop(lazy)]
    pub children: Prop<Children>,
    /// Its buttons, at its end.
    pub actions: Prop<Option<Slot>>,
    /// A press outside it closes it, and so does Escape.
    pub dismissible: Prop<Option<bool>>,
    /// Off, a press outside does not close it, though Escape and its close button do.
    pub dismiss_on_press_outside: Prop<Option<bool>>,
}

/// The events of a [`Dialog`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum DialogEvent {
    /// It asks to be closed: the app sets `open` to false.
    Close,
}

/// A window that interrupts the screen for a confirmation or a short task.
#[component]
pub fn Dialog(props: DialogProps, cx: Scope<DialogEvent>) -> impl IntoElement {
    let children = held(props.children);
    dynamic(move || {
        if props.open.get() != Some(true) {
            return view().into_element();
        }
        let mut it = c::Dialog::new(props.title.get()).open(true);
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        it = it.child(place(&children));
        if let Some(value) = props.actions.get() {
            it = it.action(value.element());
        }
        if let Some(value) = props.dismissible.get() {
            it = it.dismissible(value);
        }
        if let Some(value) = props.dismiss_on_press_outside.get() {
            it = it.dismiss_on_press_outside(value);
        }
        it = it.on_close(move || cx.emit(DialogEvent::Close));
        it.into_element()
    })
}

/// The props of [`Drawer`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct DrawerProps {
    /// Whether it shows. The app keeps it, and closes it when the component asks.
    pub open: Prop<Option<bool>>,
    /// Its title.
    pub title: Prop<SharedString>,
    /// A line of help under it.
    pub description: Prop<Option<SharedString>>,
    /// What it holds.
    #[prop(lazy)]
    pub children: Prop<Children>,
    /// Its buttons, at its end.
    pub actions: Prop<Option<Slot>>,
    /// The edge of the window it comes from.
    pub side: Prop<Option<DrawerSide>>,
    /// A press outside it closes it, and so does Escape.
    pub dismissible: Prop<Option<bool>>,
    /// Off, a press outside does not close it, though Escape and its close button do.
    pub dismiss_on_press_outside: Prop<Option<bool>>,
    /// What a screen reader calls its close action.
    pub close_label: Prop<Option<SharedString>>,
}

/// The events of a [`Drawer`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum DrawerEvent {
    /// It asks to be closed: the app sets `open` to false.
    Close,
}

/// A modal side panel for details and filters on pointer clients, paired with `BottomSheet` on touch clients. Logical start and end edges follow the writing direction.
#[component]
pub fn Drawer(props: DrawerProps, cx: Scope<DrawerEvent>) -> impl IntoElement {
    let children = held(props.children);
    dynamic(move || {
        if props.open.get() != Some(true) {
            return view().into_element();
        }
        let mut it = c::Drawer::new(props.title.get()).open(true);
        if let Some(value) = props.description.get() {
            it = it.description(value);
        }
        it = it.child(place(&children));
        if let Some(value) = props.actions.get() {
            it = it.action(value.element());
        }
        if let Some(value) = props.side.get() {
            it = it.side(value);
        }
        if let Some(value) = props.dismissible.get() {
            it = it.dismissible(value);
        }
        if let Some(value) = props.dismiss_on_press_outside.get() {
            it = it.dismiss_on_press_outside(value);
        }
        if let Some(value) = props.close_label.get() {
            it = it.close_label(value);
        }
        it = it.on_close(move || cx.emit(DrawerEvent::Close));
        it.into_element()
    })
}

/// The props of [`HoverCard`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct HoverCardProps {
    /// What opens it.
    pub trigger: Prop<Option<Slot>>,
    /// What it holds.
    #[prop(lazy)]
    pub children: Prop<Children>,
    /// The side of the trigger it opens on.
    pub placement: Prop<Option<PopoverPlacement>>,
    /// Whether it shows. The app keeps it, and closes it when the component asks.
    pub open: Prop<Option<bool>>,
    /// It starts open.
    pub default_open: Prop<Option<bool>>,
    /// How long the pointer rests on the trigger before it opens, in milliseconds.
    pub open_delay: Prop<Option<u64>>,
    /// How long after the pointer leaves it closes, in milliseconds.
    pub close_delay: Prop<Option<u64>>,
}

/// The events of a [`HoverCard`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum HoverCardEvent {
    /// It asks to open or to close: the next state.
    OpenChange(bool),
}

/// Rich supplementary content that opens when a trigger is hovered or focused.
#[component]
pub fn HoverCard(props: HoverCardProps, cx: Scope<HoverCardEvent>) -> impl IntoElement {
    let children = held(props.children);
    dynamic(move || {
        let open = props.open.get();
        let mut it = c::HoverCard::new(slot(props.trigger));
        if open != Some(false) {
            it = it.child(place(&children));
        }
        if let Some(value) = props.placement.get() {
            it = it.placement(value);
        }
        if let Some(value) = open {
            it = it.open(value);
        }
        if let Some(value) = props.default_open.get() {
            it = it.default_open(value);
        }
        if let Some(value) = props.open_delay.get() {
            it = it.open_delay(value);
        }
        if let Some(value) = props.close_delay.get() {
            it = it.close_delay(value);
        }
        it = it.on_open_change(move |value| cx.emit(HoverCardEvent::OpenChange(value)));
        it.into_element()
    })
}

/// A row of a [`Menu`], or the line between two groups of them.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct MenuItem {
    /// What `onSelect` reports when it is chosen.
    #[prop(default)]
    pub value: SharedString,
    /// What it is called.
    #[prop(default)]
    pub label: SharedString,
    /// Its icon.
    pub icon: Option<IconName>,
    /// The keys that run it, shown beside it under a pointer.
    pub shortcut: Option<SharedString>,
    /// An action that destroys something: drawn in the danger color.
    #[prop(default)]
    pub danger: bool,
    /// It cannot be chosen.
    #[prop(default)]
    pub disabled: bool,
    /// The current choice among its neighbours, marked with a check.
    #[prop(default)]
    pub selected: bool,
    /// A line between two groups of rows, in place of a row: nothing else of it is read.
    #[prop(default)]
    pub separator: bool,
    /// Rows that open from this one, each of which may have rows again: beside it under a pointer, in
    /// its place in the sheet under a finger. It is not chosen itself then, and of the rest only its
    /// `label`, `icon` and `disabled` are read.
    #[prop(default)]
    pub items: Vec<Self>,
}

impl MenuItem {
    /// The row a builder takes, which tells `cx` its `value` when it is chosen.
    fn entry(self, cx: Scope<MenuEvent>) -> c::MenuEntry {
        if self.separator {
            return c::MenuEntry::Separator;
        }
        if !self.items.is_empty() {
            let mut submenu = c::Submenu::new(self.label).disabled(self.disabled);
            if let Some(icon) = self.icon {
                submenu = submenu.icon(icon.0);
            }
            return self
                .items
                .into_iter()
                .fold(submenu, |submenu, item| submenu.item(item.entry(cx)))
                .into();
        }
        let value = self.value;
        let mut row = c::MenuItem::new(self.label)
            .danger(self.danger)
            .disabled(self.disabled)
            .selected(self.selected)
            .on_select(move || cx.emit(MenuEvent::Select(value.clone())));
        if let Some(icon) = self.icon {
            row = row.icon(icon.0);
        }
        if let Some(shortcut) = self.shortcut {
            row = row.shortcut(shortcut);
        }
        row.into()
    }
}

/// The props of [`Menu`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct MenuProps {
    /// What opens it.
    pub trigger: Prop<Option<Slot>>,
    /// Its rows.
    #[prop(default)]
    pub items: Prop<Vec<MenuItem>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<Option<SharedString>>,
    /// The edge of the trigger its popup lines up with.
    pub align: Prop<Option<MenuAlign>>,
    /// It starts open.
    pub default_open: Prop<Option<bool>>,
    /// What opens it: a press, or a context press (the secondary button, a long press).
    pub trigger_mode: Prop<Option<MenuTriggerMode>>,
}

/// The events of a [`Menu`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum MenuEvent {
    /// A row was chosen: its `value`.
    Select(SharedString),
}

/// A list of actions that opens from a trigger: a popup under a pointer, a sheet under a finger.
#[component]
pub fn Menu(props: MenuProps, cx: Scope<MenuEvent>) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::Menu::new(slot(props.trigger));
        for item in props.items.get() {
            it = it.item(item.entry(cx));
        }
        if let Some(value) = props.label.get() {
            it = it.label(value);
        }
        if let Some(value) = props.align.get() {
            it = it.align(value);
        }
        if let Some(value) = props.default_open.get() {
            it = it.default_open(value);
        }
        if let Some(value) = props.trigger_mode.get() {
            it = it.trigger_mode(value);
        }
        it.into_element()
    })
}

/// The props of [`Popover`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct PopoverProps {
    /// Its title, which a sheet under a finger shows over what it holds.
    pub title: Prop<Option<SharedString>>,
    /// What opens it.
    pub trigger: Prop<Option<Slot>>,
    /// What it holds.
    #[prop(lazy)]
    pub children: Prop<Children>,
    /// The side of the trigger it opens on.
    pub placement: Prop<Option<PopoverPlacement>>,
    /// What a screen reader calls its close action.
    pub close_label: Prop<Option<SharedString>>,
    /// Whether it shows. The app keeps it, and closes it when the component asks.
    pub open: Prop<Option<bool>>,
}

/// The events of a [`Popover`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum PopoverEvent {
    /// It asks to open or to close: the next state.
    OpenChange(bool),
}

/// A surface that opens beside the control that opens it, for details or a short task that do not need the whole screen: a few lines of text, a short form, an action or two. A list of actions is a Menu, and what must be answered before anything else is a Dialog.
#[component]
pub fn Popover(props: PopoverProps, cx: Scope<PopoverEvent>) -> impl IntoElement {
    let children = held(props.children);
    dynamic(move || {
        let open = props.open.get();
        let mut it = c::Popover::new(slot(props.trigger));
        if open != Some(false) {
            it = it.child(place(&children));
        }
        if let Some(value) = props.title.get() {
            it = it.title(value);
        }
        if let Some(value) = props.placement.get() {
            it = it.placement(value);
        }
        if let Some(value) = props.close_label.get() {
            it = it.close_label(value);
        }
        if let Some(value) = open {
            it = it.open(value);
        }
        it = it.on_open_change(move |value| cx.emit(PopoverEvent::OpenChange(value)));
        it.into_element()
    })
}

/// The props of [`Tooltip`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct TooltipProps {
    /// Which of its looks it takes.
    pub variant: Prop<Option<TooltipVariant>>,
    /// Its name: the text with it, or what a screen reader calls it where none shows.
    pub label: Prop<SharedString>,
    /// The keys that do the same, shown beside it.
    pub shortcut: Prop<Option<SharedString>>,
    /// The side of the trigger it opens on.
    pub placement: Prop<Option<TooltipPlacement>>,
    /// What the tooltip names: it shows while this is hovered or focused.
    pub children: Prop<Option<Slot>>,
}

/// Names a control when the pointer rests on it or the keyboard focuses it. Pointer clients only: there is no hover on a touch screen.
#[component]
pub fn Tooltip(props: TooltipProps) -> impl IntoElement {
    dynamic(move || {
        let mut it = c::tooltip(props.label.get(), slot(props.children));
        if let Some(value) = props.variant.get() {
            it = it.variant(value);
        }
        if let Some(value) = props.shortcut.get() {
            it = it.shortcut(value);
        }
        if let Some(value) = props.placement.get() {
            it = it.placement(value);
        }
        it.into_element()
    })
}
