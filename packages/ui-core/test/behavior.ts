import { inject } from "vitest";
import { describeAccessibility } from "./behavior/accessibility.ts";
import { describeAccordion } from "./behavior/accordion.ts";
import { describeAgentApproval } from "./behavior/agent-approval.ts";
import { describeAlertDialog } from "./behavior/alert-dialog.ts";
import { describeAppShell } from "./behavior/app-shell.ts";
import { describeBarList } from "./behavior/bar-list.ts";
import { describeBreadcrumb } from "./behavior/breadcrumb.ts";
import { describeButtonGroup } from "./behavior/button-group.ts";
import { describeCalendar } from "./behavior/calendar.ts";
import { describeCarousel } from "./behavior/carousel.ts";
import { describeChart } from "./behavior/chart.ts";
import { describeCheckboxGroup } from "./behavior/checkbox-group.ts";
import { describeChoices } from "./behavior/choices.ts";
import { describeCodeBlock } from "./behavior/code-block.ts";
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
import { describeConversation } from "./behavior/conversation.ts";
import { describeCopyButton } from "./behavior/copy-button.ts";
import { describeCreateOptions } from "./behavior/create-options.ts";
import { describeCustomVariants } from "./behavior/custom-variants.ts";
import { describeDatePicker } from "./behavior/date-picker.ts";
import { describeDateRangePicker } from "./behavior/date-range-picker.ts";
import { describeDateTimePicker } from "./behavior/date-time-picker.ts";
import { describeDefaults } from "./behavior/defaults.ts";
import { describeDescriptionList } from "./behavior/description-list.ts";
import { describeDialog } from "./behavior/dialog.ts";
import { describeDiffView } from "./behavior/diff-view.ts";
import { describeDirection } from "./behavior/direction.ts";
import { describeDisabledFields } from "./behavior/disabled-fields.ts";
import { describeDrawer } from "./behavior/drawer.ts";
import { describeFileUpload } from "./behavior/file-upload.ts";
import { describeFocusAndReadOnly } from "./behavior/focus-and-read-only.ts";
import { describeFormField } from "./behavior/form-field.ts";
import { describeFormWizard } from "./behavior/form-wizard.ts";
import { describeHoverCard } from "./behavior/hover-card.ts";
import { describeInputGroup } from "./behavior/input-group.ts";
import { describeLabels } from "./behavior/labels.ts";
import { describeLightbox } from "./behavior/lightbox.ts";
import { describeLink } from "./behavior/link.ts";
import { describeLongGroups } from "./behavior/long-groups.ts";
import { describeLongLists } from "./behavior/long-lists.ts";
import { describeMenu } from "./behavior/menu.ts";
import { describeMenubar } from "./behavior/menubar.ts";
import { describeMessage } from "./behavior/message.ts";
import { describeMeter } from "./behavior/meter.ts";
import { describeNativeSelect } from "./behavior/native-select.ts";
import { describeNumberField } from "./behavior/number-field.ts";
import { describeOverlayContainer } from "./behavior/overlay-container.ts";
import { describePagination } from "./behavior/pagination.ts";
import { describePinInput } from "./behavior/pin-input.ts";
import { describePopover } from "./behavior/popover.ts";
import { describeProgressRing } from "./behavior/progress-ring.ts";
import { describePromptInput } from "./behavior/prompt-input.ts";
import { describeRadioGroup } from "./behavior/radio-group.ts";
import { describeRating } from "./behavior/rating.ts";
import { describeReasoning } from "./behavior/reasoning.ts";
import { describeRootParts } from "./behavior/root-parts.ts";
import { describeScrollArea } from "./behavior/scroll-area.ts";
import { describeSelect } from "./behavior/select.ts";
import { describeSidebar } from "./behavior/sidebar.ts";
import { describeSlider } from "./behavior/slider.ts";
import { describeSortableList } from "./behavior/sortable-list.ts";
import { describeSources } from "./behavior/sources.ts";
import { describeSparkline } from "./behavior/sparkline.ts";
import { describeSplitButton } from "./behavior/split-button.ts";
import { describeSplitter } from "./behavior/splitter.ts";
import { describeSpoiler } from "./behavior/spoiler.ts";
import { describeStatCard } from "./behavior/stat-card.ts";
import { describeStatusDot } from "./behavior/status-dot.ts";
import { describeSteps } from "./behavior/steps.ts";
import { describeSwitchAndCheckbox } from "./behavior/switch-and-checkbox.ts";
import { describeTable } from "./behavior/table.ts";
import { describeTabs } from "./behavior/tabs.ts";
import { describeTagInput } from "./behavior/tag-input.ts";
import { describeTimePicker } from "./behavior/time-picker.ts";
import { describeTimeline } from "./behavior/timeline.ts";
import { describeToastQueue } from "./behavior/toast-queue.ts";
import { describeToast } from "./behavior/toast.ts";
import { describeToggleGroup } from "./behavior/toggle-group.ts";
import { describeToolCall } from "./behavior/tool-call.ts";
import { describeToolbar } from "./behavior/toolbar.ts";
import { describeTooltip } from "./behavior/tooltip.ts";
import { describeTour } from "./behavior/tour.ts";
import { describeTracker } from "./behavior/tracker.ts";
import { describeTreeView } from "./behavior/tree-view.ts";
import { describeUncontrolled } from "./behavior/uncontrolled.ts";
import { describeVirtualRows } from "./behavior/virtual-rows.ts";
import { BEHAVIOR_PARTS } from "./parts.ts";
import type { Scenario } from "./scenarios.ts";

