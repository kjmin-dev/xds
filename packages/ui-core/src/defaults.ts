import type { AgentApprovalTone } from "./agent-approval.ts";
import type { AlertDialogTone } from "./alert-dialog.ts";
import type { AspectRatioValue } from "./aspect-ratio.ts";
import type { AvatarSize } from "./avatar.ts";
import type { BadgeToneStyle } from "./badge.ts";
import type { BannerToneStyle } from "./banner.ts";
import type { BarListSize, BarListTone } from "./bar-list.ts";
import type { ButtonVariantStyle, ControlSize } from "./button.ts";
import type { CardVariantStyle } from "./card.ts";
import type { ChartVariant } from "./chart.ts";
import type { ChipVariantStyle } from "./chip.ts";
import type { CopyButtonSize, CopyButtonVariant } from "./copy-button.ts";
import type { DateTimePickerSize } from "./date-time-picker.ts";
import type { DescriptionListLayout } from "./description-list.ts";
import type { DiffViewLayout } from "./diff-view.ts";
import type { IconSize } from "./icon.ts";
import type { MediaCardLayout } from "./media-card.ts";
import type { MeterTone } from "./meter.ts";
import type { NativeSelectSize } from "./native-select.ts";
import type { ProgressRingSize } from "./progress-ring.ts";
import type { RatingSize } from "./rating.ts";
import type { SkeletonShape } from "./skeleton.ts";
import type { SourcesVariant } from "./sources.ts";
import type { SparklineTone, SparklineVariant } from "./sparkline.ts";
import type { SpinnerSize } from "./spinner.ts";
import type { SplitButtonSize, SplitButtonVariant } from "./split-button.ts";
import type { StackLayout } from "./stack.ts";
import type { StatusDotSize, StatusDotTone } from "./status-dot.ts";
import type { TagInputSize } from "./tag-input.ts";
import type { TextTone, TextVariantStyle } from "./text.ts";
import type { ThumbnailRatio } from "./thumbnail.ts";
import type { ToastTone } from "./toast.ts";
import type { TooltipVariantStyle } from "./tooltip.ts";
import type { TrackerSize } from "./tracker.ts";

/**
 * The options an app may give a component's default for, by component: each one the component
 * contract lists as a set of values (a variant, a size, a tone, a shape, a ratio or a layout).
 * `defaults.test.ts` holds this to design/components.json.
 */
export const DEFAULT_OPTIONS = {
  AgentApproval: ["tone"],
  AlertDialog: ["tone"],
  AspectRatio: ["ratio"],
  Avatar: ["size"],
  AvatarStack: ["size"],
  Badge: ["tone"],
  Banner: ["tone"],
  BarList: ["size", "tone"],
  Button: ["variant", "size"],
  Card: ["variant"],
  Chart: ["variant"],
  Chip: ["variant"],
  CopyButton: ["variant", "size"],
  DateTimePicker: ["size"],
  DescriptionList: ["layout"],
  DiffView: ["layout"],
  Icon: ["size"],
  IconButton: ["variant", "size"],
  MediaCard: ["layout"],
  Meter: ["tone"],
  NativeSelect: ["size"],
  ProgressRing: ["size"],
  Rating: ["size"],
  Skeleton: ["shape"],
  Sources: ["variant"],
  Sparkline: ["variant", "tone"],
  Spinner: ["size"],
  SplitButton: ["variant", "size"],
  Stack: ["layout"],
  StatusDot: ["size", "tone"],
  Steps: ["layout"],
  TagInput: ["size"],
  Text: ["variant", "tone"],
  Thumbnail: ["ratio"],
  Toast: ["tone"],
  ToggleGroup: ["size"],
  Tooltip: ["variant"],
  Tracker: ["size"],
} as const;

/**
 * Layer 6 of the library's customization: what each component takes when the app passes
 * nothing for an option. A library's `Defaults` provider holds one; a provider inside another
 * takes the outer one's defaults and replaces those it names, option by option.
 */
export type ComponentDefaults = {
  AgentApproval?: { tone?: AgentApprovalTone };
  AlertDialog?: { tone?: AlertDialogTone };
  AspectRatio?: { ratio?: AspectRatioValue };
  Avatar?: { size?: AvatarSize };
  AvatarStack?: { size?: AvatarSize };
  Badge?: { tone?: BadgeToneStyle };
  Banner?: { tone?: BannerToneStyle };
  BarList?: { tone?: BarListTone; size?: BarListSize };
  Button?: { variant?: ButtonVariantStyle; size?: ControlSize };
  Card?: { variant?: CardVariantStyle };
  Chart?: { variant?: ChartVariant };
  Chip?: { variant?: ChipVariantStyle };
  CopyButton?: { variant?: CopyButtonVariant; size?: CopyButtonSize };
  DateTimePicker?: { size?: DateTimePickerSize };
  DescriptionList?: { layout?: DescriptionListLayout };
  DiffView?: { layout?: DiffViewLayout };
  Icon?: { size?: IconSize };
  IconButton?: { variant?: ButtonVariantStyle; size?: ControlSize };
  MediaCard?: { layout?: MediaCardLayout };
  Meter?: { tone?: MeterTone };
  NativeSelect?: { size?: NativeSelectSize };
  ProgressRing?: { size?: ProgressRingSize };
  Rating?: { size?: RatingSize };
  Skeleton?: { shape?: SkeletonShape };
  Sources?: { variant?: SourcesVariant };
  Sparkline?: { variant?: SparklineVariant; tone?: SparklineTone };
  Spinner?: { size?: SpinnerSize };
  SplitButton?: { variant?: SplitButtonVariant; size?: SplitButtonSize };
  Stack?: { layout?: StackLayout };
  StatusDot?: { tone?: StatusDotTone; size?: StatusDotSize };
  Steps?: { layout?: "horizontal" | "vertical" };
  TagInput?: { size?: TagInputSize };
  Text?: { variant?: TextVariantStyle; tone?: TextTone };
  Thumbnail?: { ratio?: ThumbnailRatio };
  Toast?: { tone?: ToastTone };
  ToggleGroup?: { size?: ControlSize };
  Tooltip?: { variant?: TooltipVariantStyle };
  Tracker?: { size?: TrackerSize };
};

// The type and the list name the same options, so neither can gain one alone.
type Listed = { [N in keyof typeof DEFAULT_OPTIONS]: (typeof DEFAULT_OPTIONS)[N][number] };
type Typed = { [N in keyof ComponentDefaults]-?: keyof NonNullable<ComponentDefaults[N]> };
({}) as Listed satisfies Typed;
({}) as Typed satisfies Listed;

export type DefaultedComponent = keyof ComponentDefaults;

/** The defaults inside a provider: the outer ones, with what the inner one names replaced. */
export function mergeDefaults(
  outer: ComponentDefaults | undefined,
  inner: ComponentDefaults | undefined,
): ComponentDefaults {
  if (!outer) return inner ?? {};
  if (!inner) return outer;
  const merged: Record<string, object> = { ...outer };
  for (const [name, options] of Object.entries(inner)) {
    if (!options) continue;
    const defined = Object.fromEntries(
      Object.entries(options).filter(([, value]) => value !== undefined),
    );
    merged[name] = { ...merged[name], ...defined };
  }
  return merged as ComponentDefaults;
}
