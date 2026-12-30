import type { AccordionBaseProps, AccordionItemBase } from "../accordion.ts";
import type { AgentApprovalBaseProps } from "../agent-approval.ts";
import type { AlertDialogBaseProps } from "../alert-dialog.ts";
import type { AppShellBaseProps, AppShellSizeClass } from "../app-shell.ts";
import type { AspectRatioBaseProps } from "../aspect-ratio.ts";
import type { AvatarStackBaseProps } from "../avatar-stack.ts";
import type { AvatarBaseProps } from "../avatar.ts";
import type { BadgeBaseProps } from "../badge.ts";
import type { BannerBaseProps } from "../banner.ts";
import type { BarListBaseProps } from "../bar-list.ts";
// The props of every web component as a screen passes them, whatever the framework: the
// shared props of ui-core, and the slots and callbacks each library adds to them. `N` is what
// the framework draws, such as React's ReactNode or Solid's Element. A preview names a
// component by its key here, and a renderer proves that its library takes these props. `N`
// appears only as a prop of the component itself, never inside a list item or an object: see
// model.ts.
import type { BreadcrumbBaseProps } from "../breadcrumb.ts";
import type { ButtonGroupBaseProps } from "../button-group.ts";
import type { ButtonBaseProps, IconButtonBaseProps } from "../button.ts";
import type { CalendarBaseProps } from "../calendar.ts";
import type { CardBaseProps } from "../card.ts";
import type { CarouselBaseProps } from "../carousel.ts";
import type { ChartBaseProps } from "../chart.ts";
import type { CheckboxGroupBaseProps } from "../checkbox-group.ts";
import type { CheckboxBaseProps } from "../checkbox.ts";
import type { ChipBarBaseProps } from "../chip-bar.ts";
import type { ChipBaseProps } from "../chip.ts";
import type { CodeBlockBaseProps } from "../code-block.ts";
import type { CollapsibleBaseProps } from "../collapsible.ts";
import type { ColorPickerBaseProps } from "../color-picker.ts";
import type { ComboboxBaseProps } from "../combobox.ts";
import type { CommandPaletteBaseProps } from "../command-palette.ts";
import type { ConversationBaseProps } from "../conversation.ts";
import type { CopyButtonBaseProps } from "../copy-button.ts";
import type { CountBadgeBaseProps } from "../count-badge.ts";
import type { DatePickerBaseProps, IsoDate } from "../date-picker.ts";
import type { DateRange, DateRangePickerBaseProps } from "../date-range-picker.ts";
import type { DateTimePickerBaseProps } from "../date-time-picker.ts";
import type { ComponentDefaults } from "../defaults.ts";
import type { DescriptionListBaseProps } from "../description-list.ts";
import type { DialogBaseProps } from "../dialog.ts";
import type { DiffViewBaseProps } from "../diff-view.ts";
import type { DrawerBaseProps } from "../drawer.ts";
import type { EmptyStateBaseProps } from "../empty-state.ts";
import type { FieldsetBaseProps } from "../fieldset.ts";
import type { FileUploadBaseProps, UploadFile } from "../file-upload.ts";
import type { FormFieldBaseProps } from "../form-field.ts";
import type { FormWizardBaseProps } from "../form-wizard.ts";
import type { HoverCardBaseProps } from "../hover-card.ts";
import type { IconBaseProps } from "../icon.ts";
import type { InputGroupBaseProps } from "../input-group.ts";
import type { KbdBaseProps } from "../kbd.ts";
import type { ComponentLabels } from "../labels.ts";
import type { LightboxBaseProps } from "../lightbox.ts";
import type { LinkBaseProps } from "../link.ts";
import type { ListRowBaseProps } from "../list-row.ts";
import type { MediaCardBaseProps } from "../media-card.ts";
import type { MenuBaseProps } from "../menu.ts";
import type { MenubarBaseProps } from "../menubar.ts";
import type { MessageBaseProps, MessageFeedback } from "../message.ts";
import type { MeterBaseProps } from "../meter.ts";
import type { NativeSelectBaseProps } from "../native-select.ts";
import type { NumberFieldBaseProps } from "../number-field.ts";
import type { OverlayContainerTarget } from "../overlay-container.ts";
import type { PaginationBaseProps } from "../pagination.ts";
import type { PinInputBaseProps } from "../pin-input.ts";
import type { PopoverBaseProps } from "../popover.ts";
import type { ProgressBarBaseProps } from "../progress-bar.ts";
import type { ProgressRingBaseProps } from "../progress-ring.ts";
import type { PromptInputBaseProps } from "../prompt-input.ts";
import type { RadioGroupBaseProps } from "../radio-group.ts";
import type { RatingBaseProps } from "../rating.ts";
import type { ReasoningBaseProps } from "../reasoning.ts";
import type { RootAttributes } from "../root.ts";
import type { ScrollAreaBaseProps } from "../scroll-area.ts";
import type { SectionHeaderBaseProps } from "../section-header.ts";
import type { SegmentedControlBaseProps } from "../segmented-control.ts";
import type { SelectBaseProps } from "../select.ts";
import type { SidebarBaseProps } from "../sidebar.ts";
import type { SkeletonBaseProps } from "../skeleton.ts";
import type { SliderBaseProps } from "../slider.ts";
import type { SortableListBaseProps } from "../sortable-list.ts";
import type { SourcesBaseProps } from "../sources.ts";
import type { SparklineBaseProps } from "../sparkline.ts";
import type { SpinnerBaseProps } from "../spinner.ts";
import type { SplitButtonBaseProps } from "../split-button.ts";
import type { SplitterBaseProps } from "../splitter.ts";
import type { SpoilerBaseProps } from "../spoiler.ts";
import type { StackBaseProps } from "../stack.ts";
import type { StatCardBaseProps } from "../stat-card.ts";
import type { StatusDotBaseProps } from "../status-dot.ts";
import type { StepsBaseProps } from "../steps.ts";
import type { SwitchBaseProps } from "../switch.ts";
import type { TableBaseProps, TableCell, TableCellEdit, TableFilter, TableSort } from "../table.ts";
import type { TabsBaseProps } from "../tabs.ts";
import type { TagInputBaseProps } from "../tag-input.ts";
import type { SearchFieldBaseProps, TextFieldBaseProps } from "../text-field.ts";
import type { TextBaseProps } from "../text.ts";
import type { ThumbnailBaseProps } from "../thumbnail.ts";
import type { IsoTime, TimePickerBaseProps } from "../time-picker.ts";
import type { TimelineBaseProps } from "../timeline.ts";
import type { QueuedToast, ToastQueueBaseProps } from "../toast-queue.ts";
import type { ToastBaseProps } from "../toast.ts";
import type { ToggleGroupBaseProps } from "../toggle-group.ts";
import type { ToolCallBaseProps } from "../tool-call.ts";
import type { ToolbarBaseProps } from "../toolbar.ts";
import type { TooltipBaseProps } from "../tooltip.ts";
import type { TourBaseProps } from "../tour.ts";
import type { TrackerBaseProps } from "../tracker.ts";
import type { TreeViewBaseProps } from "../tree-view.ts";

