// Layer 6 of the library's customization (docs/library.md): the variant, size, tone, shape,
// ratio or layout a component takes when the app passes none. The web libraries', React Native's,
// Compose's, GPUI's and Flutter's `Defaults` cover the same components and options.

import SwiftUI

/// The defaults of an `AcmeAgentApproval`.
public struct AgentApprovalDefaults: Sendable, Equatable {
    public var tone: AcmeAgentApprovalTone?
    public init(tone: AcmeAgentApprovalTone? = nil) {
        self.tone = tone
    }
}

/// The defaults of an `AcmeAlertDialog`.
public struct AlertDialogDefaults: Sendable, Equatable {
    public var tone: AlertDialogTone?
    public init(tone: AlertDialogTone? = nil) {
        self.tone = tone
    }
}

/// The defaults of an `AcmeAspectRatio`.
public struct AspectRatioDefaults: Sendable, Equatable {
    public var ratio: AcmeAspectRatioValue?
    public init(ratio: AcmeAspectRatioValue? = nil) {
        self.ratio = ratio
    }
}

/// The defaults of an `AcmeFab`.
public struct FabDefaults: Sendable, Equatable {
    public var size: AcmeFabSize?
    public var tone: AcmeFabTone?
    public init(size: AcmeFabSize? = nil, tone: AcmeFabTone? = nil) {
        self.size = size
        self.tone = tone
    }
}

