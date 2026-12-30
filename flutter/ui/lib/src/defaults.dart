// Layer 6 of the library's customization (docs/library.md): the variant, size, tone, shape,
// ratio or layout a component takes when the app passes none. The web libraries' `Defaults`,
// Compose's, React Native's and GPUI's do the same, for the same components and options.

import 'package:flutter/widgets.dart';

import 'agent_approval.dart' show AgentApprovalTone;
import 'alert_dialog.dart' show AlertDialogTone;
import 'aspect_ratio.dart' show AspectRatioValue;
import 'avatars.dart' show AvatarSize;
import 'badges.dart' show BadgeToneStyle, BannerToneStyle;
import 'bar_list.dart' show BarListSize, BarListTone;
import 'button.dart' show ButtonVariantStyle, ControlSize;
import 'cards.dart' show CardVariantStyle, MediaLayout, ThumbnailRatio;
import 'chart.dart' show ChartVariant;
import 'choices.dart' show ChipVariantStyle;
import 'copy_button.dart' show CopyButtonSize, CopyButtonVariant;
import 'date_time_picker.dart' show DateTimePickerSize;
import 'description_list.dart' show DescriptionListLayout;
import 'diff_view.dart' show DiffViewLayout;
import 'fab.dart' show FabSize, FabTone;
import 'icon.dart' show IconSize;
import 'indicators.dart' show SkeletonShape;
import 'meter.dart' show MeterTone;
import 'modals.dart' show ToastTone;
import 'native_select.dart' show NativeSelectSize;
import 'progress_ring.dart' show ProgressRingSize;
import 'sources.dart' show SourcesVariant;
import 'sparkline.dart' show SparklineTone, SparklineVariant;
import 'split_button.dart' show SplitButtonVariant;
import 'stack.dart' show StackLayout;
import 'status_dot.dart' show StatusDotSize, StatusDotTone;
import 'steps.dart' show StepsLayout;
import 'tag_input.dart' show TagInputSize;
import 'text.dart' show TextTone, TextVariantStyle;
import 'tracker.dart' show TrackerSize;

/// The defaults of an `AgentApproval`.
@immutable
final class AgentApprovalDefaults {
  const AgentApprovalDefaults({this.tone});
  final AgentApprovalTone? tone;
}

/// The defaults of an `AlertDialog`.
@immutable
final class AlertDialogDefaults {
  const AlertDialogDefaults({this.tone});
  final AlertDialogTone? tone;
}

/// The defaults of an `AspectRatio`.
@immutable
final class AspectRatioDefaults {
  const AspectRatioDefaults({this.ratio});
  final AspectRatioValue? ratio;
}

/// The defaults of a `Fab`.
@immutable
final class FabDefaults {
  const FabDefaults({this.size, this.tone});
  final FabSize? size;
  final FabTone? tone;
}

/// The defaults of a `NativeSelect`.
@immutable
final class NativeSelectDefaults {
  const NativeSelectDefaults({this.size});
  final NativeSelectSize? size;
}

/// The defaults of a `Stack`.
@immutable
final class StackDefaults {
  const StackDefaults({this.layout});
  final StackLayout? layout;
}

/// The defaults of a `CopyButton`.
@immutable
final class CopyButtonDefaults {
  const CopyButtonDefaults({this.variant, this.size});
  final CopyButtonVariant? variant;
  final CopyButtonSize? size;
}

/// The defaults of a `DateTimePicker`.
@immutable
final class DateTimePickerDefaults {
  const DateTimePickerDefaults({this.size});
  final DateTimePickerSize? size;
}

/// The defaults of a `DescriptionList`.
@immutable
final class DescriptionListDefaults {
  const DescriptionListDefaults({this.layout});
  final DescriptionListLayout? layout;
}

/// The defaults of a `DiffView`.
@immutable
final class DiffViewDefaults {
  const DiffViewDefaults({this.layout});
  final DiffViewLayout? layout;
}

/// The defaults of a `Meter`.
@immutable
final class MeterDefaults {
  const MeterDefaults({this.tone});
  final MeterTone? tone;
}

