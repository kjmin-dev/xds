// Layer 6 of the library's customization (docs/library.md): the variant, size, tone, shape,
// ratio or layout a component takes when the app passes none. The web libraries' `Defaults` does
// the same, for the same components and options.

package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.text.TextStyle

/** The defaults of an [AgentApproval]. */
@Immutable
class AgentApprovalDefaults(val tone: AgentApprovalTone? = null)

/** The defaults of an [AlertDialog]. */
@Immutable
class AlertDialogDefaults(val tone: AlertDialogTone? = null)

/** The defaults of an [AspectRatio]. */
@Immutable
class AspectRatioDefaults(val ratio: AspectRatioValue? = null)

/** The defaults of a [Fab]. */
@Immutable
class FabDefaults(val size: FabSize? = null, val tone: FabTone? = null)

/** The defaults of a [NativeSelect]. */
@Immutable
class NativeSelectDefaults(val size: ControlSize? = null)

/** The defaults of a [Stack]. */
@Immutable
class StackDefaults(val layout: StackLayout? = null)

/** The defaults of a [CopyButton]. */
@Immutable
class CopyButtonDefaults(val variant: CopyButtonVariant? = null, val size: CopyButtonSize? = null)

/** The defaults of a [DateTimePicker]. */
@Immutable
class DateTimePickerDefaults(val size: DateTimePickerSize? = null)

/** The defaults of a [DescriptionList]. */
@Immutable
class DescriptionListDefaults(val layout: DescriptionListLayout? = null)

/** The defaults of a [DiffView]. */
@Immutable
class DiffViewDefaults(val layout: DiffViewLayout? = null)

/** The defaults of a [Meter]. */
@Immutable
class MeterDefaults(val tone: MeterTone? = null)

/** The defaults of a [Sparkline]. */
@Immutable
class SparklineDefaults(val variant: SparklineVariant? = null, val tone: SparklineTone? = null)

/** The defaults of a [SplitButton]. */
@Immutable
class SplitButtonDefaults(val variant: SplitButtonVariant? = null, val size: ControlSize? = null)

/** The defaults of a [StatusDot]. */
@Immutable
class StatusDotDefaults(val size: StatusDotSize? = null, val tone: StatusDotTone? = null)

/** The defaults of a [TagInput]. */
@Immutable
class TagInputDefaults(val size: TagInputSize? = null)

/** The defaults of an [Avatar]. */
@Immutable
class AvatarDefaults(val size: AvatarSize? = null)

/** The defaults of an [AvatarStack]. */
@Immutable
class AvatarStackDefaults(val size: AvatarSize? = null)

/** The defaults of a [Badge]. */
@Immutable
class BadgeDefaults(val tone: BadgeToneStyle? = null)

/** The defaults of a [Banner]. */
@Immutable
class BannerDefaults(val tone: BannerToneStyle? = null)

/** The defaults of a [BarList]. */
@Immutable
class BarListDefaults(val tone: BarListTone? = null, val size: BarListSize? = null)

/** The defaults of a [Button]. */
@Immutable
class ButtonDefaults(val variant: ButtonVariantStyle? = null, val size: ControlSize? = null)

/** The defaults of a [Card]. */
@Immutable
class CardDefaults(val variant: CardVariantStyle? = null)

/** The defaults of a [Chart]. */
@Immutable
class ChartDefaults(val variant: ChartVariant? = null)

/** The defaults of a [Chip]. */
@Immutable
class ChipDefaults(val variant: ChipVariantStyle? = null)

/** The defaults of an [Icon]. */
@Immutable
class IconDefaults(val size: IconSize? = null)

/** The defaults of an [IconButton]. */
@Immutable
class IconButtonDefaults(val variant: ButtonVariantStyle? = null, val size: ControlSize? = null)

/** The defaults of a [MediaCard]. */
@Immutable
class MediaCardDefaults(val layout: MediaCardLayout? = null)

/** The defaults of a [ProgressRing]. */
@Immutable
class ProgressRingDefaults(val size: ProgressRingSize? = null)


/** The defaults of a [Rating]. */
@Immutable
class RatingDefaults(val size: ControlSize? = null)

@Immutable
class StepsDefaults(val layout: StepsLayout? = null)

/** The defaults of a [Skeleton]. */
@Immutable
class SkeletonDefaults(val shape: SkeletonShape? = null)

/** The defaults of [Sources]. */
@Immutable
class SourcesDefaults(val variant: SourcesVariant? = null)

/** The defaults of a [Spinner]. */
@Immutable
class SpinnerDefaults(val size: SpinnerSize? = null)

