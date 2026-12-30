import AcmeUI
import SwiftUI

public enum DesignPreviewSection: String, Sendable, Hashable, CaseIterable, Identifiable {
    // keep-sorted start
    case buttons
    case carousel
    case checkboxGroup = "checkbox-group"
    case colorPicker = "color-picker"
    case colors
    case containers
    case controls
    case extended
    case feedback
    case fields
    case fileUpload = "file-upload"
    case icons
    case navigation
    case navigationRail = "navigation-rail"
    case numberField = "number-field"
    case overlays
    case pinInput = "pin-input"
    case progressRing = "progress-ring"
    case rating
    case sidebar
    case sizes
    case steps = "steps"
    case tier1
    case tier2
    case tier3
    case tier4
    case toggleGroup = "toggle-group"
    case typography
    // keep-sorted end

    public var id: String { rawValue }
}

public enum DesignPreviewOverlay: String, Sendable, Hashable, CaseIterable, Identifiable {
    // keep-sorted start
    case combobox
    case datepicker
    case daterange
    case dialog
    case lightbox
    case menu
    case popover
    case select
    case sheet
    case timepicker
    case toast
    case tour
    // keep-sorted end

    public var id: String { rawValue }
}

/// Complete design system preview showcasing every token, component, and open overlay state.
public struct DesignPreview: View {
    private let section: DesignPreviewSection?
    private let openOverlay: DesignPreviewOverlay?
    private let scrolls: Bool
    private let onBack: (() -> Void)?
    private let onToggleTheme: (() -> Void)?
    private let extraButtonVariants: [CustomButtonVariant]
    private let locale: String?
    private let layoutDirection: LayoutDirection?

    @Environment(\.acmeTheme) private var theme
    @State private var previewMonth = CalendarDate(
        year: previewReferenceDate.year,
        month: previewReferenceDate.month,
        day: 1
    )
    @State private var comboQuery = ""

    public init(
        section: DesignPreviewSection? = nil,
        openOverlay: DesignPreviewOverlay? = nil,
        scrolls: Bool = true,
        onBack: (() -> Void)? = nil,
        onToggleTheme: (() -> Void)? = nil,
        extraButtonVariants: [CustomButtonVariant] = [],
        locale: String? = nil,
        layoutDirection: LayoutDirection? = nil
    ) {
        self.section = section
        self.openOverlay = openOverlay
        self.scrolls = scrolls
        self.onBack = onBack
        self.onToggleTheme = onToggleTheme
        self.extraButtonVariants = extraButtonVariants
        self.locale = locale
        self.layoutDirection = layoutDirection
    }

    public var body: some View {
        let content = previewContent
        if let locale, let layoutDirection {
            content
                .acmeLabels(locale: locale, applyDirection: false)
                .environment(\.layoutDirection, layoutDirection)
        } else if let locale {
            content.acmeLabels(locale: locale, applyDirection: true)
        } else if let layoutDirection {
            content.environment(\.layoutDirection, layoutDirection)
        } else {
            content
        }
    }

    @ViewBuilder
    private var previewContent: some View {
        let c = theme.colors

        ZStack {
            c.backgroundBase.ignoresSafeArea()

            VStack(spacing: 0) {
                AcmeTopBar(title: "Design Preview", onBack: onBack, surface: .solid) {
                    if let onToggleTheme {
                        AcmeIconButton(
                            icon: .sunMoon,
                            label: "Toggle theme",
                            variant: .ghost,
                            size: .sm,
                            action: onToggleTheme
                        )
                    }
                }
                .acmeTourTarget("preview-bar")

                if scrolls {
                    ScrollView(.vertical) {
                        sectionsBody
                    }
                } else {
                    sectionsBody
                }
            }

            if let openOverlay {
                overlaySpecimen(openOverlay)
            }
        }
    }