/// The defaults of a `Sparkline`.
@immutable
final class SparklineDefaults {
  const SparklineDefaults({this.variant, this.tone});
  final SparklineVariant? variant;
  final SparklineTone? tone;
}

/// The defaults of a `SplitButton`.
@immutable
final class SplitButtonDefaults {
  const SplitButtonDefaults({this.variant, this.size});
  final SplitButtonVariant? variant;
  final ControlSize? size;
}

/// The defaults of a `StatusDot`.
@immutable
final class StatusDotDefaults {
  const StatusDotDefaults({this.size, this.tone});
  final StatusDotSize? size;
  final StatusDotTone? tone;
}

/// The defaults of a `TagInput`.
@immutable
final class TagInputDefaults {
  const TagInputDefaults({this.size});
  final TagInputSize? size;
}

/// The defaults of an `Avatar`.
@immutable
final class AvatarDefaults {
  const AvatarDefaults({this.size});
  final AvatarSize? size;
}

/// The defaults of an `AvatarStack`.
@immutable
final class AvatarStackDefaults {
  const AvatarStackDefaults({this.size});
  final AvatarSize? size;
}

/// The defaults of a `Badge`.
@immutable
final class BadgeDefaults {
  const BadgeDefaults({this.tone});
  final BadgeToneStyle? tone;
}

/// The defaults of a `Banner`.
@immutable
final class BannerDefaults {
  const BannerDefaults({this.tone});
  final BannerToneStyle? tone;
}

/// The defaults of a `BarList`.
@immutable
final class BarListDefaults {
  const BarListDefaults({this.tone, this.size});
  final BarListTone? tone;
  final BarListSize? size;
}

/// The defaults of a `Button`.
@immutable
final class ButtonDefaults {
  const ButtonDefaults({this.variant, this.size});
  final ButtonVariantStyle? variant;
  final ControlSize? size;
}

/// The defaults of a `Card`.
@immutable
final class CardDefaults {
  const CardDefaults({this.variant});
  final CardVariantStyle? variant;
}

/// The defaults of a `Chart`.
@immutable
final class ChartDefaults {
  const ChartDefaults({this.variant});
  final ChartVariant? variant;
}

/// The defaults of a `Chip`.
@immutable
final class ChipDefaults {
  const ChipDefaults({this.variant});
  final ChipVariantStyle? variant;
}

/// The defaults of an `Icon`.
@immutable
final class IconDefaults {
  const IconDefaults({this.size});
  final IconSize? size;
}

/// The defaults of an `IconButton`.
@immutable
final class IconButtonDefaults {
  const IconButtonDefaults({this.variant, this.size});
  final ButtonVariantStyle? variant;
  final ControlSize? size;
}

/// The defaults of a `MediaCard`.
@immutable
final class MediaCardDefaults {
  const MediaCardDefaults({this.layout});
  final MediaLayout? layout;
}

/// The defaults of a `ProgressRing`.
@immutable
final class ProgressRingDefaults {
  const ProgressRingDefaults({this.size});
  final ProgressRingSize? size;
}

/// The defaults of a `Rating`.
@immutable
final class RatingDefaults {
  const RatingDefaults({this.size});
  final ControlSize? size;
}

@immutable
final class StepsDefaults {
  const StepsDefaults({this.layout});
  final StepsLayout? layout;
}

/// The defaults of a `Skeleton`.
@immutable
final class SkeletonDefaults {
  const SkeletonDefaults({this.shape});
  final SkeletonShape? shape;
}

/// The defaults of `Sources`.
@immutable
final class SourcesDefaults {
  const SourcesDefaults({this.variant});
  final SourcesVariant? variant;
}

/// The defaults of a `Spinner`.
@immutable
final class SpinnerDefaults {
  const SpinnerDefaults({this.size});
  final ControlSize? size;
}

/// The defaults of a `Text`.
@immutable
final class TextDefaults {
  const TextDefaults({this.variant, this.tone});
  final TextVariantStyle? variant;
  final TextTone? tone;
}

/// The defaults of a `Thumbnail`.
@immutable
final class ThumbnailDefaults {
  const ThumbnailDefaults({this.ratio});
  final ThumbnailRatio? ratio;
}