/**
 * Renders a scenario into the page, and returns or resolves once it is there. The test file
 * removes it again after each test.
 */
export type Mount = (scenario: Scenario) => void | Promise<void>;

// Sorted, one to a line: each test mounts its own scenario, and the test file removes it after
// the test, so no check depends on the ones before it, or on the part it runs in.
const COMPONENTS: readonly ((mount: Mount) => void)[] = [
  // keep-sorted start
  describeAccessibility,
  describeAccordion,
  describeAgentApproval,
  describeAlertDialog,
  describeAppShell,
  describeBarList,
  describeBreadcrumb,
  describeButtonGroup,
  describeCalendar,
  describeCarousel,
  describeChart,
  describeCheckboxGroup,
  describeChoices,
  describeCodeBlock,
  describeCollapsible,
  describeColorPicker,
  describeCombobox,
  describeCommandPalette,
  describeControlledValues,
  describeConversation,
  describeCopyButton,
  describeCreateOptions,
  describeCustomVariants,
  describeDatePicker,
  describeDateRangePicker,
  describeDateTimePicker,
  describeDefaults,
  describeDescriptionList,
  describeDialog,
  describeDiffView,
  describeDirection,
  describeDisabledFields,
  describeDrawer,
  describeFileUpload,
  describeFocusAndReadOnly,
  describeFormField,
  describeFormWizard,
  describeHoverCard,
  describeInputGroup,
  describeLabels,
  describeLightbox,
  describeLink,
  describeLongGroups,
  describeLongLists,
  describeMenu,
  describeMenubar,
  describeMessage,
  describeMeter,
  describeNativeSelect,
  describeNumberField,
  describeOverlayContainer,
  describePagination,
  describePinInput,
  describePopover,
  describeProgressRing,
  describePromptInput,
  describeRadioGroup,
  describeRating,
  describeReasoning,
  describeRootParts,
  describeScrollArea,
  describeSelect,
  describeSidebar,
  describeSlider,
  describeSortableList,
  describeSources,
  describeSparkline,
  describeSplitButton,
  describeSplitter,
  describeSpoiler,
  describeStatCard,
  describeStatusDot,
  describeSteps,
  describeSwitchAndCheckbox,
  describeTable,
  describeTabs,
  describeTagInput,
  describeTimePicker,
  describeTimeline,
  describeToast,
  describeToastQueue,
  describeToggleGroup,
  describeToolCall,
  describeToolbar,
  describeTooltip,
  describeTour,
  describeTracker,
  describeTreeView,
  describeUncontrolled,
  describeVirtualRows,
  // keep-sorted end
];

/** The checks of every component, or in a browser that runs a part of them (parts.ts) its share. */
export function describeBehavior(mount: Mount) {
  const part = inject("behaviorPart");
  for (const [index, describeComponent] of COMPONENTS.entries()) {
    if (part === undefined || index % BEHAVIOR_PARTS === part) describeComponent(mount);
  }
}