    private var sectionsBody: some View {
        VStack(alignment: .leading, spacing: theme.space.s6) {
            if let section {
                sectionView(section)
            } else {
                ColorsSection()
                TypographySection()
                SizesSection()
                ButtonsSection(extraVariants: extraButtonVariants)
                ToggleGroupSection()
                ControlsSection()
                CheckboxGroupSection()
                NumberFieldSection()
                PinInputSection()
                StepsSection()

                FieldsSection()
                FileUploadSection()
                FeedbackSection()
                RatingSection()
                ColorPickerSection()
                CarouselSection()
                ProgressRingSection()
                ContainersSection()
                NavigationSection()
                NavigationRailSection()
                SidebarSection()
                OverlaysSection()
                ExtendedComponentsSection()
                Tier1Section()
                Tier2Section()
                Tier3Section()
                Tier4Section()
                IconsSection()
            }
        }
        .padding(theme.space.s4)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private func sectionView(_ section: DesignPreviewSection) -> some View {
        switch section {
        case .colors: ColorsSection()
        case .typography: TypographySection()
        case .sizes: SizesSection()
        case .buttons: ButtonsSection(extraVariants: extraButtonVariants)
        case .toggleGroup: ToggleGroupSection()
        case .controls: ControlsSection()
        case .checkboxGroup: CheckboxGroupSection()
        case .numberField: NumberFieldSection()
        case .pinInput: PinInputSection()
        case .steps: StepsSection()

        case .fields: FieldsSection()
        case .fileUpload: FileUploadSection()
        case .feedback: FeedbackSection()
        case .rating: RatingSection()
        case .colorPicker: ColorPickerSection()
        case .carousel: CarouselSection()
        case .progressRing: ProgressRingSection()
        case .containers: ContainersSection()
        case .navigation: NavigationSection()
        case .navigationRail: NavigationRailSection()
        case .sidebar: SidebarSection()
        case .overlays: OverlaysSection()
        case .extended: ExtendedComponentsSection()
        case .tier1: Tier1Section()
        case .tier2: Tier2Section()
        case .tier3: Tier3Section()
        case .tier4: Tier4Section()
        case .icons: IconsSection()
        }
    }

    @ViewBuilder
    private func overlaySpecimen(_ overlay: DesignPreviewOverlay) -> some View {
        switch overlay {
        case .sheet:
            AcmeBottomSheetOverlay(title: "Share workspace", surface: .solid, onDismiss: {}) {
                VStack(alignment: .leading, spacing: theme.space.s3) {
                    AcmeText("Invite teammates to inspect tokens and components.", variant: .body, tone: .secondary)
                    AcmeButton("Copy invite link", variant: .primary, fullWidth: true) {}
                }
                .padding(.horizontal, theme.space.s4)
            }
        case .dialog:
            AcmeDialogOverlay(
                title: "Archive project?",
                description: "Archived projects stay read-only until restored.",
                onClose: {},
                content: { EmptyView() },
                actions: {
                    AcmeButton("Cancel", variant: .ghost, size: .sm) {}
                    AcmeButton("Archive", variant: .danger, size: .sm) {}
                }
            )
        case .lightbox:
            AcmeLightbox(
                open: true,
                items: [
                    AcmeLightboxItem(id: "tokens", alt: "Token overview", caption: "Token overview"),
                    AcmeLightboxItem(id: "contract", alt: "Component contract"),
                ],
                index: 0
            )
            .environment(\.acmeInlineOverlays, true)
        case .menu:
            AcmeBottomSheetOverlay(title: "Actions", onDismiss: {}) {
                AcmeMenuList(
                    items: [
                        MenuItem(label: "Edit", icon: .pencil) {},
                        MenuItem(label: "Duplicate", icon: .copy) {},
                        MenuItem(label: "Delete", icon: .trash, role: .danger) {},
                    ],
                    onSelect: {}
                )
            }
        case .popover:
            AcmeBottomSheetOverlay(title: "Details", onDismiss: {}) {
                AcmeText(
                    "Contextual popover content presented in a touch sheet.",
                    variant: .body,
                    tone: .secondary
                )
                .padding(.horizontal, theme.space.s4)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        case .select:
            AcmeBottomSheetOverlay(title: "Country", onDismiss: {}) {
                VStack(spacing: 0) {
                    AcmeListRow(title: "South Korea", selected: true, onPress: {}) {
                        AcmeIcon(.check, size: .sm, color: theme.colors.accentDefault)
                    }
                    AcmeListRow(title: "Japan", onPress: {})
                    AcmeListRow(title: "United States", onPress: {})
                }
            }
        case .combobox:
            AcmeBottomSheetOverlay(title: "City", onDismiss: {}) {
                VStack(spacing: theme.space.s3) {
                    AcmeSearchField(value: $comboQuery, placeholder: "Search cities")
                        .padding(.horizontal, theme.space.s4)
                    VStack(spacing: 0) {
                        AcmeListRow(title: "Seoul", selected: true, onPress: {}) {
                            AcmeIcon(.check, size: .sm, color: theme.colors.accentDefault)
                        }
                        AcmeListRow(title: "Busan", onPress: {})
                        AcmeListRow(title: "Tokyo", onPress: {})
                    }
                }
            }
        case .datepicker:
            AcmeBottomSheetOverlay(title: "Release date", onDismiss: {}) {
                AcmeDatePickerCalendarContent(
                    displayedMonth: $previewMonth,
                    selected: previewReferenceDate,
                    today: previewReferenceDate,
                    onSelect: { _ in }
                )
            }
        case .daterange:
            AcmeBottomSheetOverlay(title: "Sprint window", onDismiss: {}) {
                AcmeDateRangeCalendarContent(
                    months: [
                        CalendarDate(year: previewReferenceDate.year, month: previewReferenceDate.month, day: 1),
                        CalendarDate(year: previewReferenceDate.year, month: previewReferenceDate.month, day: 1).addingMonths(1),
                    ],
                    start: previewReferenceDate,
                    end: CalendarDate(year: 2026, month: 12, day: 19),
                    today: previewReferenceDate,
                    onSelectDay: { _ in },
                    onDone: {}
                )
            }
        case .timepicker:
            AcmeBottomSheetOverlay(title: "Standup time", onDismiss: {}) {
                VStack(spacing: 0) {
                    AcmeListRow(title: "9:30 AM", onPress: {})
                    AcmeListRow(title: "10:00 AM", onPress: {})
                    AcmeListRow(title: "10:30 AM", selected: true, onPress: {}) {
                        AcmeIcon(.check, size: .sm, color: theme.colors.accentDefault)
                    }
                    AcmeListRow(title: "11:00 AM", onPress: {})
                }
            }
        case .toast:
            VStack {
                Spacer()
                AcmeToastBanner(message: "Saved to design system.", actionLabel: "Undo") {}
                    .padding(theme.space.s4)
            }
        case .tour:
            AcmeTour(
                open: true,
                steps: [
                    AcmeTourStep(
                        id: "bar", title: "Go back",
                        description: "The bar takes you back, and switches the theme.",
                        target: "preview-bar"),
                    AcmeTourStep(id: "end", title: "That is all", description: "Look around."),
                ]
            )
            .environment(\.acmeInlineOverlays, true)
        }
    }
}