/// The defaults of a `Toast`.
@immutable
final class ToastDefaults {
  const ToastDefaults({this.tone});
  final ToastTone? tone;
}

/// The defaults of a `ToggleGroup`.
@immutable
final class ToggleGroupDefaults {
  const ToggleGroupDefaults({this.size});
  final ControlSize? size;
}

/// The defaults of a `Tracker`.
@immutable
final class TrackerDefaults {
  const TrackerDefaults({this.size});
  final TrackerSize? size;
}

/// What the components inside [Defaults] take for an option they are given no value for. An
/// option left null keeps the value of the [Defaults] around this one, or else the component's
/// own default.
@immutable
final class ComponentDefaults {
  const ComponentDefaults({
    this.agentApproval = const AgentApprovalDefaults(),
    this.alertDialog = const AlertDialogDefaults(),
    this.aspectRatio = const AspectRatioDefaults(),
    this.avatar = const AvatarDefaults(),
    this.avatarStack = const AvatarStackDefaults(),
    this.badge = const BadgeDefaults(),
    this.banner = const BannerDefaults(),
    this.barList = const BarListDefaults(),
    this.button = const ButtonDefaults(),
    this.card = const CardDefaults(),
    this.chart = const ChartDefaults(),
    this.chip = const ChipDefaults(),
    this.copyButton = const CopyButtonDefaults(),
    this.dateTimePicker = const DateTimePickerDefaults(),
    this.descriptionList = const DescriptionListDefaults(),
    this.diffView = const DiffViewDefaults(),
    this.fab = const FabDefaults(),
    this.icon = const IconDefaults(),
    this.iconButton = const IconButtonDefaults(),
    this.mediaCard = const MediaCardDefaults(),
    this.meter = const MeterDefaults(),
    this.nativeSelect = const NativeSelectDefaults(),
    this.progressRing = const ProgressRingDefaults(),
    this.rating = const RatingDefaults(),
    this.steps = const StepsDefaults(),
    this.skeleton = const SkeletonDefaults(),
    this.sources = const SourcesDefaults(),
    this.sparkline = const SparklineDefaults(),
    this.spinner = const SpinnerDefaults(),
    this.splitButton = const SplitButtonDefaults(),
    this.stack = const StackDefaults(),
    this.statusDot = const StatusDotDefaults(),
    this.tagInput = const TagInputDefaults(),
    this.text = const TextDefaults(),
    this.thumbnail = const ThumbnailDefaults(),
    this.toast = const ToastDefaults(),
    this.toggleGroup = const ToggleGroupDefaults(),
    this.tracker = const TrackerDefaults(),
  });

  final AgentApprovalDefaults agentApproval;
  final AlertDialogDefaults alertDialog;
  final AspectRatioDefaults aspectRatio;
  final AvatarDefaults avatar;
  final AvatarStackDefaults avatarStack;
  final BadgeDefaults badge;
  final BannerDefaults banner;
  final BarListDefaults barList;
  final ButtonDefaults button;
  final CardDefaults card;
  final ChartDefaults chart;
  final ChipDefaults chip;
  final CopyButtonDefaults copyButton;
  final DateTimePickerDefaults dateTimePicker;
  final DescriptionListDefaults descriptionList;
  final DiffViewDefaults diffView;
  final FabDefaults fab;
  final IconDefaults icon;
  final IconButtonDefaults iconButton;
  final MediaCardDefaults mediaCard;
  final MeterDefaults meter;
  final NativeSelectDefaults nativeSelect;
  final ProgressRingDefaults progressRing;
  final RatingDefaults rating;
  final StepsDefaults steps;
  final SkeletonDefaults skeleton;
  final SourcesDefaults sources;
  final SparklineDefaults sparkline;
  final SpinnerDefaults spinner;
  final SplitButtonDefaults splitButton;
  final StackDefaults stack;
  final StatusDotDefaults statusDot;
  final TagInputDefaults tagInput;
  final TextDefaults text;
  final ThumbnailDefaults thumbnail;
  final ToastDefaults toast;
  final ToggleGroupDefaults toggleGroup;
  final TrackerDefaults tracker;

