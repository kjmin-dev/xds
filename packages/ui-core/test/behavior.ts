import { describeAccessibility } from "./behavior/accessibility.ts";
import { describeAccordion } from "./behavior/accordion.ts";
import { describeAlertDialog } from "./behavior/alert-dialog.ts";
import { describeBarList } from "./behavior/bar-list.ts";
import { describeBreadcrumb } from "./behavior/breadcrumb.ts";
import { describeButtonGroup } from "./behavior/button-group.ts";
import { describeCalendar } from "./behavior/calendar.ts";
import { describeCarousel } from "./behavior/carousel.ts";
import { describeChart } from "./behavior/chart.ts";
import { describeCheckboxGroup } from "./behavior/checkbox-group.ts";
import { describeCollapsible } from "./behavior/collapsible.ts";
import { describeColorPicker } from "./behavior/color-picker.ts";
import { describeCombobox } from "./behavior/combobox.ts";
import { describeCommandPalette } from "./behavior/command-palette.ts";
// How the interactive components behave, checked the way a person meets them: through roles,
// accessible names, ARIA state, the keyboard and the pointer. Nothing here knows which
// framework drew the component, so every web component library runs the same checks: its
// test/behavior.test.tsx mounts each scenario of scenarios.ts with its own components and calls
// describeBehavior, imported from @acme/ui-core/test/behavior. The checks of each component are
// a file of behavior/, and what the checks of more than one use is behavior/helpers.ts.
import { describeControlledValues } from "./behavior/controlled-values.ts";
import { describeCopyButton } from "./behavior/copy-button.ts";
import { describeCustomVariants } from "./behavior/custom-variants.ts";
import { describeDatePicker } from "./behavior/date-picker.ts";
import { describeDateRangePicker } from "./behavior/date-range-picker.ts";
import { describeDefaults } from "./behavior/defaults.ts";
import { describeDescriptionList } from "./behavior/description-list.ts";
import { describeDialog } from "./behavior/dialog.ts";
import { describeDrawer } from "./behavior/drawer.ts";
import { describeFileUpload } from "./behavior/file-upload.ts";
import { describeFocusAndReadOnly } from "./behavior/focus-and-read-only.ts";
import { describeHoverCard } from "./behavior/hover-card.ts";
import { describeInputGroup } from "./behavior/input-group.ts";
import { describeLabels } from "./behavior/labels.ts";
import { describeLink } from "./behavior/link.ts";
import { describeMenu } from "./behavior/menu.ts";
import { describeMeter } from "./behavior/meter.ts";
import { describeNumberField } from "./behavior/number-field.ts";
import { describePagination } from "./behavior/pagination.ts";
import { describePinInput } from "./behavior/pin-input.ts";
import { describePopover } from "./behavior/popover.ts";
import { describeProgressRing } from "./behavior/progress-ring.ts";
import { describeRadioGroup } from "./behavior/radio-group.ts";
import { describeRating } from "./behavior/rating.ts";
import { describeRootParts } from "./behavior/root-parts.ts";
import { describeSelect } from "./behavior/select.ts";
import { describeSlider } from "./behavior/slider.ts";
import { describeSparkline } from "./behavior/sparkline.ts";
import { describeSplitButton } from "./behavior/split-button.ts";
import { describeSplitter } from "./behavior/splitter.ts";
import { describeStatCard } from "./behavior/stat-card.ts";
import { describeStatusDot } from "./behavior/status-dot.ts";
import { describeSteps } from "./behavior/steps.ts";
import { describeSwitchAndCheckbox } from "./behavior/switch-and-checkbox.ts";
import { describeTable } from "./behavior/table.ts";
import { describeTabs } from "./behavior/tabs.ts";
import { describeTagInput } from "./behavior/tag-input.ts";
import { describeTier3 } from "./behavior/tier3.ts";
import { describeTier4 } from "./behavior/tier4.ts";
import { describeTimePicker } from "./behavior/time-picker.ts";
import { describeTimeline } from "./behavior/timeline.ts";
import { describeToastQueue } from "./behavior/toast-queue.ts";
import { describeToast } from "./behavior/toast.ts";
import { describeToggleGroup } from "./behavior/toggle-group.ts";
import { describeTooltip } from "./behavior/tooltip.ts";
import { describeTracker } from "./behavior/tracker.ts";
import { describeTreeView } from "./behavior/tree-view.ts";
import { describeUncontrolled } from "./behavior/uncontrolled.ts";
import { describeVirtualRows } from "./behavior/virtual-rows.ts";
import type { Scenario } from "./scenarios.ts";

/**
 * Renders a scenario into the page, and returns or resolves once it is there. The test file
 * removes it again after each test.
 */
export type Mount = (scenario: Scenario) => void | Promise<void>;

export function describeBehavior(mount: Mount) {
  // Sorted, one to a line: each test mounts its own scenario, and the test file removes it after
  // the test, so no check depends on the ones before it.
  // keep-sorted start
  describeAccessibility(mount);
  describeAccordion(mount);
  describeAlertDialog(mount);
  describeBarList(mount);
  describeBreadcrumb(mount);
  describeButtonGroup(mount);
  describeCalendar(mount);
  describeCarousel(mount);
  describeChart(mount);
  describeCheckboxGroup(mount);
  describeCollapsible(mount);
  describeColorPicker(mount);
  describeCombobox(mount);
  describeCommandPalette(mount);
  describeControlledValues(mount);
  describeCopyButton(mount);
  describeCustomVariants(mount);
  describeDatePicker(mount);
  describeDateRangePicker(mount);
  describeDefaults(mount);
  describeDescriptionList(mount);
  describeDialog(mount);
  describeDrawer(mount);
  describeFileUpload(mount);
  describeFocusAndReadOnly(mount);
  describeHoverCard(mount);
  describeInputGroup(mount);
  describeLabels(mount);
  describeLink(mount);
  describeMenu(mount);
  describeMeter(mount);
  describeNumberField(mount);
  describePagination(mount);
  describePinInput(mount);
  describePopover(mount);
  describeProgressRing(mount);
  describeRadioGroup(mount);
  describeRating(mount);
  describeRootParts(mount);
  describeSelect(mount);
  describeSlider(mount);
  describeSparkline(mount);
  describeSplitButton(mount);
  describeSplitter(mount);
  describeStatCard(mount);
  describeStatusDot(mount);
  describeSteps(mount);
  describeSwitchAndCheckbox(mount);
  describeTable(mount);
  describeTabs(mount);
  describeTagInput(mount);
  describeTier3(mount);
  describeTier4(mount);
  describeTimePicker(mount);
  describeTimeline(mount);
  describeToast(mount);
  describeToastQueue(mount);
  describeToggleGroup(mount);
  describeTooltip(mount);
  describeTracker(mount);
  describeTreeView(mount);
  describeUncontrolled(mount);
  describeVirtualRows(mount);
  // keep-sorted end
}
