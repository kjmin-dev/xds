import type { Screen } from "../src/preview/model.ts";
import { accessibility } from "./scenarios/accessibility.ts";
import { accordion } from "./scenarios/accordion.ts";
import { agentApproval } from "./scenarios/agent-approval.ts";
import { alertDialog } from "./scenarios/alert-dialog.ts";
import { appShell } from "./scenarios/app-shell.ts";
import { barList } from "./scenarios/bar-list.ts";
import { breadcrumb } from "./scenarios/breadcrumb.ts";
import { buttonGroup } from "./scenarios/button-group.ts";
import { calendar, calendarMonths } from "./scenarios/calendar.ts";
import { carousel } from "./scenarios/carousel.ts";
import { chart } from "./scenarios/chart.ts";
import { checkboxGroup } from "./scenarios/checkbox-group.ts";
import { choices } from "./scenarios/choices.ts";
import { codeBlock } from "./scenarios/code-block.ts";
import { collapsible } from "./scenarios/collapsible.ts";
import { colorPicker } from "./scenarios/color-picker.ts";
// What each scenario of the behavior tests draws. The screens are data in the form of the
// design preview's (@acme/ui-core/preview), so every web library draws the same labels and
// options with the renderer of its design preview, and runs behavior.ts against them. They
// follow the design preview of the web apps.
import { comboboxScreen } from "./scenarios/combobox.ts";
import { commandPalette, openCommandPalette } from "./scenarios/command-palette.ts";
import { controlled } from "./scenarios/controlled.ts";
import {
  conversation,
  conversationControlled,
  conversationEmpty,
  conversationLong,
} from "./scenarios/conversation.ts";
import { copyButton } from "./scenarios/copy-button.ts";
import { createOptions } from "./scenarios/create-options.ts";
import { customVariants } from "./scenarios/custom-variants.ts";
import { datePicker } from "./scenarios/date-picker.ts";
import { dateRangePicker } from "./scenarios/date-range-picker.ts";
import { dateTimePicker } from "./scenarios/date-time-picker.ts";
import { defaults } from "./scenarios/defaults.ts";
import { descriptionList } from "./scenarios/description-list.ts";
import { dialog, dialogFocus } from "./scenarios/dialog.ts";
import { diffView } from "./scenarios/diff-view.ts";
import { direction } from "./scenarios/direction.ts";
import { disabledFields } from "./scenarios/disabled-fields.ts";
import { drawer } from "./scenarios/drawer.ts";
import { fileUpload, uploads } from "./scenarios/file-upload.ts";
import { focus } from "./scenarios/focus.ts";
import { formField } from "./scenarios/form-field.ts";
import { formWizard } from "./scenarios/form-wizard.ts";
import { hoverCard } from "./scenarios/hover-card.ts";
import { indeterminate } from "./scenarios/indeterminate.ts";
import { inputGroup } from "./scenarios/input-group.ts";
import { labels } from "./scenarios/labels.ts";
import { lightbox } from "./scenarios/lightbox.ts";
import { link } from "./scenarios/link.ts";
import { longGroups } from "./scenarios/long-groups.ts";
import { longLists } from "./scenarios/long-lists.ts";
import { menuSubmenus } from "./scenarios/menu-submenus.ts";
import { menu } from "./scenarios/menu.ts";
import { menubarSubmenus } from "./scenarios/menubar-submenus.ts";
import { menubar } from "./scenarios/menubar.ts";
import { message, messageMarkdown } from "./scenarios/message.ts";
import { meter } from "./scenarios/meter.ts";
import { nativeSelect } from "./scenarios/native-select.ts";
import { numberField } from "./scenarios/number-field.ts";
import { overlayContainer } from "./scenarios/overlay-container.ts";
import { pagination } from "./scenarios/pagination.ts";
import { parts } from "./scenarios/parts.ts";
import { pinInput } from "./scenarios/pin-input.ts";
import { popover } from "./scenarios/popover.ts";
import { progressRing } from "./scenarios/progress-ring.ts";
import { promptInput } from "./scenarios/prompt-input.ts";
import { radioGroup } from "./scenarios/radio-group.ts";
import { rating } from "./scenarios/rating.ts";
import { reasoning } from "./scenarios/reasoning.ts";
import { scrollArea } from "./scenarios/scroll-area.ts";
import { select } from "./scenarios/select.ts";
import { selection } from "./scenarios/selection.ts";
import { sidebar } from "./scenarios/sidebar.ts";
import { sliderEnd } from "./scenarios/slider-end.ts";
import { slider } from "./scenarios/slider.ts";
import { sortableList, sortableListDialog } from "./scenarios/sortable-list.ts";
import { sources } from "./scenarios/sources.ts";
import { sparkline } from "./scenarios/sparkline.ts";
import { splitButton } from "./scenarios/split-button.ts";
import { splitter } from "./scenarios/splitter.ts";
import { spoiler } from "./scenarios/spoiler.ts";
import { statCard } from "./scenarios/stat-card.ts";
import { statusDot } from "./scenarios/status-dot.ts";
import { steps } from "./scenarios/steps.ts";
import {
  table,
  tableCells,
  tableColumnOrder,
  tableEdits,
  tableRows,
  tableSticky,
} from "./scenarios/table.ts";
import { tabs } from "./scenarios/tabs.ts";
import { tagInput } from "./scenarios/tag-input.ts";
import { timePicker } from "./scenarios/time-picker.ts";
import { timeline } from "./scenarios/timeline.ts";
import { toastQueue } from "./scenarios/toast-queue.ts";
import { toast } from "./scenarios/toast.ts";
import { toggleGroup } from "./scenarios/toggle-group.ts";
import { toolCall } from "./scenarios/tool-call.ts";
import { toolbar } from "./scenarios/toolbar.ts";
import { tooltip, tooltipDialog } from "./scenarios/tooltip.ts";
import { tour } from "./scenarios/tour.ts";
import { tracker } from "./scenarios/tracker.ts";
import { treeView } from "./scenarios/tree-view.ts";
import { unavailableDays } from "./scenarios/unavailable-days.ts";
import { uncontrolled } from "./scenarios/uncontrolled.ts";
import { virtualRows } from "./scenarios/virtual-rows.ts";