/**
 * The defaults of a [Text]. Its variant is a type role, as [Text] takes it: `Typography.title`.
 * A [style] set here wins over the type role a component sets for the content it holds.
 */
@Immutable
open class TextDefaults(val style: TextStyle? = null, val tone: TextTone? = null) {
    val customVariant: CustomTextVariant?
        get() = (this as? CustomTextDefaults)?.variant

    fun with(inner: TextDefaults): TextDefaults = when {
        inner.customVariant != null -> CustomTextDefaults(inner.customVariant!!, inner.tone ?: tone)
        inner.style != null -> TextDefaults(inner.style, inner.tone ?: tone)
        customVariant != null -> CustomTextDefaults(customVariant!!, inner.tone ?: tone)
        else -> TextDefaults(style, inner.tone ?: tone)
    }
}

@Immutable
private class CustomTextDefaults(
    val variant: CustomTextVariant,
    tone: TextTone? = null,
) : TextDefaults(style = null, tone = tone)

/** Creates [TextDefaults] backed by a project-defined [CustomTextVariant]. */
fun TextDefaults(style: CustomTextVariant, tone: TextTone? = null): TextDefaults =
    CustomTextDefaults(variant = style, tone = tone)

/** The defaults of a [Thumbnail]. */
@Immutable
class ThumbnailDefaults(val ratio: ThumbnailRatio? = null)

/** The defaults of a [Toast]. */
@Immutable
class ToastDefaults(val tone: ToastTone? = null)

/** The defaults of a [ToggleGroup]. */
@Immutable
class ToggleGroupDefaults(val size: ControlSize? = null)

/** The defaults of a [Tracker]. */
@Immutable
class TrackerDefaults(val size: TrackerSize? = null)

/**
 * What the components inside [Defaults] take for an option they are given no value for. An
 * option left null keeps the value of the [Defaults] around this one, or else the component's
 * own default.
 */