/** A small action drawn as a link or a button, such as a banner's "Try again". */
type Action = { label: string; onPress: () => void };

/**
 * The props that an `onChange` controls: a component has at most one of them, and its
 * `onChange` gives that prop's next value. A Vue or Svelte library names its model the same
 * (`defineModel("checked")`, `checked = $bindable()`), so a renderer can pair the two.
 */
export type Controlled = "value" | "checked" | "expanded";

/** A prop that draws a node for a place in a long list, where the framework takes a function. */
type RenderAt<N> = (index: number) => N;
/** A prop that draws a node for a cell of a table. */
type RenderCell<N> = (cell: TableCell) => N;

interface Own<N, At, AtCell> {
  // keep-sorted start block=yes
  Accordion: AccordionBaseProps & {
    items: readonly (AccordionItemBase & { content: string })[];
    onChange: (expanded: string[]) => void;
  };
  AgentApproval: AgentApprovalBaseProps & {
    onApprove?: () => void;
    onReject?: () => void;
    onEdit?: () => void;
  };
  AlertDialog: AlertDialogBaseProps & {
    onConfirm?: () => void;
    onCancel?: () => void;
    onOpenChange?: (open: boolean) => void;
  };
  AppShell: AppShellBaseProps & {
    topBar?: N;
    sidebar?: N;
    navigationRail?: N;
    tabBar?: N;
    drawer?: N;
    children: N;
    onDrawerOpenChange?: (open: boolean) => void;
    onSizeClassChange?: (sizeClass: AppShellSizeClass) => void;
  };
  AspectRatio: AspectRatioBaseProps & { children: N };
  Avatar: AvatarBaseProps;
  AvatarStack: AvatarStackBaseProps;
  Badge: BadgeBaseProps & { children: N };
  Banner: BannerBaseProps & { action?: Action; onDismiss?: () => void; children: N };
  BarList: BarListBaseProps & { onSelect?: (id: string) => void };
  Breadcrumb: BreadcrumbBaseProps;
  Button: ButtonBaseProps & Focus & { onPress?: () => void; children?: N };
  ButtonGroup: ButtonGroupBaseProps & { children?: N };
  Calendar: CalendarBaseProps & { onChange?: (value: IsoDate) => void };
  Card: CardBaseProps & {
    actions?: N;
    media?: N;
    onPress?: () => void;
    class?: string;
    children?: N;
  };
  Carousel: CarouselBaseProps<string> & { onIndexChange?: (index: number) => void };
  Chart: ChartBaseProps;
  Checkbox: CheckboxBaseProps & Focus & { onChange?: (checked: boolean) => void };
  CheckboxGroup: CheckboxGroupBaseProps & { onValuesChange?: (values: string[]) => void };
  Chip: ChipBaseProps & { onPress?: () => void };
  ChipBar: ChipBarBaseProps & { children: N };
  CodeBlock: CodeBlockBaseProps & { onCopy?: (value: string) => void };
  Collapsible: CollapsibleBaseProps & { children?: N; onOpenChange?: (open: boolean) => void };
  ColorPicker: ColorPickerBaseProps & {
    onChange?: (value: string) => void;
    onCommit?: (value: string) => void;
  };
  Combobox: ComboboxBaseProps & {
    onChange?: (value: string) => void;
    onValuesChange?: (values: string[]) => void;
    onClear?: () => void;
    onQueryChange?: (query: string) => void;
    onCreate?: (name: string) => void;
  };
  CommandPalette: CommandPaletteBaseProps & {
    onOpenChange?: (open: boolean) => void;
    onSelect?: (id: string) => void;
    onQueryChange?: (query: string) => void;
  };
  Conversation: ConversationBaseProps & {
    children?: N;
    renderItem?: At;
    onJumpToLatest?: () => void;
    onAtBottomChange?: (atBottom: boolean) => void;
  };
  CopyButton: CopyButtonBaseProps & { onCopy?: (value: string) => void };
  CountBadge: CountBadgeBaseProps & { children?: N };
  DatePicker: DatePickerBaseProps & {
    onChange: (value: IsoDate) => void;
    onClear?: () => void;
  };
  DateRangePicker: DateRangePickerBaseProps & {
    onChange: (value: DateRange) => void;
    onClear?: () => void;
  };
  DateTimePicker: DateTimePickerBaseProps & {
    onValueChange?: (value: string) => void;
    onClear?: () => void;
  };
  DescriptionList: DescriptionListBaseProps;
  Dialog: DialogBaseProps & { onClose: () => void; actions?: N; children?: N };
  DiffView: DiffViewBaseProps;
  Divider: Record<never, never>;
  Drawer: DrawerBaseProps & { onClose: () => void; actions?: N; children?: N };
  EmptyState: EmptyStateBaseProps & { action?: N };
  Fieldset: FieldsetBaseProps & { children?: N };
  FileUpload: FileUploadBaseProps & { onFilesChange?: (files: UploadFile[]) => void };
  FormField: FormFieldBaseProps & { children?: N };
  FormWizard: FormWizardBaseProps & {
    children?: N;
    onStepChange?: (step: number) => void;
    onComplete?: () => void;
  };
  HoverCard: HoverCardBaseProps & {
    trigger: N;
    children: N;
    onOpenChange?: (open: boolean) => void;
  };
  Icon: IconBaseProps & { class?: string };
  IconButton: IconButtonBaseProps & Focus & { onPress?: () => void };
  InputGroup: InputGroupBaseProps & { children?: N };
  Kbd: KbdBaseProps;
  Lightbox: LightboxBaseProps & {
    onIndexChange?: (index: number) => void;
    onOpenChange?: (open: boolean) => void;
  };
  Link: LinkBaseProps & Focus & { onPress?: () => void; children: N };
  ListRow: ListRowBaseProps & { leading?: N; trailing?: N; onPress?: () => void };
  MediaCard: MediaCardBaseProps & { leading?: N; action?: N; onPress?: () => void };
  Menu: MenuBaseProps & { trigger: N };
  Menubar: MenubarBaseProps & { onSelect?: (id: string) => void };
  Message: MessageBaseProps & {
    children?: N;
    onBranchChange?: (index: number) => void;
    onLinkPress?: (href: string) => void;
    onCopy?: () => void;
    onRegenerate?: () => void;
    onFeedback?: (value: MessageFeedback) => void;
  };
  Meter: MeterBaseProps;
  NativeSelect: NativeSelectBaseProps & { onChange?: (value: string) => void };
  NumberField: NumberFieldBaseProps & {
    onChange?: (value: number | null) => void;
    onCommit?: (value: number | null) => void;
  };
  Pagination: PaginationBaseProps & { onChange?: (value: number) => void };
  PinInput: PinInputBaseProps & {
    onChange?: (value: string) => void;
    onComplete?: (value: string) => void;
  };
  Popover: PopoverBaseProps & { trigger: N; onOpenChange?: (open: boolean) => void; children?: N };
  ProgressBar: ProgressBarBaseProps;
  ProgressRing: ProgressRingBaseProps;
  PromptInput: PromptInputBaseProps & {
    onChange?: (value: string) => void;
    onSubmit?: (value: string) => void;
    onStop?: () => void;
    onModelChange?: (model: string) => void;
    onAttach?: () => void;
    onRemoveAttachment?: (id: string) => void;
    onTrigger?: (trigger: string, query: string) => void;
  };
  RadioGroup: RadioGroupBaseProps & { onChange?: (value: string) => void };
  Rating: RatingBaseProps & { onChange?: (value: number) => void };
  Reasoning: ReasoningBaseProps & { onOpenChange?: (open: boolean) => void };
  ScrollArea: ScrollAreaBaseProps & { children: N };
  SearchField: SearchFieldBaseProps &
    Focus & {
      onChange?: (value: string) => void;
      onSubmit?: (value: string) => void;
    };
  SectionHeader: SectionHeaderBaseProps & { action?: Action };
  SegmentedControl: SegmentedControlBaseProps<string> & { onChange?: (value: string) => void };
  Select: SelectBaseProps & {
    onChange?: (value: string) => void;
    onValuesChange?: (values: string[]) => void;
    onClear?: () => void;
  };
  Sidebar: SidebarBaseProps & { onChange: (value: string) => void; header?: N; footer?: N };
  Skeleton: SkeletonBaseProps;
  Slider: SliderBaseProps & {
    onChange?: (value: number) => void;
    onValuesChange?: (values: [number, number]) => void;
    onChangeEnd?: (value: number) => void;
    onValuesChangeEnd?: (values: [number, number]) => void;
  };
  SortableList: SortableListBaseProps & { onReorder?: (ids: string[]) => void };
  Sources: SourcesBaseProps & { onSelect?: (id: string) => void };
  Sparkline: SparklineBaseProps;
  Spinner: SpinnerBaseProps;
  SplitButton: SplitButtonBaseProps & {
    onPress?: () => void;
    onSelect?: (id: string) => void;
  };
  Splitter: SplitterBaseProps<string> & { onSizesChange?: (sizes: number[]) => void };
  Spoiler: SpoilerBaseProps & { children: N; onExpandedChange?: (expanded: boolean) => void };
  Stack: StackBaseProps & { children: N };
  StatCard: StatCardBaseProps;
  StatusDot: StatusDotBaseProps;
  Steps: StepsBaseProps & { onChange?: (value: string) => void };
  Switch: SwitchBaseProps & Focus & { onChange?: (checked: boolean) => void };
  Table: TableBaseProps & {
    renderCell?: AtCell;
    onRowPress?: (id: string) => void;
    onSortChange?: (sort: TableSort) => void;
    onSelectedRowsChange?: (ids: string[]) => void;
    onPageChange?: (page: number) => void;
    onExpandedRowsChange?: (ids: string[]) => void;
    onFiltersChange?: (filters: TableFilter[]) => void;
    onHiddenColumnsChange?: (keys: string[]) => void;
    onColumnOrderChange?: (keys: string[]) => void;
    onCellEdit?: (edit: TableCellEdit) => void;
  };
  Tabs: TabsBaseProps<string> & { onChange?: (value: string) => void };
  TagInput: TagInputBaseProps & { onValuesChange?: (values: string[]) => void };
  Text: TextBaseProps & { as?: keyof HTMLElementTagNameMap; class?: string; children: N };
  TextField: TextFieldBaseProps &
    Focus & {
      onChange?: (value: string) => void;
      leading?: N;
      trailing?: N;
    };
  Thumbnail: ThumbnailBaseProps;
  TimePicker: TimePickerBaseProps & {
    onChange?: (value: IsoTime) => void;
    onClear?: () => void;
  };
  Timeline: TimelineBaseProps;
  Toast: ToastBaseProps & { onClose: () => void };
  // The data's toasts have no action: an action's handler would be a function in the state.
  ToastQueue: Omit<ToastQueueBaseProps, "toasts"> & {
    toasts: readonly Omit<QueuedToast, "action">[];
    onClose: (id: QueuedToast["id"]) => void;
  };
  ToggleGroup: ToggleGroupBaseProps & { onValuesChange?: (values: string[]) => void };
  ToolCall: ToolCallBaseProps & { onOpenChange?: (open: boolean) => void };
  Toolbar: ToolbarBaseProps & { children: N };
  Tooltip: TooltipBaseProps & { children: N };
  Tour: TourBaseProps & {
    onStepChange?: (step: number) => void;
    onOpenChange?: (open: boolean) => void;
    onComplete?: () => void;
  };
  Tracker: TrackerBaseProps;
  TreeView: TreeViewBaseProps & {
    onExpandedChange?: (ids: string[]) => void;
    onSelectedChange?: (ids: string[]) => void;
  };
  // keep-sorted end
}

