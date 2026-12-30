//! Internal primitives shared across components and with copies ejected via `xds eject`.
//!
//! Apps normally import components from the crate root; ejected component copies reach the
//! library's accessibility, overlay, popover, calendar, and composition helpers through this
//! module so they share a single set of `Global` registries and require no extra crate
//! dependencies beyond `acme-ui` and `gpui-kit`.

use std::rc::Rc;

use acme_tokens as tokens;
use gpui_kit::{
    AnyElement, App, Bounds, Element, ElementId, Global, GlobalElementId, InspectorElementId,
    IntoElement, LayoutId, Pixels, Role, ScrollHandle, SharedString, Window, accesskit,
};

pub use chrono;
pub use unicode_normalization;

pub use crate::a11y::{
    Flagged, LabelledFromText, NodeFlags, TriggerA11y, TriggerA11yScope, a11y_disabled, a11y_flags,
    a11y_live, caller_id, collect_card_text, labelled_from_text, readable, take_trigger_a11y,
    trigger_a11y,
};
pub use crate::button_variants::{
    ResolvedBadgeAppearance, ResolvedBannerAppearance, ResolvedButtonAppearance,
    ResolvedButtonSelected, ResolvedButtonState, ResolvedCardAppearance, ResolvedChipAppearance,
    ResolvedTextAppearance, ResolvedTooltipAppearance, resolve_badge_appearance,
    resolve_banner_appearance, resolve_button_appearance, resolve_card_appearance,
    resolve_chip_appearance, resolve_text_appearance, resolve_tooltip_appearance,
};
pub use crate::calendar_locale::CalendarLocale;
pub use crate::choices::{
    ClearHandler, ListLine, ListLines, clear_control, clear_name, clear_room, field_clear,
    group_line, sort_by_group, step_options, with_clear,
};
pub use crate::combobox::fold_text;
pub use crate::components::{
    count_text, field_frame, field_label, field_note, field_outline, shadow, tone_mark,
};
pub use crate::controls::{
    ClickHandler, Step, ValueHandler, composes, focus_handle, focus_handles, move_index,
    removable_tag,
};
pub use crate::date_picker::{
    CalendarField, CalendarKey, CalendarState, Choosing, DateHandler, DayRule, clamp,
    initial_month, keep_in_view, month_button_enabled, month_weeks, move_focus, page_months,
    visible_months,
};
pub use crate::date_range_picker::{
    Band, BandEdge, DayMarks, RangeChoice, RangeChoosing, RangeHandler, Unavailable, day_marks,
    format_range, months_for_width, preview_end, range_day_choice,
};
pub use crate::direction::{LineScroll, along_line, along_line_key};
pub use crate::disclosure::{Heading, OpenChangeHandler, Opening, disclosure_row, format_duration};
pub use crate::hover_card::{ahead, seek};
pub use crate::modal::{ModalLayer, modal_focus};
pub use crate::overlays::{
    CloseHandler, DrawnMenu, MenuEntry, MenuLevel, OptionList, draw_submenus, entrance,
    fading_shadow, field_width, short_menu,
};
pub use crate::pagination::{Entry, clamp_page, entries};
pub use crate::pinned::{PinEdge, Pinned, pinned};
pub use crate::popover::{AnchoredPopover, AnchoredPopoverState};
pub use crate::scroll_area::{edge_scroll, scroll_keys, scrolling};
pub use crate::selectable_text::SelectableText;
pub use crate::srgb::{Hsv, normalized};
pub use crate::step_count::{step_count, step_progress};
pub use crate::submenus::Submenus;
pub use crate::table::{longest_word, word_width};
pub use crate::table_data::KeptRows;
pub use crate::theme::{gpui_weight, mono_family};
pub use crate::time_picker::{iso_time, parse_time, time_minutes};
pub use crate::tour_target::{tour_lit, tour_point, tour_unpoint};
pub use crate::virtual_rows::{
    VIRTUAL_PARTS_ROWS_FROM, VIRTUAL_ROWS_FROM, VirtualList, VirtualRows, virtual_list,
};

// ---------------------------------------------------------------- shared globals

/// The areas around what is being laid out, the outermost first, so that a part of one can ask
/// for it to be scrolled: a tour's target, a row dragged past the edge.
#[derive(Default)]
struct Scrollers(Vec<ScrollHandle>);

impl Global for Scrollers {}