@Immutable
class ComponentDefaults(
    val agentApproval: AgentApprovalDefaults = AgentApprovalDefaults(),
    val alertDialog: AlertDialogDefaults = AlertDialogDefaults(),
    val aspectRatio: AspectRatioDefaults = AspectRatioDefaults(),
    val avatar: AvatarDefaults = AvatarDefaults(),
    val avatarStack: AvatarStackDefaults = AvatarStackDefaults(),
    val badge: BadgeDefaults = BadgeDefaults(),
    val banner: BannerDefaults = BannerDefaults(),
    val barList: BarListDefaults = BarListDefaults(),
    val button: ButtonDefaults = ButtonDefaults(),
    val card: CardDefaults = CardDefaults(),
    val chart: ChartDefaults = ChartDefaults(),
    val chip: ChipDefaults = ChipDefaults(),
    val copyButton: CopyButtonDefaults = CopyButtonDefaults(),
    val dateTimePicker: DateTimePickerDefaults = DateTimePickerDefaults(),
    val descriptionList: DescriptionListDefaults = DescriptionListDefaults(),
    val diffView: DiffViewDefaults = DiffViewDefaults(),
    val fab: FabDefaults = FabDefaults(),
    val icon: IconDefaults = IconDefaults(),
    val iconButton: IconButtonDefaults = IconButtonDefaults(),
    val mediaCard: MediaCardDefaults = MediaCardDefaults(),
    val meter: MeterDefaults = MeterDefaults(),
    val nativeSelect: NativeSelectDefaults = NativeSelectDefaults(),
    val progressRing: ProgressRingDefaults = ProgressRingDefaults(),
    val rating: RatingDefaults = RatingDefaults(),
    val steps: StepsDefaults = StepsDefaults(),
    val skeleton: SkeletonDefaults = SkeletonDefaults(),
    val sources: SourcesDefaults = SourcesDefaults(),
    val sparkline: SparklineDefaults = SparklineDefaults(),
    val spinner: SpinnerDefaults = SpinnerDefaults(),
    val splitButton: SplitButtonDefaults = SplitButtonDefaults(),
    val stack: StackDefaults = StackDefaults(),
    val statusDot: StatusDotDefaults = StatusDotDefaults(),
    val tagInput: TagInputDefaults = TagInputDefaults(),
    val text: TextDefaults = TextDefaults(),
    val thumbnail: ThumbnailDefaults = ThumbnailDefaults(),
    val toggleGroup: ToggleGroupDefaults = ToggleGroupDefaults(),
    val tracker: TrackerDefaults = TrackerDefaults(),
    val toast: ToastDefaults = ToastDefaults(),
) {
    /** These defaults with every option [inner] gives in place of this one's. */
    fun with(inner: ComponentDefaults) = ComponentDefaults(
        agentApproval = AgentApprovalDefaults(inner.agentApproval.tone ?: agentApproval.tone),
        alertDialog = AlertDialogDefaults(inner.alertDialog.tone ?: alertDialog.tone),
        aspectRatio = AspectRatioDefaults(inner.aspectRatio.ratio ?: aspectRatio.ratio),
        avatar = AvatarDefaults(inner.avatar.size ?: avatar.size),
        avatarStack = AvatarStackDefaults(inner.avatarStack.size ?: avatarStack.size),
        badge = BadgeDefaults(inner.badge.tone ?: badge.tone),
        banner = BannerDefaults(inner.banner.tone ?: banner.tone),
        barList = BarListDefaults(inner.barList.tone ?: barList.tone, inner.barList.size ?: barList.size),
        button = ButtonDefaults(inner.button.variant ?: button.variant, inner.button.size ?: button.size),
        card = CardDefaults(inner.card.variant ?: card.variant),
        chart = ChartDefaults(inner.chart.variant ?: chart.variant),
        chip = ChipDefaults(inner.chip.variant ?: chip.variant),
        copyButton = CopyButtonDefaults(inner.copyButton.variant ?: copyButton.variant, inner.copyButton.size ?: copyButton.size),
        dateTimePicker = DateTimePickerDefaults(inner.dateTimePicker.size ?: dateTimePicker.size),
        descriptionList = DescriptionListDefaults(inner.descriptionList.layout ?: descriptionList.layout),
        diffView = DiffViewDefaults(inner.diffView.layout ?: diffView.layout),
        fab = FabDefaults(inner.fab.size ?: fab.size, inner.fab.tone ?: fab.tone),
        icon = IconDefaults(inner.icon.size ?: icon.size),
        iconButton = IconButtonDefaults(inner.iconButton.variant ?: iconButton.variant, inner.iconButton.size ?: iconButton.size),
        mediaCard = MediaCardDefaults(inner.mediaCard.layout ?: mediaCard.layout),
        meter = MeterDefaults(inner.meter.tone ?: meter.tone),
        nativeSelect = NativeSelectDefaults(inner.nativeSelect.size ?: nativeSelect.size),
        progressRing = ProgressRingDefaults(inner.progressRing.size ?: progressRing.size),
        rating = RatingDefaults(inner.rating.size ?: rating.size),
        steps = StepsDefaults(inner.steps.layout ?: steps.layout),
        skeleton = SkeletonDefaults(inner.skeleton.shape ?: skeleton.shape),
        sources = SourcesDefaults(inner.sources.variant ?: sources.variant),
        sparkline = SparklineDefaults(inner.sparkline.variant ?: sparkline.variant, inner.sparkline.tone ?: sparkline.tone),
        spinner = SpinnerDefaults(inner.spinner.size ?: spinner.size),
        splitButton = SplitButtonDefaults(inner.splitButton.variant ?: splitButton.variant, inner.splitButton.size ?: splitButton.size),
        stack = StackDefaults(inner.stack.layout ?: stack.layout),
        statusDot = StatusDotDefaults(inner.statusDot.size ?: statusDot.size, inner.statusDot.tone ?: statusDot.tone),
        tagInput = TagInputDefaults(inner.tagInput.size ?: tagInput.size),
        text = text.with(inner.text),
        thumbnail = ThumbnailDefaults(inner.thumbnail.ratio ?: thumbnail.ratio),
        toggleGroup = ToggleGroupDefaults(inner.toggleGroup.size ?: toggleGroup.size),
        tracker = TrackerDefaults(inner.tracker.size ?: tracker.size),
        toast = ToastDefaults(inner.toast.tone ?: toast.tone),
    )
}

/** The defaults in effect. The components read it in their parameters' default values. */
val LocalComponentDefaults = staticCompositionLocalOf { ComponentDefaults() }

/**
 * Gives the components inside it a default for their variant, size, tone, shape, ratio or
 * layout: `Defaults(ComponentDefaults(button = ButtonDefaults(size = ControlSize.Lg)))`. A value
 * the app passes to a component wins. One inside another replaces only the options it names.
 * The parts a component draws itself, such as a banner's action, keep their own options.
 */
@Composable
fun Defaults(value: ComponentDefaults, content: @Composable () -> Unit) {
    val outer = LocalComponentDefaults.current
    val merged = remember(outer, value) { outer.with(value) }
    CompositionLocalProvider(LocalComponentDefaults provides merged, content = content)
}