/**
 * When the element the component is focused through, its native button or input, takes and
 * loses the focus. A library passes its framework's event; the data reads none.
 */
type Focus = { onFocus?: () => void; onBlur?: () => void };

/**
 * What an app puts on a component's root element, beside its root part: a class (React's
 * `className`), an `id`, and `data-*` attributes.
 */
type Root = { class?: string } & RootAttributes;

/**
 * `At` is what a prop that draws a node for a place takes, such as `renderItem`, in a framework
 * where that is no function that returns a node: a scoped slot in Vue, a snippet in Svelte.
 * `AtCell` is the same for `renderCell`, which takes a cell.
 */
export type Components<N, At = RenderAt<N>, AtCell = RenderCell<N>> = {
  [K in keyof Own<N, At, AtCell>]: Own<N, At, AtCell>[K] & Root;
} & {
  /** What the components inside take for an option the screen leaves out. */
  Defaults: { value: ComponentDefaults; children: N };
  /** The names the components inside give their own parts, in place of the English ones. */
  Labels: {
    locale?: string;
    applyDirection?: boolean;
    value?: Partial<ComponentLabels>;
    children: N;
  };
  /** Where the overlays of the components inside are drawn. */
  OverlayContainer: { container: OverlayContainerTarget; children: N };
};

