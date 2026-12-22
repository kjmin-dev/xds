// The views of the catalogs' components, a file each: a pull request that adds a component adds
// its file and a line here, so two of them do not meet. A component of a catalog with no view
// does not compile.

import type { CoreComponent, PointerComponent } from "../generated/catalogs.ts";
import { view as Accordion } from "./Accordion.tsx";
import { view as AgentApproval } from "./AgentApproval.tsx";
import { view as AlertDialog } from "./AlertDialog.tsx";
import { view as AspectRatio } from "./AspectRatio.tsx";
import { view as Avatar } from "./Avatar.tsx";
import { view as AvatarStack } from "./AvatarStack.tsx";
import { view as Badge } from "./Badge.tsx";
import { view as Banner } from "./Banner.tsx";
import { view as BarList } from "./BarList.tsx";
import { view as Button } from "./Button.tsx";
import { view as ButtonGroup } from "./ButtonGroup.tsx";
import { view as Calendar } from "./Calendar.tsx";
import { view as Card } from "./Card.tsx";
import { view as Carousel } from "./Carousel.tsx";
import { view as Chart } from "./Chart.tsx";
import { view as Checkbox } from "./Checkbox.tsx";
import { view as CheckboxGroup } from "./CheckboxGroup.tsx";
import { view as Chip } from "./Chip.tsx";
import { view as ChipBar } from "./ChipBar.tsx";
import { view as CodeBlock } from "./CodeBlock.tsx";
import { view as Collapsible } from "./Collapsible.tsx";
import { view as ColorPicker } from "./ColorPicker.tsx";
import { view as Combobox } from "./Combobox.tsx";
import { view as CommandPalette } from "./CommandPalette.tsx";
import { view as Conversation } from "./Conversation.tsx";
import { view as CopyButton } from "./CopyButton.tsx";
import { view as CountBadge } from "./CountBadge.tsx";
import { view as DatePicker } from "./DatePicker.tsx";
import { view as DateRangePicker } from "./DateRangePicker.tsx";
import { view as DateTimePicker } from "./DateTimePicker.tsx";
import { view as DescriptionList } from "./DescriptionList.tsx";
import { view as Dialog } from "./Dialog.tsx";
import { view as DiffView } from "./DiffView.tsx";
import { view as Divider } from "./Divider.tsx";
import { view as Drawer } from "./Drawer.tsx";
import { view as EmptyState } from "./EmptyState.tsx";
import { view as Fieldset } from "./Fieldset.tsx";
import { view as FormField } from "./FormField.tsx";
import { view as FormWizard } from "./FormWizard.tsx";
import type { Views } from "./helpers.tsx";
import { view as HoverCard } from "./HoverCard.tsx";
import { view as Icon } from "./Icon.tsx";
import { view as IconButton } from "./IconButton.tsx";
import { view as InputGroup } from "./InputGroup.tsx";
import { view as Kbd } from "./Kbd.tsx";
import { view as Lightbox } from "./Lightbox.tsx";
import { view as Link } from "./Link.tsx";
import { view as ListRow } from "./ListRow.tsx";
import { view as MediaCard } from "./MediaCard.tsx";
import { view as Menu } from "./Menu.tsx";
import { view as Message } from "./Message.tsx";
import { view as Meter } from "./Meter.tsx";
import { view as NativeSelect } from "./NativeSelect.tsx";
import { view as NumberField } from "./NumberField.tsx";
import { view as Pagination } from "./Pagination.tsx";
import { view as PinInput } from "./PinInput.tsx";
import { view as Popover } from "./Popover.tsx";
import { view as ProgressBar } from "./ProgressBar.tsx";
import { view as ProgressRing } from "./ProgressRing.tsx";
import { view as PromptInput } from "./PromptInput.tsx";
import { view as RadioGroup } from "./RadioGroup.tsx";
import { view as Rating } from "./Rating.tsx";
import { view as Reasoning } from "./Reasoning.tsx";
import { view as ScrollArea } from "./ScrollArea.tsx";
import { view as SearchField } from "./SearchField.tsx";
import { view as SectionHeader } from "./SectionHeader.tsx";
import { view as SegmentedControl } from "./SegmentedControl.tsx";
import { view as Select } from "./Select.tsx";
import { view as Slider } from "./Slider.tsx";
import { view as SortableList } from "./SortableList.tsx";
import { view as Sources } from "./Sources.tsx";
import { view as Sparkline } from "./Sparkline.tsx";
import { view as Spinner } from "./Spinner.tsx";
import { view as SplitButton } from "./SplitButton.tsx";
import { view as Spoiler } from "./Spoiler.tsx";
import { view as Stack } from "./Stack.tsx";
import { view as StatCard } from "./StatCard.tsx";
import { view as StatusDot } from "./StatusDot.tsx";
import { view as Steps } from "./Steps.tsx";
import { view as Switch } from "./Switch.tsx";
import { view as Table } from "./Table.tsx";
import { view as Tabs } from "./Tabs.tsx";
import { view as TagInput } from "./TagInput.tsx";
import { view as Text } from "./Text.tsx";
import { view as TextField } from "./TextField.tsx";
import { view as Thumbnail } from "./Thumbnail.tsx";
import { view as Timeline } from "./Timeline.tsx";
import { view as TimePicker } from "./TimePicker.tsx";
import { view as ToggleGroup } from "./ToggleGroup.tsx";
import { view as Toolbar } from "./Toolbar.tsx";
import { view as ToolCall } from "./ToolCall.tsx";
import { view as Tooltip } from "./Tooltip.tsx";
import { view as Tour } from "./Tour.tsx";
import { view as Tracker } from "./Tracker.tsx";
import { view as TreeView } from "./TreeView.tsx";

/** The components every xds client has. */
export const CORE_VIEWS: Views<CoreComponent> = {
  // keep-sorted start
  Accordion,
  AgentApproval,
  AlertDialog,
  AspectRatio,
  Avatar,
  AvatarStack,
  Badge,
  Banner,
  BarList,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  Chart,
  Checkbox,
  CheckboxGroup,
  Chip,
  ChipBar,
  CodeBlock,
  Collapsible,
  ColorPicker,
  Combobox,
  Conversation,
  CopyButton,
  CountBadge,
  DatePicker,
  DateRangePicker,
  DateTimePicker,
  DescriptionList,
  Dialog,
  DiffView,
  Divider,
  EmptyState,
  Fieldset,
  FormField,
  FormWizard,
  Icon,
  IconButton,
  InputGroup,
  Lightbox,
  Link,
  ListRow,
  MediaCard,
  Menu,
  Message,
  Meter,
  NativeSelect,
  NumberField,
  Pagination,
  PinInput,
  Popover,
  ProgressBar,
  ProgressRing,
  PromptInput,
  RadioGroup,
  Rating,
  Reasoning,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Select,
  Slider,
  SortableList,
  Sources,
  Sparkline,
  Spinner,
  SplitButton,
  Spoiler,
  Stack,
  StatCard,
  StatusDot,
  Steps,
  Switch,
  Table,
  Tabs,
  TagInput,
  Text,
  TextField,
  Thumbnail,
  TimePicker,
  Timeline,
  ToggleGroup,
  ToolCall,
  Tour,
  Tracker,
  // keep-sorted end
};

/** The components only clients with a pointer have. */
export const POINTER_VIEWS: Views<PointerComponent> = {
  // keep-sorted start
  CommandPalette,
  Drawer,
  HoverCard,
  Kbd,
  ScrollArea,
  Toolbar,
  Tooltip,
  TreeView,
  // keep-sorted end
};