/// The defaults of an `AcmeNativeSelect`.
public struct NativeSelectDefaults: Sendable, Equatable {
    public var size: AcmeNativeSelectSize?
    public init(size: AcmeNativeSelectSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeStack`.
public struct StackDefaults: Sendable, Equatable {
    public var layout: AcmeStackLayout?
    public init(layout: AcmeStackLayout? = nil) {
        self.layout = layout
    }
}

/// The defaults of an `AcmeCopyButton`.
public struct CopyButtonDefaults: Sendable, Equatable {
    public var variant: CopyButtonVariant?
    public var size: CopyButtonSize?
    public init(variant: CopyButtonVariant? = nil, size: CopyButtonSize? = nil) {
        self.variant = variant
        self.size = size
    }
}

/// The defaults of an `AcmeDateTimePicker`.
public struct DateTimePickerDefaults: Sendable, Equatable {
    public var size: DateTimePickerSize?
    public init(size: DateTimePickerSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeDescriptionList`.
public struct DescriptionListDefaults: Sendable, Equatable {
    public var layout: DescriptionListLayout?
    public init(layout: DescriptionListLayout? = nil) {
        self.layout = layout
    }
}

/// The defaults of an `AcmeDiffView`.
public struct DiffViewDefaults: Sendable, Equatable {
    public var layout: AcmeDiffViewLayout?
    public init(layout: AcmeDiffViewLayout? = nil) {
        self.layout = layout
    }
}

/// The defaults of an `AcmeMeter`.
public struct MeterDefaults: Sendable, Equatable {
    public var tone: MeterTone?
    public init(tone: MeterTone? = nil) {
        self.tone = tone
    }
}

/// The defaults of an `AcmeSources`.
public struct SourcesDefaults: Sendable, Equatable {
    public var variant: AcmeSourcesVariant?
    public init(variant: AcmeSourcesVariant? = nil) {
        self.variant = variant
    }
}

/// The defaults of an `AcmeSparkline`.
public struct SparklineDefaults: Sendable, Equatable {
    public var variant: SparklineVariant?
    public var tone: SparklineTone?
    public init(variant: SparklineVariant? = nil, tone: SparklineTone? = nil) {
        self.variant = variant
        self.tone = tone
    }
}

/// The defaults of an `AcmeSplitButton`.
public struct SplitButtonDefaults: Sendable, Equatable {
    public var variant: SplitButtonVariant?
    public var size: SplitButtonSize?
    public init(variant: SplitButtonVariant? = nil, size: SplitButtonSize? = nil) {
        self.variant = variant
        self.size = size
    }
}

/// The defaults of an `AcmeStatusDot`.
public struct StatusDotDefaults: Sendable, Equatable {
    public var size: StatusDotSize?
    public var tone: StatusDotTone?
    public init(size: StatusDotSize? = nil, tone: StatusDotTone? = nil) {
        self.size = size
        self.tone = tone
    }
}

/// The defaults of an `AcmeTagInput`.
public struct TagInputDefaults: Sendable, Equatable {
    public var size: TagInputSize?
    public init(size: TagInputSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeAvatar`.
public struct AvatarDefaults: Sendable, Equatable {
    public var size: AvatarSize?
    public init(size: AvatarSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeAvatarStack`.
public struct AvatarStackDefaults: Sendable, Equatable {
    public var size: AvatarSize?
    public init(size: AvatarSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeBadge`.
public struct BadgeDefaults: Sendable, Equatable {
    public var tone: BadgeTone?
    internal var customTone: CustomBadgeTone?

    public func resolvedTone() -> BadgeToneStyle? {
        if let customTone { return .custom(customTone) }
        return tone.map(BadgeToneStyle.builtIn)
    }

    public init(tone: BadgeTone? = nil) {
        self.tone = tone
        self.customTone = nil
    }

    public init(tone: CustomBadgeTone) {
        self.tone = nil
        self.customTone = tone
    }

    public init(tone: BadgeToneStyle) {
        switch tone {
        case .builtIn(let builtIn):
            self.tone = builtIn
            self.customTone = nil
        case .custom(let custom):
            self.tone = nil
            self.customTone = custom
        }
    }

    internal func merging(_ inner: BadgeDefaults) -> BadgeDefaults {
        if let custom = inner.customTone { return BadgeDefaults(tone: custom) }
        if let builtIn = inner.tone { return BadgeDefaults(tone: builtIn) }
        if let outerCustom = customTone { return BadgeDefaults(tone: outerCustom) }
        return BadgeDefaults(tone: tone)
    }
}

/// The defaults of an `AcmeBanner`.
public struct BannerDefaults: Sendable, Equatable {
    public var tone: BannerTone?
    internal var customTone: CustomBannerTone?

    public func resolvedTone() -> BannerToneStyle? {
        if let customTone { return .custom(customTone) }
        return tone.map(BannerToneStyle.builtIn)
    }

    public init(tone: BannerTone? = nil) {
        self.tone = tone
        self.customTone = nil
    }

    public init(tone: CustomBannerTone) {
        self.tone = nil
        self.customTone = tone
    }

    public init(tone: BannerToneStyle) {
        switch tone {
        case .builtIn(let builtIn):
            self.tone = builtIn
            self.customTone = nil
        case .custom(let custom):
            self.tone = nil
            self.customTone = custom
        }
    }

    internal func merging(_ inner: BannerDefaults) -> BannerDefaults {
        if let custom = inner.customTone { return BannerDefaults(tone: custom) }
        if let builtIn = inner.tone { return BannerDefaults(tone: builtIn) }
        if let outerCustom = customTone { return BannerDefaults(tone: outerCustom) }
        return BannerDefaults(tone: tone)
    }
}

/// The defaults of an `AcmeBarList`.
public struct BarListDefaults: Sendable, Equatable {
    public var tone: AcmeBarListTone?
    public var size: AcmeBarListSize?
    public init(tone: AcmeBarListTone? = nil, size: AcmeBarListSize? = nil) {
        self.tone = tone
        self.size = size
    }
}

/// The defaults of an `AcmeChart`.
public struct ChartDefaults: Sendable, Equatable {
    public var variant: AcmeChartVariant?
    public init(variant: AcmeChartVariant? = nil) {
        self.variant = variant
    }
}

/// The defaults of an `AcmeTracker`.
public struct TrackerDefaults: Sendable, Equatable {
    public var size: AcmeTrackerSize?
    public init(size: AcmeTrackerSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeButton`.
public struct ButtonDefaults: Sendable, Equatable {
    public var variant: ButtonVariant?
    public var size: ControlSize?
    internal var customVariant: CustomButtonVariant?

    public func resolvedVariant() -> ButtonVariantStyle? {
        if let customVariant { return .custom(customVariant) }
        return variant.map(ButtonVariantStyle.builtIn)
    }

    public init(variant: ButtonVariant? = nil, size: ControlSize? = nil) {
        self.variant = variant
        self.size = size
        self.customVariant = nil
    }

    public init(variant: CustomButtonVariant, size: ControlSize? = nil) {
        self.variant = nil
        self.size = size
        self.customVariant = variant
    }

    public init(variant: ButtonVariantStyle, size: ControlSize? = nil) {
        switch variant {
        case .builtIn(let builtIn):
            self.variant = builtIn
            self.customVariant = nil
        case .custom(let custom):
            self.variant = nil
            self.customVariant = custom
        }
        self.size = size
    }

    internal func merging(_ inner: ButtonDefaults) -> ButtonDefaults {
        let mergedSize = inner.size ?? size
        if let custom = inner.customVariant {
            return ButtonDefaults(variant: custom, size: mergedSize)
        }
        if let builtIn = inner.variant {
            return ButtonDefaults(variant: builtIn, size: mergedSize)
        }
        if let outerCustom = customVariant {
            return ButtonDefaults(variant: outerCustom, size: mergedSize)
        }
        return ButtonDefaults(variant: variant, size: mergedSize)
    }
}

/// The defaults of an `AcmeCard`.
public struct CardDefaults: Sendable, Equatable {
    public var variant: CardVariant?
    internal var customVariant: CustomCardVariant?

    public func resolvedVariant() -> CardVariantStyle? {
        if let customVariant { return .custom(customVariant) }
        return variant.map(CardVariantStyle.builtIn)
    }

    public init(variant: CardVariant? = nil) {
        self.variant = variant
        self.customVariant = nil
    }

    public init(variant: CustomCardVariant) {
        self.variant = nil
        self.customVariant = variant
    }

    public init(variant: CardVariantStyle) {
        switch variant {
        case .builtIn(let builtIn):
            self.variant = builtIn
            self.customVariant = nil
        case .custom(let custom):
            self.variant = nil
            self.customVariant = custom
        }
    }

    internal func merging(_ inner: CardDefaults) -> CardDefaults {
        if let custom = inner.customVariant { return CardDefaults(variant: custom) }
        if let builtIn = inner.variant { return CardDefaults(variant: builtIn) }
        if let outerCustom = customVariant { return CardDefaults(variant: outerCustom) }
        return CardDefaults(variant: variant)
    }
}

/// The defaults of an `AcmeChip`.
public struct ChipDefaults: Sendable, Equatable {
    public var variant: ChipVariant?
    internal var customVariant: CustomChipVariant?

    public func resolvedVariant() -> ChipVariantStyle? {
        if let customVariant { return .custom(customVariant) }
        return variant.map(ChipVariantStyle.builtIn)
    }

    public init(variant: ChipVariant? = nil) {
        self.variant = variant
        self.customVariant = nil
    }

    public init(variant: CustomChipVariant) {
        self.variant = nil
        self.customVariant = variant
    }

    public init(variant: ChipVariantStyle) {
        switch variant {
        case .builtIn(let builtIn):
            self.variant = builtIn
            self.customVariant = nil
        case .custom(let custom):
            self.variant = nil
            self.customVariant = custom
        }
    }

    internal func merging(_ inner: ChipDefaults) -> ChipDefaults {
        if let custom = inner.customVariant { return ChipDefaults(variant: custom) }
        if let builtIn = inner.variant { return ChipDefaults(variant: builtIn) }
        if let outerCustom = customVariant { return ChipDefaults(variant: outerCustom) }
        return ChipDefaults(variant: variant)
    }
}

/// The defaults of an `AcmeIcon`.
public struct IconDefaults: Sendable, Equatable {
    public var size: IconSize?
    public init(size: IconSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeIconButton`.
public struct IconButtonDefaults: Sendable, Equatable {
    public var variant: ButtonVariant?
    public var size: ControlSize?
    internal var customVariant: CustomButtonVariant?

    public func resolvedVariant() -> ButtonVariantStyle? {
        if let customVariant { return .custom(customVariant) }
        return variant.map(ButtonVariantStyle.builtIn)
    }

    public init(variant: ButtonVariant? = nil, size: ControlSize? = nil) {
        self.variant = variant
        self.size = size
        self.customVariant = nil
    }

    public init(variant: CustomButtonVariant, size: ControlSize? = nil) {
        self.variant = nil
        self.size = size
        self.customVariant = variant
    }

    public init(variant: ButtonVariantStyle, size: ControlSize? = nil) {
        switch variant {
        case .builtIn(let builtIn):
            self.variant = builtIn
            self.customVariant = nil
        case .custom(let custom):
            self.variant = nil
            self.customVariant = custom
        }
        self.size = size
    }

    internal func merging(_ inner: IconButtonDefaults) -> IconButtonDefaults {
        let mergedSize = inner.size ?? size
        if let custom = inner.customVariant {
            return IconButtonDefaults(variant: custom, size: mergedSize)
        }
        if let builtIn = inner.variant {
            return IconButtonDefaults(variant: builtIn, size: mergedSize)
        }
        if let outerCustom = customVariant {
            return IconButtonDefaults(variant: outerCustom, size: mergedSize)
        }
        return IconButtonDefaults(variant: variant, size: mergedSize)
    }
}

/// The defaults of an `AcmeMediaCard`.
public struct MediaCardDefaults: Sendable, Equatable {
    public var layout: MediaLayout?
    public init(layout: MediaLayout? = nil) {
        self.layout = layout
    }
}

/// The defaults of an `AcmeProgressRing`.
public struct ProgressRingDefaults: Sendable, Equatable {
    public var size: ProgressRingSize?
    public init(size: ProgressRingSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeRating`.
public struct RatingDefaults: Sendable, Equatable {
    public var size: ControlSize?
    public init(size: ControlSize? = nil) {
        self.size = size
    }
}

public struct StepsDefaults: Sendable, Equatable {
    public var layout: StepsLayout?
    public init(layout: StepsLayout? = nil) {
        self.layout = layout
    }
}

/// The defaults of an `AcmeSkeleton`.
public struct SkeletonDefaults: Sendable, Equatable {
    public var shape: SkeletonShape?
    public init(shape: SkeletonShape? = nil) {
        self.shape = shape
    }
}

/// The defaults of an `AcmeSpinner`.
public struct SpinnerDefaults: Sendable, Equatable {
    public var size: ControlSize?
    public init(size: ControlSize? = nil) {
        self.size = size
    }
}

/// The defaults of an `AcmeText`.
public struct TextDefaults: Sendable, Equatable {
    public var variant: TextVariant?
    public var tone: TextTone?
    internal var customVariant: CustomTextVariant?

    public func resolvedVariant() -> TextVariantStyle? {
        if let customVariant { return .custom(customVariant) }
        return variant.map(TextVariantStyle.builtIn)
    }

    public init(variant: TextVariant? = nil, tone: TextTone? = nil) {
        self.variant = variant
        self.tone = tone
        self.customVariant = nil
    }

    public init(variant: CustomTextVariant, tone: TextTone? = nil) {
        self.variant = nil
        self.tone = tone
        self.customVariant = variant
    }

    public init(variant: TextVariantStyle, tone: TextTone? = nil) {
        switch variant {
        case .builtIn(let builtIn):
            self.variant = builtIn
            self.customVariant = nil
        case .custom(let custom):
            self.variant = nil
            self.customVariant = custom
        }
        self.tone = tone
    }

    internal func merging(_ inner: TextDefaults) -> TextDefaults {
        let mergedTone = inner.tone ?? tone
        if let custom = inner.customVariant {
            return TextDefaults(variant: custom, tone: mergedTone)
        }
        if let builtIn = inner.variant {
            return TextDefaults(variant: builtIn, tone: mergedTone)
        }
        if let outerCustom = customVariant {
            return TextDefaults(variant: outerCustom, tone: mergedTone)
        }
        return TextDefaults(variant: variant, tone: mergedTone)
    }
}

/// The defaults of an `AcmeThumbnail`.
public struct ThumbnailDefaults: Sendable, Equatable {
    public var ratio: ThumbnailRatio?
    public init(ratio: ThumbnailRatio? = nil) {
        self.ratio = ratio
    }
}

/// The defaults of an `AcmeToast`.
public struct ToastDefaults: Sendable, Equatable {
    public var tone: ToastTone?
    public init(tone: ToastTone? = nil) { self.tone = tone }
}

/// The defaults of an `AcmeToggleGroup`.
public struct ToggleGroupDefaults: Sendable, Equatable {
    public var size: ControlSize?
    public init(size: ControlSize? = nil) {
        self.size = size
    }
}

/// What the components inside `AcmeDefaults` take for an option they are given no value for.
/// Any field left `nil` keeps the value of the enclosing `AcmeDefaults`, or the component's own default.
public struct ComponentDefaults: Sendable, Equatable {
    // keep-sorted start
    public var agentApproval: AgentApprovalDefaults
    public var alertDialog: AlertDialogDefaults
    public var aspectRatio: AspectRatioDefaults
    public var avatar: AvatarDefaults
    public var avatarStack: AvatarStackDefaults
    public var badge: BadgeDefaults
    public var banner: BannerDefaults
    public var barList: BarListDefaults
    public var button: ButtonDefaults
    public var card: CardDefaults
    public var chart: ChartDefaults
    public var chip: ChipDefaults
    public var copyButton: CopyButtonDefaults
    public var dateTimePicker: DateTimePickerDefaults
    public var descriptionList: DescriptionListDefaults
    public var diffView: DiffViewDefaults
    public var fab: FabDefaults
    public var icon: IconDefaults
    public var iconButton: IconButtonDefaults
    public var mediaCard: MediaCardDefaults
    public var meter: MeterDefaults
    public var nativeSelect: NativeSelectDefaults
    public var progressRing: ProgressRingDefaults
    public var rating: RatingDefaults
    public var skeleton: SkeletonDefaults
    public var sources: SourcesDefaults
    public var sparkline: SparklineDefaults
    public var spinner: SpinnerDefaults
    public var splitButton: SplitButtonDefaults
    public var stack: StackDefaults
    public var statusDot: StatusDotDefaults
    public var steps: StepsDefaults
    public var tagInput: TagInputDefaults
    public var text: TextDefaults
    public var thumbnail: ThumbnailDefaults
    public var toast: ToastDefaults
    public var toggleGroup: ToggleGroupDefaults
    public var tracker: TrackerDefaults
    // keep-sorted end

    public init(
        // keep-sorted start
        agentApproval: AgentApprovalDefaults = AgentApprovalDefaults(),
        alertDialog: AlertDialogDefaults = AlertDialogDefaults(),
        aspectRatio: AspectRatioDefaults = AspectRatioDefaults(),
        avatar: AvatarDefaults = AvatarDefaults(),
        avatarStack: AvatarStackDefaults = AvatarStackDefaults(),
        badge: BadgeDefaults = BadgeDefaults(),
        banner: BannerDefaults = BannerDefaults(),
        barList: BarListDefaults = BarListDefaults(),
        button: ButtonDefaults = ButtonDefaults(),
        card: CardDefaults = CardDefaults(),
        chart: ChartDefaults = ChartDefaults(),
        chip: ChipDefaults = ChipDefaults(),
        copyButton: CopyButtonDefaults = CopyButtonDefaults(),
        dateTimePicker: DateTimePickerDefaults = DateTimePickerDefaults(),
        descriptionList: DescriptionListDefaults = DescriptionListDefaults(),
        diffView: DiffViewDefaults = DiffViewDefaults(),
        fab: FabDefaults = FabDefaults(),
        icon: IconDefaults = IconDefaults(),
        iconButton: IconButtonDefaults = IconButtonDefaults(),
        mediaCard: MediaCardDefaults = MediaCardDefaults(),
        meter: MeterDefaults = MeterDefaults(),
        nativeSelect: NativeSelectDefaults = NativeSelectDefaults(),
        progressRing: ProgressRingDefaults = ProgressRingDefaults(),
        rating: RatingDefaults = RatingDefaults(),
        skeleton: SkeletonDefaults = SkeletonDefaults(),
        sources: SourcesDefaults = SourcesDefaults(),
        sparkline: SparklineDefaults = SparklineDefaults(),
        spinner: SpinnerDefaults = SpinnerDefaults(),
        splitButton: SplitButtonDefaults = SplitButtonDefaults(),
        stack: StackDefaults = StackDefaults(),
        statusDot: StatusDotDefaults = StatusDotDefaults(),
        steps: StepsDefaults = StepsDefaults(),
        tagInput: TagInputDefaults = TagInputDefaults(),
        text: TextDefaults = TextDefaults(),
        thumbnail: ThumbnailDefaults = ThumbnailDefaults(),
        toast: ToastDefaults = ToastDefaults(),
        toggleGroup: ToggleGroupDefaults = ToggleGroupDefaults(),
        tracker: TrackerDefaults = TrackerDefaults()
        // keep-sorted end
    ) {
        self.agentApproval = agentApproval
        self.alertDialog = alertDialog
        self.aspectRatio = aspectRatio
        self.avatar = avatar
        self.avatarStack = avatarStack
        self.badge = badge
        self.banner = banner
        self.barList = barList
        self.button = button
        self.card = card
        self.chart = chart
        self.chip = chip
        self.copyButton = copyButton
        self.dateTimePicker = dateTimePicker
        self.descriptionList = descriptionList
        self.diffView = diffView
        self.fab = fab
        self.icon = icon
        self.iconButton = iconButton
        self.mediaCard = mediaCard
        self.meter = meter
        self.nativeSelect = nativeSelect
        self.progressRing = progressRing
        self.rating = rating
        self.skeleton = skeleton
        self.sources = sources
        self.sparkline = sparkline
        self.spinner = spinner
        self.splitButton = splitButton
        self.stack = stack
        self.statusDot = statusDot
        self.steps = steps
        self.tagInput = tagInput
        self.text = text
        self.thumbnail = thumbnail
        self.toast = toast
        self.toggleGroup = toggleGroup
        self.tracker = tracker
    }

    /// Returns these defaults with every non-nil option from `inner` overriding this one's.
    public func merging(_ inner: ComponentDefaults) -> ComponentDefaults {
        ComponentDefaults(
            agentApproval: AgentApprovalDefaults(
                tone: inner.agentApproval.tone ?? agentApproval.tone
            ),
            alertDialog: AlertDialogDefaults(tone: inner.alertDialog.tone ?? alertDialog.tone),
            aspectRatio: AspectRatioDefaults(ratio: inner.aspectRatio.ratio ?? aspectRatio.ratio),
            avatar: AvatarDefaults(size: inner.avatar.size ?? avatar.size),
            avatarStack: AvatarStackDefaults(size: inner.avatarStack.size ?? avatarStack.size),
            badge: badge.merging(inner.badge),
            banner: banner.merging(inner.banner),
            barList: BarListDefaults(
                tone: inner.barList.tone ?? barList.tone,
                size: inner.barList.size ?? barList.size
            ),
            button: button.merging(inner.button),
            card: card.merging(inner.card),
            chart: ChartDefaults(variant: inner.chart.variant ?? chart.variant),
            chip: chip.merging(inner.chip),
            copyButton: CopyButtonDefaults(
                variant: inner.copyButton.variant ?? copyButton.variant,
                size: inner.copyButton.size ?? copyButton.size
            ),
            dateTimePicker: DateTimePickerDefaults(
                size: inner.dateTimePicker.size ?? dateTimePicker.size
            ),
            descriptionList: DescriptionListDefaults(
                layout: inner.descriptionList.layout ?? descriptionList.layout
            ),
            diffView: DiffViewDefaults(layout: inner.diffView.layout ?? diffView.layout),
            fab: FabDefaults(
                size: inner.fab.size ?? fab.size,
                tone: inner.fab.tone ?? fab.tone
            ),
            icon: IconDefaults(size: inner.icon.size ?? icon.size),
            iconButton: iconButton.merging(inner.iconButton),
            mediaCard: MediaCardDefaults(layout: inner.mediaCard.layout ?? mediaCard.layout),
            meter: MeterDefaults(tone: inner.meter.tone ?? meter.tone),
            nativeSelect: NativeSelectDefaults(size: inner.nativeSelect.size ?? nativeSelect.size),
            progressRing: ProgressRingDefaults(size: inner.progressRing.size ?? progressRing.size),
            rating: RatingDefaults(size: inner.rating.size ?? rating.size),
            skeleton: SkeletonDefaults(shape: inner.skeleton.shape ?? skeleton.shape),
            sources: SourcesDefaults(variant: inner.sources.variant ?? sources.variant),
            sparkline: SparklineDefaults(
                variant: inner.sparkline.variant ?? sparkline.variant,
                tone: inner.sparkline.tone ?? sparkline.tone
            ),
            spinner: SpinnerDefaults(size: inner.spinner.size ?? spinner.size),
            splitButton: SplitButtonDefaults(
                variant: inner.splitButton.variant ?? splitButton.variant,
                size: inner.splitButton.size ?? splitButton.size
            ),
            stack: StackDefaults(layout: inner.stack.layout ?? stack.layout),
            statusDot: StatusDotDefaults(
                size: inner.statusDot.size ?? statusDot.size,
                tone: inner.statusDot.tone ?? statusDot.tone
            ),
            steps: StepsDefaults(layout: inner.steps.layout ?? steps.layout),
            tagInput: TagInputDefaults(size: inner.tagInput.size ?? tagInput.size),
            text: text.merging(inner.text),
            thumbnail: ThumbnailDefaults(ratio: inner.thumbnail.ratio ?? thumbnail.ratio),
            toast: ToastDefaults(tone: inner.toast.tone ?? toast.tone),
            toggleGroup: ToggleGroupDefaults(size: inner.toggleGroup.size ?? toggleGroup.size),
            tracker: TrackerDefaults(size: inner.tracker.size ?? tracker.size)
        )
    }
}

/// Provides component option defaults to its subtree, merging with any outer `AcmeDefaults`.
public struct AcmeDefaults<Content: View>: View {
    private let value: ComponentDefaults
    private let content: Content

    @Environment(\.acmeDefaults) private var outer

    public init(_ value: ComponentDefaults, @ViewBuilder content: () -> Content) {
        self.value = value
        self.content = content()
    }

    public var body: some View {
        content.environment(\.acmeDefaults, outer.merging(value))
    }
}

public extension View {
    /// Applies component defaults to this view subtree, merging with any outer defaults.
    func acmeDefaults(_ defaults: ComponentDefaults) -> some View {
        AcmeDefaults(defaults) { self }
    }
}