export type ComponentName = keyof Components<unknown>;

// What stands for a node below: no other prop's type matches it.
declare const NODE: unique symbol;
type NodeMark = { readonly [NODE]: true };

/** The props of component `N` that take a node, short of its children. */
export type NodeProp<N extends ComponentName> = {
  [K in keyof Components<NodeMark>[N]]-?: K extends "children"
    ? never
    : [NonNullable<Components<NodeMark>[N][K]>] extends [NodeMark]
      ? K
      : never;
}[keyof Components<NodeMark>[N]];

/**
 * The props that take a node, short of the children, of each component that has any. A
 * renderer that hands a component a node in a form of its own, such as a Svelte snippet or a Vue
 * slot, tells such a prop by its name and not by its value, since the prop may hold text, or
 * text that follows the state, as well as a node.
 */
export const NODE_PROPS = {
  // keep-sorted start
  AppShell: ["drawer", "navigationRail", "sidebar", "tabBar", "topBar"],
  Card: ["actions", "media"],
  Dialog: ["actions"],
  Drawer: ["actions"],
  EmptyState: ["action"],
  HoverCard: ["trigger"],
  ListRow: ["leading", "trailing"],
  MediaCard: ["leading", "action"],
  Menu: ["trigger"],
  Popover: ["trigger"],
  Sidebar: ["header", "footer"],
  TextField: ["leading", "trailing"],
  // keep-sorted end
} as const satisfies {
  readonly [
    N in ComponentName as [NodeProp<N>] extends [never] ? never : N
  ]: readonly NodeProp<N>[];
};

// `satisfies` checks that every component with a node prop is listed and that each name listed
// is a node prop; this names each component whose list misses one, with the props it misses.
type Missed<N extends keyof typeof NODE_PROPS> = Exclude<
  NodeProp<N>,
  (typeof NODE_PROPS)[N][number]
>;
({}) satisfies {
  [N in keyof typeof NODE_PROPS as [Missed<N>] extends [never] ? never : N]: Missed<N>;
};

/**
 * The props of component `N` that a library component lacks, given the names of the props it
 * takes, or `never` when it takes them all. A renderer requires `never` for every component: a
 * props type admits more than it names, so its library could otherwise lack a prop the data
 * passes, which would then be dropped without a word.
 */
export type Lacking<N extends ComponentName, Taken extends PropertyKey> = Exclude<
  keyof Components<unknown>[N],
  Taken
>;
