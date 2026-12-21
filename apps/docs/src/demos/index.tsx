import { A2uiDemo } from "./A2uiDemo.tsx";
import { AccordionDemo } from "./AccordionDemo.tsx";
import { AgentApprovalDemo } from "./AgentApprovalDemo.tsx";
import { AlertDialogDemo } from "./AlertDialogDemo.tsx";
import { AppShellDemo } from "./AppShellDemo.tsx";
import { AspectRatioDemo } from "./AspectRatioDemo.tsx";
import { AvatarDemo } from "./AvatarDemo.tsx";
import { AvatarStackDemo } from "./AvatarStackDemo.tsx";
import { BadgeDemo } from "./BadgeDemo.tsx";
// The live examples on the component pages: the real components from @acme/ui, not pictures.
// Each one is shown by `/demo/<name>/`, which a component page embeds in a frame of its own so
// the design system's stylesheet and the site's stay apart. Each example is a file of its own
// beside this one, with the options only it uses; DEMOS names them by the path they are shown at.
import { BannerDemo } from "./BannerDemo.tsx";
import { BarListDemo } from "./BarListDemo.tsx";
import { BreadcrumbDemo } from "./BreadcrumbDemo.tsx";
import { ButtonDemo } from "./ButtonDemo.tsx";
import { ButtonGroupDemo } from "./ButtonGroupDemo.tsx";
import { CalendarDemo } from "./CalendarDemo.tsx";
import { CardDemo } from "./CardDemo.tsx";
import { CarouselDemo } from "./CarouselDemo.tsx";
import { ChartDemo } from "./ChartDemo.tsx";
import { CheckboxDemo } from "./CheckboxDemo.tsx";
import { CheckboxGroupDemo } from "./CheckboxGroupDemo.tsx";
import { ChipBarDemo } from "./ChipBarDemo.tsx";
import { ChipDemo } from "./ChipDemo.tsx";
import { CodeBlockDemo } from "./CodeBlockDemo.tsx";
import { CollapsibleDemo } from "./CollapsibleDemo.tsx";
import { ColorPickerDemo } from "./ColorPickerDemo.tsx";
import { ComboboxDemo } from "./ComboboxDemo.tsx";
import { CommandPaletteDemo } from "./CommandPaletteDemo.tsx";
import { ConversationDemo } from "./ConversationDemo.tsx";
import { CopyButtonDemo } from "./CopyButtonDemo.tsx";
import { CountBadgeDemo } from "./CountBadgeDemo.tsx";
import { DatePickerDemo } from "./DatePickerDemo.tsx";
import { DateRangePickerDemo } from "./DateRangePickerDemo.tsx";
import { DateTimePickerDemo } from "./DateTimePickerDemo.tsx";
import { DescriptionListDemo } from "./DescriptionListDemo.tsx";
import { DialogDemo } from "./DialogDemo.tsx";
import { DiffViewDemo } from "./DiffViewDemo.tsx";
import { DividerDemo } from "./DividerDemo.tsx";
import { DrawerDemo } from "./DrawerDemo.tsx";
import { EmptyStateDemo } from "./EmptyStateDemo.tsx";
import { FieldsetDemo } from "./FieldsetDemo.tsx";
import { FileUploadDemo } from "./FileUploadDemo.tsx";
import { FormFieldDemo } from "./FormFieldDemo.tsx";
import { FormWizardDemo } from "./FormWizardDemo.tsx";
import { HoverCardDemo } from "./HoverCardDemo.tsx";
import { IconButtonDemo } from "./IconButtonDemo.tsx";
import { IconDemo } from "./IconDemo.tsx";
import { InputGroupDemo } from "./InputGroupDemo.tsx";
import { KbdDemo } from "./KbdDemo.tsx";
import { LightboxDemo } from "./LightboxDemo.tsx";
import { LinkDemo } from "./LinkDemo.tsx";
import { ListRowDemo } from "./ListRowDemo.tsx";
import { MediaCardDemo } from "./MediaCardDemo.tsx";
import { MenubarDemo } from "./MenubarDemo.tsx";
import { MenuDemo } from "./MenuDemo.tsx";
import { MessageDemo } from "./MessageDemo.tsx";
import { MeterDemo } from "./MeterDemo.tsx";
import { NativeSelectDemo } from "./NativeSelectDemo.tsx";
import { NumberFieldDemo } from "./NumberFieldDemo.tsx";
import { PaginationDemo } from "./PaginationDemo.tsx";
import { PinInputDemo } from "./PinInputDemo.tsx";
import { PopoverDemo } from "./PopoverDemo.tsx";
import { ProgressBarDemo } from "./ProgressBarDemo.tsx";
import { ProgressRingDemo } from "./ProgressRingDemo.tsx";
import { PromptInputDemo } from "./PromptInputDemo.tsx";
import { RadioGroupDemo } from "./RadioGroupDemo.tsx";
import { RatingDemo } from "./RatingDemo.tsx";
import { ReasoningDemo } from "./ReasoningDemo.tsx";
import { ScrollAreaDemo } from "./ScrollAreaDemo.tsx";
import { SearchFieldDemo } from "./SearchFieldDemo.tsx";
import { SectionHeaderDemo } from "./SectionHeaderDemo.tsx";
import { SegmentedControlDemo } from "./SegmentedControlDemo.tsx";
import { SelectDemo } from "./SelectDemo.tsx";
import { SidebarDemo } from "./SidebarDemo.tsx";
import { SkeletonDemo } from "./SkeletonDemo.tsx";
import { SliderDemo } from "./SliderDemo.tsx";
import { SortableListDemo } from "./SortableListDemo.tsx";
import { SourcesDemo } from "./SourcesDemo.tsx";
import { SparklineDemo } from "./SparklineDemo.tsx";
import { SpinnerDemo } from "./SpinnerDemo.tsx";
import { SplitButtonDemo } from "./SplitButtonDemo.tsx";
import { SplitterDemo } from "./SplitterDemo.tsx";
import { SpoilerDemo } from "./SpoilerDemo.tsx";
import { StackDemo } from "./StackDemo.tsx";
import { StatCardDemo } from "./StatCardDemo.tsx";
import { StatusDotDemo } from "./StatusDotDemo.tsx";
import { StepsDemo } from "./StepsDemo.tsx";
import { SwitchDemo } from "./SwitchDemo.tsx";
import { TableDemo } from "./TableDemo.tsx";
import { TabsDemo } from "./TabsDemo.tsx";
import { TagInputDemo } from "./TagInputDemo.tsx";
import { TextDemo } from "./TextDemo.tsx";
import { TextFieldDemo } from "./TextFieldDemo.tsx";
import { ThumbnailDemo } from "./ThumbnailDemo.tsx";
import { TimelineDemo } from "./TimelineDemo.tsx";
import { TimePickerDemo } from "./TimePickerDemo.tsx";
import { ToastDemo } from "./ToastDemo.tsx";
import { ToastQueueDemo } from "./ToastQueueDemo.tsx";
import { ToggleGroupDemo } from "./ToggleGroupDemo.tsx";
import { ToolbarDemo } from "./ToolbarDemo.tsx";
import { ToolCallDemo } from "./ToolCallDemo.tsx";
import { TooltipDemo } from "./TooltipDemo.tsx";
import { TourDemo } from "./TourDemo.tsx";
import { TrackerDemo } from "./TrackerDemo.tsx";
import { TreeViewDemo } from "./TreeViewDemo.tsx";

