import type { Screen } from "../src/preview/model.ts";
import { accessibility } from "./scenarios/accessibility.ts";
import { accordion } from "./scenarios/accordion.ts";
import { alertDialog } from "./scenarios/alert-dialog.ts";
import { barList } from "./scenarios/bar-list.ts";
import { breadcrumb } from "./scenarios/breadcrumb.ts";
import { buttonGroup } from "./scenarios/button-group.ts";
import { calendar } from "./scenarios/calendar.ts";
import { carousel } from "./scenarios/carousel.ts";
import { chart } from "./scenarios/chart.ts";
import { checkboxGroup } from "./scenarios/checkbox-group.ts";
import { collapsible } from "./scenarios/collapsible.ts";
import { colorPicker } from "./scenarios/color-picker.ts";
// What each scenario of the behavior tests draws. The screens are data in the form of the
// design preview's (@acme/ui-core/preview), so every web library draws the same labels and
// options with the renderer of its design preview, and runs behavior.ts against them. They
// follow the design preview of the web apps.
import { comboboxScreen } from "./scenarios/combobox.ts";
import { commandPalette } from "./scenarios/command-palette.ts";
import { controlled } from "./scenarios/controlled.ts";
import { copyButton } from "./scenarios/copy-button.ts";
import { customVariants } from "./scenarios/custom-variants.ts";
import { datePicker } from "./scenarios/date-picker.ts";
import { dateRangePicker } from "./scenarios/date-range-picker.ts";
import { defaults } from "./scenarios/defaults.ts";
import { descriptionList } from "./scenarios/description-list.ts";
import { dialog } from "./scenarios/dialog.ts";
import { drawer } from "./scenarios/drawer.ts";
import { fileUpload } from "./scenarios/file-upload.ts";
import { focus } from "./scenarios/focus.ts";
import { hoverCard } from "./scenarios/hover-card.ts";
import { indeterminate } from "./scenarios/indeterminate.ts";
import { inputGroup } from "./scenarios/input-group.ts";
import { labels } from "./scenarios/labels.ts";
import { link } from "./scenarios/link.ts";
import { menu } from "./scenarios/menu.ts";
import { meter } from "./scenarios/meter.ts";
import { numberField } from "./scenarios/number-field.ts";
import { pagination } from "./scenarios/pagination.ts";
import { parts } from "./scenarios/parts.ts";
import { pinInput } from "./scenarios/pin-input.ts";
import { popover } from "./scenarios/popover.ts";
import { progressRing } from "./scenarios/progress-ring.ts";
import { radioGroup } from "./scenarios/radio-group.ts";
import { rating } from "./scenarios/rating.ts";
import { select } from "./scenarios/select.ts";
import { selection } from "./scenarios/selection.ts";
import { slider } from "./scenarios/slider.ts";
import { sparkline } from "./scenarios/sparkline.ts";
import { splitButton } from "./scenarios/split-button.ts";
import { splitter } from "./scenarios/splitter.ts";
import { statCard } from "./scenarios/stat-card.ts";
import { statusDot } from "./scenarios/status-dot.ts";
import { steps } from "./scenarios/steps.ts";
import { table } from "./scenarios/table.ts";
import { tabs } from "./scenarios/tabs.ts";
import { tagInput } from "./scenarios/tag-input.ts";
import { tier3 } from "./scenarios/tier3.ts";
import { tier4 } from "./scenarios/tier4.ts";
import { timePicker } from "./scenarios/time-picker.ts";
import { timeline } from "./scenarios/timeline.ts";
import { toastQueue } from "./scenarios/toast-queue.ts";
import { toast } from "./scenarios/toast.ts";
import { toggleGroup } from "./scenarios/toggle-group.ts";
import { tooltip } from "./scenarios/tooltip.ts";
import { tracker } from "./scenarios/tracker.ts";
import { treeView } from "./scenarios/tree-view.ts";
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
  "alert-dialog": alertDialog(),
  "bar-list": barList(),
  breadcrumb: breadcrumb(),
  "button-group": buttonGroup(),
  calendar: calendar(),
  carousel: carousel(),
  chart: chart(),
  "checkbox-group": checkboxGroup(),
  collapsible: collapsible(),
  "color-picker": colorPicker(),
  combobox: comboboxScreen(),
  "command-palette": commandPalette(),
  controlled: controlled(),
  "copy-button": copyButton(),
  "custom-variants": customVariants(),
  "date-picker": datePicker(),
  "date-range-picker": dateRangePicker(),
  defaults: defaults(),
  "description-list": descriptionList(),
  dialog: dialog(),
  drawer: drawer(),
  "file-upload": fileUpload(),
  focus: focus(),
  "hover-card": hoverCard(),
  indeterminate: indeterminate(),
  "input-group": inputGroup(),
  labels: labels(),
  link: link(),
  menu: menu(),
  meter: meter(),
  "number-field": numberField(),
  pagination: pagination(),
  parts: parts(),
  "pin-input": pinInput(),
  popover: popover(),
  "progress-ring": progressRing(),
  "radio-group": radioGroup(),
  rating: rating(),
  select: select(),
  selection: selection(),
  slider: slider(),
  sparkline: sparkline(),
  "split-button": splitButton(),
  splitter: splitter(),
  "stat-card": statCard(),
  "status-dot": statusDot(),
  steps: steps(),
  table: table(),
  tabs: tabs(),
  "tag-input": tagInput(),
  tier3: tier3(),
  tier4: tier4(),
  "time-picker": timePicker(),
  timeline: timeline(),
  toast: toast(),
  "toast-queue": toastQueue(),
  "toggle-group": toggleGroup(),
  tooltip: tooltip(),
  tracker: tracker(),
  "tree-view": treeView(),
  uncontrolled: uncontrolled(),
  "virtual-rows": virtualRows(),
  // keep-sorted end
} satisfies Record<string, Screen>;

/** The screens behavior.ts checks. */
export type Scenario = keyof typeof SCREENS;