/**
 * Each scenario's screen, which a library draws with the renderer of its design preview. The
 * screen of each, and what only it uses, is in its file under scenarios/.
 */
export const SCREENS = {
  // keep-sorted start by_regex=['^\s*"?([\w-]+)']
  accessibility: accessibility(),
  accordion: accordion(),
  "agent-approval": agentApproval(),
  "alert-dialog": alertDialog(),
  "app-shell": appShell(),
  "bar-list": barList(),
  breadcrumb: breadcrumb(),
  "button-group": buttonGroup(),
  calendar: calendar(),
  "calendar-months": calendarMonths(),
  carousel: carousel(),
  chart: chart(),
  "checkbox-group": checkboxGroup(),
  choices: choices(),
  "code-block": codeBlock(),
  collapsible: collapsible(),
  "color-picker": colorPicker(),
  combobox: comboboxScreen(),
  "command-palette": commandPalette(),
  "command-palette-open": openCommandPalette(),
  controlled: controlled(),
  conversation: conversation(),
  "conversation-controlled": conversationControlled(),
  "conversation-empty": conversationEmpty(),
  "conversation-long": conversationLong(),
  "copy-button": copyButton(),
  "create-options": createOptions(),
  "custom-variants": customVariants(),
  "date-picker": datePicker(),
  "date-range-picker": dateRangePicker(),
  "date-time-picker": dateTimePicker(),
  defaults: defaults(),
  "description-list": descriptionList(),
  dialog: dialog(),
  "dialog-focus": dialogFocus(),
  "diff-view": diffView(),
  direction: direction(),
  "disabled-fields": disabledFields(),
  drawer: drawer(),
  "file-upload": fileUpload(),
  focus: focus(),
  "form-field": formField(),
  "form-wizard": formWizard(),
  "hover-card": hoverCard(),
  indeterminate: indeterminate(),
  "input-group": inputGroup(),
  labels: labels(),
  lightbox: lightbox(),
  link: link(),
  "long-groups": longGroups(),
  "long-lists": longLists(),
  menu: menu(),
  menuSubmenus: menuSubmenus(),
  menubar: menubar(),
  menubarSubmenus: menubarSubmenus(),
  message: message(),
  "message-markdown": messageMarkdown(),
  meter: meter(),
  "native-select": nativeSelect(),
  "number-field": numberField(),
  "overlay-container": overlayContainer(),
  pagination: pagination(),
  parts: parts(),
  "pin-input": pinInput(),
  popover: popover(),
  "progress-ring": progressRing(),
  "prompt-input": promptInput(),
  "radio-group": radioGroup(),
  rating: rating(),
  reasoning: reasoning(),
  "scroll-area": scrollArea(),
  select: select(),
  selection: selection(),
  sidebar: sidebar(),
  slider: slider(),
  "slider-end": sliderEnd(),
  "sortable-list": sortableList(),
  "sortable-list-dialog": sortableListDialog(),
  sources: sources(),
  sparkline: sparkline(),
  "split-button": splitButton(),
  splitter: splitter(),
  spoiler: spoiler(),
  "stat-card": statCard(),
  "status-dot": statusDot(),
  steps: steps(),
  table: table(),
  "table-cells": tableCells(),
  "table-column-order": tableColumnOrder(),
  "table-edits": tableEdits(),
  "table-rows": tableRows(),
  "table-sticky": tableSticky(),
  tabs: tabs(),
  "tag-input": tagInput(),
  "time-picker": timePicker(),
  timeline: timeline(),
  toast: toast(),
  "toast-queue": toastQueue(),
  "toggle-group": toggleGroup(),
  "tool-call": toolCall(),
  toolbar: toolbar(),
  tooltip: tooltip(),
  "tooltip-dialog": tooltipDialog(),
  tour: tour(),
  tracker: tracker(),
  "tree-view": treeView(),
  "unavailable-days": unavailableDays(),
  uncontrolled: uncontrolled(),
  uploads: uploads(),
  "virtual-rows": virtualRows(),
  // keep-sorted end
} satisfies Record<string, Screen>;

/** The screens behavior.ts checks. */
export type Scenario = keyof typeof SCREENS;