  /// These defaults with every option [inner] gives in place of this one's.
  ComponentDefaults merge(ComponentDefaults inner) => ComponentDefaults(
    agentApproval: AgentApprovalDefaults(
      tone: inner.agentApproval.tone ?? agentApproval.tone,
    ),
    alertDialog: AlertDialogDefaults(
      tone: inner.alertDialog.tone ?? alertDialog.tone,
    ),
    aspectRatio: AspectRatioDefaults(
      ratio: inner.aspectRatio.ratio ?? aspectRatio.ratio,
    ),
    avatar: AvatarDefaults(size: inner.avatar.size ?? avatar.size),
    avatarStack: AvatarStackDefaults(
      size: inner.avatarStack.size ?? avatarStack.size,
    ),
    badge: BadgeDefaults(tone: inner.badge.tone ?? badge.tone),
    banner: BannerDefaults(tone: inner.banner.tone ?? banner.tone),
    barList: BarListDefaults(
      tone: inner.barList.tone ?? barList.tone,
      size: inner.barList.size ?? barList.size,
    ),
    button: ButtonDefaults(
      variant: inner.button.variant ?? button.variant,
      size: inner.button.size ?? button.size,
    ),
    card: CardDefaults(variant: inner.card.variant ?? card.variant),
    chart: ChartDefaults(variant: inner.chart.variant ?? chart.variant),
    chip: ChipDefaults(variant: inner.chip.variant ?? chip.variant),
    copyButton: CopyButtonDefaults(
      variant: inner.copyButton.variant ?? copyButton.variant,
      size: inner.copyButton.size ?? copyButton.size,
    ),
    dateTimePicker: DateTimePickerDefaults(
      size: inner.dateTimePicker.size ?? dateTimePicker.size,
    ),
    descriptionList: DescriptionListDefaults(
      layout: inner.descriptionList.layout ?? descriptionList.layout,
    ),
    diffView: DiffViewDefaults(
      layout: inner.diffView.layout ?? diffView.layout,
    ),
    fab: FabDefaults(
      size: inner.fab.size ?? fab.size,
      tone: inner.fab.tone ?? fab.tone,
    ),
    icon: IconDefaults(size: inner.icon.size ?? icon.size),
    iconButton: IconButtonDefaults(
      variant: inner.iconButton.variant ?? iconButton.variant,
      size: inner.iconButton.size ?? iconButton.size,
    ),
    steps: StepsDefaults(layout: inner.steps.layout ?? steps.layout),
    mediaCard: MediaCardDefaults(
      layout: inner.mediaCard.layout ?? mediaCard.layout,
    ),
    meter: MeterDefaults(tone: inner.meter.tone ?? meter.tone),
    nativeSelect: NativeSelectDefaults(
      size: inner.nativeSelect.size ?? nativeSelect.size,
    ),
    progressRing: ProgressRingDefaults(
      size: inner.progressRing.size ?? progressRing.size,
    ),
    rating: RatingDefaults(size: inner.rating.size ?? rating.size),
    skeleton: SkeletonDefaults(shape: inner.skeleton.shape ?? skeleton.shape),
    sources: SourcesDefaults(variant: inner.sources.variant ?? sources.variant),
    sparkline: SparklineDefaults(
      variant: inner.sparkline.variant ?? sparkline.variant,
      tone: inner.sparkline.tone ?? sparkline.tone,
    ),
    spinner: SpinnerDefaults(size: inner.spinner.size ?? spinner.size),
    splitButton: SplitButtonDefaults(
      variant: inner.splitButton.variant ?? splitButton.variant,
      size: inner.splitButton.size ?? splitButton.size,
    ),
    stack: StackDefaults(layout: inner.stack.layout ?? stack.layout),
    statusDot: StatusDotDefaults(
      size: inner.statusDot.size ?? statusDot.size,
      tone: inner.statusDot.tone ?? statusDot.tone,
    ),
    tagInput: TagInputDefaults(size: inner.tagInput.size ?? tagInput.size),
    text: TextDefaults(
      variant: inner.text.variant ?? text.variant,
      tone: inner.text.tone ?? text.tone,
    ),
    thumbnail: ThumbnailDefaults(
      ratio: inner.thumbnail.ratio ?? thumbnail.ratio,
    ),
    toast: ToastDefaults(tone: inner.toast.tone ?? toast.tone),
    toggleGroup: ToggleGroupDefaults(
      size: inner.toggleGroup.size ?? toggleGroup.size,
    ),
    tracker: TrackerDefaults(size: inner.tracker.size ?? tracker.size),
  );
}