/// The areas that scroll the element being laid out, the innermost first.
pub fn scrollers_around(cx: &App) -> Vec<ScrollHandle> {
    cx.try_global::<Scrollers>()
        .map_or_default(|scrollers| scrollers.0.iter().rev().cloned().collect())
}

/// Pushes a scroll viewport handle while its subtree is being prepainted.
pub fn push_scroller(handle: ScrollHandle, cx: &mut App) {
    cx.default_global::<Scrollers>().0.push(handle);
}

/// Pops the scroll viewport handle pushed by [`push_scroller`].
pub fn pop_scroller(cx: &mut App) {
    cx.default_global::<Scrollers>().0.pop();
}

/// The text of the tooltip whose control is being built, until a control takes it.
#[derive(Default)]
struct TooltipDescription(Option<SharedString>);

impl Global for TooltipDescription {}

/// Takes the text of the tooltip around the control being built, for its accessibility node,
/// where assistive technology reads it after the control's name. An app's own control inside a
/// [`tooltip`](crate::tooltip) takes it with
/// `.when_some(take_tooltip_description(cx), |el, text| el.aria_description(text))`.
/// It is given once: the controls inside the first one do not get it.
pub fn take_tooltip_description(cx: &mut App) -> Option<SharedString> {
    cx.try_global::<TooltipDescription>()?;
    cx.global_mut::<TooltipDescription>().0.take()
}

/// Replaces the pending tooltip description and returns the previous value.
pub fn replace_tooltip_description(
    description: Option<SharedString>,
    cx: &mut App,
) -> Option<SharedString> {
    std::mem::replace(
        &mut cx.default_global::<TooltipDescription>().0,
        description,
    )
}

/// A control's element, with a tooltip's text added to the description of its node. It adds no
/// layout node, focus stop or node of its own.
pub struct Described<E> {
    pub inner: E,
    pub description: SharedString,
}

/// `inner` with the text of the tooltip around it, if there is one, on its node.
pub fn described<E: Element>(inner: E, cx: &mut App) -> AnyElement {
    match take_tooltip_description(cx) {
        Some(description) => Described { inner, description }.into_any_element(),
        None => inner.into_any_element(),
    }
}

impl<E: Element> IntoElement for Described<E> {
    type Element = Self;

    fn into_element(self) -> Self {
        self
    }
}

impl<E: Element> Element for Described<E> {
    type RequestLayoutState = E::RequestLayoutState;
    type PrepaintState = E::PrepaintState;

    fn id(&self) -> Option<ElementId> {
        self.inner.id()
    }

    fn source_location(&self) -> Option<&'static std::panic::Location<'static>> {
        self.inner.source_location()
    }

    fn request_layout(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        window: &mut Window,
        cx: &mut App,
    ) -> (LayoutId, Self::RequestLayoutState) {
        self.inner.request_layout(id, inspector, window, cx)
    }

    fn prepaint(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        layout: &mut Self::RequestLayoutState,
        window: &mut Window,
        cx: &mut App,
    ) -> Self::PrepaintState {
        self.inner
            .prepaint(id, inspector, bounds, layout, window, cx)
    }

    fn paint(
        &mut self,
        id: Option<&GlobalElementId>,
        inspector: Option<&InspectorElementId>,
        bounds: Bounds<Pixels>,
        layout: &mut Self::RequestLayoutState,
        prepaint: &mut Self::PrepaintState,
        window: &mut Window,
        cx: &mut App,
    ) {
        self.inner
            .paint(id, inspector, bounds, layout, prepaint, window, cx);
    }

    fn a11y_role(&self) -> Option<Role> {
        self.inner.a11y_role()
    }

    fn write_a11y_info(&self, node: &mut accesskit::Node) {
        self.inner.write_a11y_info(node);
        // Skip duplicating a tooltip that merely repeats the control's own label (as in a
        // collapsed sidebar rail).
        if node.label() == Some(self.description.as_ref()) {
            return;
        }
        // After a description of the control's own, as the web joins the elements
        // `aria-describedby` names.
        let description = match node.description() {
            Some(own) if !own.is_empty() => format!("{own} {}", self.description),
            _ => self.description.to_string(),
        };
        node.set_description(description);
    }

    fn a11y_synthetic_children(
        &mut self,
        prepaint: &mut Self::PrepaintState,
        builder: &mut gpui_kit::A11ySubtreeBuilder,
    ) {
        self.inner.a11y_synthetic_children(prepaint, builder);
    }
}