// Sorted, one to a line: the order is nobody's, since each name is a page of its own.
const DEMOS = {
  // keep-sorted start by_regex=['^\s*"?([\w-]+)']
  a2ui: A2uiDemo,
  accordion: AccordionDemo,
  "agent-approval": AgentApprovalDemo,
  "alert-dialog": AlertDialogDemo,
  "app-shell": AppShellDemo,
  "aspect-ratio": AspectRatioDemo,
  avatar: AvatarDemo,
  "avatar-stack": AvatarStackDemo,
  badge: BadgeDemo,
  banner: BannerDemo,
  "bar-list": BarListDemo,
  breadcrumb: BreadcrumbDemo,
  button: ButtonDemo,
  "button-group": ButtonGroupDemo,
  calendar: CalendarDemo,
  card: CardDemo,
  carousel: CarouselDemo,
  chart: ChartDemo,
  checkbox: CheckboxDemo,
  "checkbox-group": CheckboxGroupDemo,
  chip: ChipDemo,
  "chip-bar": ChipBarDemo,
  "code-block": CodeBlockDemo,
  collapsible: CollapsibleDemo,
  "color-picker": ColorPickerDemo,
  combobox: ComboboxDemo,
  "command-palette": CommandPaletteDemo,
  conversation: ConversationDemo,
  "copy-button": CopyButtonDemo,
  "count-badge": CountBadgeDemo,
  "date-picker": DatePickerDemo,
  "date-range-picker": DateRangePickerDemo,
  "date-time-picker": DateTimePickerDemo,
  "description-list": DescriptionListDemo,
  dialog: DialogDemo,
  "diff-view": DiffViewDemo,
  divider: DividerDemo,
  drawer: DrawerDemo,
  "empty-state": EmptyStateDemo,
  fieldset: FieldsetDemo,
  "file-upload": FileUploadDemo,
  "form-field": FormFieldDemo,
  "form-wizard": FormWizardDemo,
  "hover-card": HoverCardDemo,
  icon: IconDemo,
  "icon-button": IconButtonDemo,
  "input-group": InputGroupDemo,
  kbd: KbdDemo,
  lightbox: LightboxDemo,
  link: LinkDemo,
  "list-row": ListRowDemo,
  "media-card": MediaCardDemo,
  menu: MenuDemo,
  menubar: MenubarDemo,
  message: MessageDemo,
  meter: MeterDemo,
  "native-select": NativeSelectDemo,
  "number-field": NumberFieldDemo,
  pagination: PaginationDemo,
  "pin-input": PinInputDemo,
  popover: PopoverDemo,
  "progress-bar": ProgressBarDemo,
  "progress-ring": ProgressRingDemo,
  "prompt-input": PromptInputDemo,
  "radio-group": RadioGroupDemo,
  rating: RatingDemo,
  reasoning: ReasoningDemo,
  "scroll-area": ScrollAreaDemo,
  "search-field": SearchFieldDemo,
  "section-header": SectionHeaderDemo,
  "segmented-control": SegmentedControlDemo,
  select: SelectDemo,
  sidebar: SidebarDemo,
  skeleton: SkeletonDemo,
  slider: SliderDemo,
  "sortable-list": SortableListDemo,
  sources: SourcesDemo,
  sparkline: SparklineDemo,
  spinner: SpinnerDemo,
  "split-button": SplitButtonDemo,
  splitter: SplitterDemo,
  spoiler: SpoilerDemo,
  stack: StackDemo,
  "stat-card": StatCardDemo,
  "status-dot": StatusDotDemo,
  steps: StepsDemo,
  switch: SwitchDemo,
  table: TableDemo,
  tabs: TabsDemo,
  "tag-input": TagInputDemo,
  text: TextDemo,
  "text-field": TextFieldDemo,
  thumbnail: ThumbnailDemo,
  "time-picker": TimePickerDemo,
  timeline: TimelineDemo,
  toast: ToastDemo,
  "toast-queue": ToastQueueDemo,
  "toggle-group": ToggleGroupDemo,
  "tool-call": ToolCallDemo,
  toolbar: ToolbarDemo,
  tooltip: TooltipDemo,
  tour: TourDemo,
  tracker: TrackerDemo,
  "tree-view": TreeViewDemo,
  // keep-sorted end
} as const;

export type DemoName = keyof typeof DEMOS;
export const DEMO_NAMES = Object.keys(DEMOS) as DemoName[];

export function Demo({ name }: { name: DemoName }) {
  const Example = DEMOS[name];
  return <Example />;
}