/// Gives the components inside it a default for their variant, size, tone, shape, ratio or
/// layout: `Defaults(value: ComponentDefaults(button: ButtonDefaults(size: ControlSize.lg)))`.
/// A value the app passes to a component wins. One inside another replaces only the options it
/// names. The parts a component draws itself, such as a banner's action, keep their own options.
class Defaults extends StatelessWidget {
  const Defaults({super.key, required this.value, required this.child});

  final ComponentDefaults value;
  final Widget child;

  /// The defaults in effect: those of every [Defaults] around [context], merged.
  static ComponentDefaults of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_DefaultsScope>()?.value ??
      const ComponentDefaults();

  @override
  Widget build(BuildContext context) =>
      _DefaultsScope(value: of(context).merge(value), child: child);
}

class _DefaultsScope extends InheritedWidget {
  const _DefaultsScope({required this.value, required super.child});

  final ComponentDefaults value;

  @override
  bool updateShouldNotify(_DefaultsScope oldWidget) =>
      !_same(value, oldWidget.value);
}

bool _same(ComponentDefaults a, ComponentDefaults b) =>
    a.agentApproval.tone == b.agentApproval.tone &&
    a.alertDialog.tone == b.alertDialog.tone &&
    a.aspectRatio.ratio == b.aspectRatio.ratio &&
    a.avatar.size == b.avatar.size &&
    a.avatarStack.size == b.avatarStack.size &&
    a.badge.tone == b.badge.tone &&
    a.banner.tone == b.banner.tone &&
    a.barList.tone == b.barList.tone &&
    a.barList.size == b.barList.size &&
    a.button.variant == b.button.variant &&
    a.button.size == b.button.size &&
    a.card.variant == b.card.variant &&
    a.chart.variant == b.chart.variant &&
    a.chip.variant == b.chip.variant &&
    a.copyButton.variant == b.copyButton.variant &&
    a.copyButton.size == b.copyButton.size &&
    a.dateTimePicker.size == b.dateTimePicker.size &&
    a.descriptionList.layout == b.descriptionList.layout &&
    a.diffView.layout == b.diffView.layout &&
    a.fab.size == b.fab.size &&
    a.fab.tone == b.fab.tone &&
    a.icon.size == b.icon.size &&
    a.iconButton.variant == b.iconButton.variant &&
    a.iconButton.size == b.iconButton.size &&
    a.mediaCard.layout == b.mediaCard.layout &&
    a.meter.tone == b.meter.tone &&
    a.nativeSelect.size == b.nativeSelect.size &&
    a.progressRing.size == b.progressRing.size &&
    a.rating.size == b.rating.size &&
    a.steps.layout == b.steps.layout &&
    a.skeleton.shape == b.skeleton.shape &&
    a.sources.variant == b.sources.variant &&
    a.sparkline.variant == b.sparkline.variant &&
    a.sparkline.tone == b.sparkline.tone &&
    a.spinner.size == b.spinner.size &&
    a.splitButton.variant == b.splitButton.variant &&
    a.splitButton.size == b.splitButton.size &&
    a.stack.layout == b.stack.layout &&
    a.statusDot.size == b.statusDot.size &&
    a.statusDot.tone == b.statusDot.tone &&
    a.tagInput.size == b.tagInput.size &&
    a.text.variant == b.text.variant &&
    a.text.tone == b.text.tone &&
    a.thumbnail.ratio == b.thumbnail.ratio &&
    a.toggleGroup.size == b.toggleGroup.size &&
    a.tracker.size == b.tracker.size;