// ---------------------------------------------------------------- component composition traits

/// Internal composition hook for [`Button`](crate::Button).
pub trait ButtonBaseExt: Sized {
    fn named(self, name: impl Into<SharedString>) -> Self;
}

/// Internal composition hook for [`Chip`](crate::Chip).
pub trait ChipBaseExt: Sized {
    fn named(self, name: impl Into<SharedString>) -> Self;
}

/// Internal composition hooks for [`TextField`](crate::TextField).
pub trait TextFieldBaseExt: Sized {
    fn role(self, role: Role) -> Self;
    fn below(self, element: impl IntoElement) -> Self;
}

/// Internal composition hook for [`Text`](crate::Text).
pub trait TextBaseExt: Sized {
    fn heading_level(self, level: usize) -> Self;
}

/// Internal composition hooks for [`ListRow`](crate::ListRow).
pub trait ListRowBaseExt: Sized {
    fn title_hidden(self) -> Self;
    fn current_page(self, current: bool) -> Self;
}

/// Internal composition hook for [`DatePicker`](crate::DatePicker).
pub trait DatePickerBaseExt: Sized {
    fn field_size(self, size: crate::ControlSize) -> Self;
}

/// Internal composition hook for [`TimePicker`](crate::TimePicker).
pub trait TimePickerBaseExt: Sized {
    fn field_size(self, size: crate::ControlSize) -> Self;
}

/// Internal composition hooks for [`Select`](crate::Select).
pub trait SelectBaseExt: Sized {
    fn field_icon(self, icon: tokens::Icon) -> Self;
    fn field_size(self, size: crate::ControlSize) -> Self;
}

/// Internal composition hook for [`Dialog`](crate::Dialog).
pub trait DialogBaseExt: Sized {
    fn with_drawer_layout(self, side: crate::DrawerSide, close_label: Option<SharedString>)
    -> Self;
}

/// Internal field and builder accessors for [`MenuItem`](crate::MenuItem).
pub trait MenuItemBaseExt: Sized {
    fn with_description(self, description: Option<SharedString>) -> Self;
    fn with_place(self, place: usize, of: usize) -> Self;
    fn label_text(&self) -> &SharedString;
    fn shortcut_text(&self) -> Option<&SharedString>;
    fn description_text(&self) -> Option<&SharedString>;
    fn icon_value(&self) -> Option<tokens::Icon>;
    fn on_select_handler(&self) -> Option<&ClickHandler>;
    fn is_danger(&self) -> bool;
    fn is_disabled(&self) -> bool;
    fn is_selected(&self) -> bool;
    fn place_value(&self) -> Option<(usize, usize)>;
    fn submenu_open_value(&self) -> Option<bool>;
}

/// Internal field accessors for [`SelectOption`](crate::SelectOption).
pub trait SelectOptionBaseExt {
    fn option_value(&self) -> &SharedString;
    fn option_label(&self) -> &SharedString;
    fn option_description(&self) -> Option<&SharedString>;
    fn option_group(&self) -> Option<&SharedString>;
    fn option_disabled(&self) -> bool;
}

/// Unpacked row storage for [`TableRows`](crate::TableRows).
pub enum TableRowsKind {
    Given(Vec<crate::TableRow>),
    Kept(Rc<dyn KeptRows>),
}

/// Internal field accessors for [`TableRow`](crate::TableRow).
pub trait TableRowBaseExt {
    fn row_id(&self) -> &SharedString;
    fn row_cells(&self) -> &[SharedString];
    fn row_details(&self) -> Option<&SharedString>;
}

/// Internal unpacking hook for [`TableRows`](crate::TableRows).
pub trait TableRowsBaseExt {
    fn into_kind(self) -> TableRowsKind;
}

/// Prelude of internal composition traits for components and ejected copies.
pub mod ext {
    pub use super::{
        ButtonBaseExt as _, ChipBaseExt as _, DatePickerBaseExt as _, DialogBaseExt as _,
        ListRowBaseExt as _, MenuItemBaseExt as _, SelectBaseExt as _, SelectOptionBaseExt as _,
        TableRowBaseExt as _, TableRowsBaseExt as _, TextBaseExt as _, TextFieldBaseExt as _,
        TimePickerBaseExt as _,
    };
}
