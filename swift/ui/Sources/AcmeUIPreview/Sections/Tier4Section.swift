import AcmeUI
import SwiftUI

struct Tier4Section: View {
    @State private var wizardStep = 0
    @State private var selectValue: String? = "kr"
    @State private var wheelValue = "10:00"
    @State private var fabOpen = false
    @State private var tourOpen = false
    @State private var tourStep = 0
    @State private var lightboxOpen = false
    @State private var lightboxIndex = 0
    @State private var refreshing = false
    @State private var sortableItems = [
        AcmeSortableListItem(id: "a", label: "Design tokens", description: "Colors, typography, spacing"),
        AcmeSortableListItem(id: "b", label: "Core components", description: "Cross-platform primitives"),
        AcmeSortableListItem(id: "fixed", label: "Contract check", description: "Always third", disabled: true),
        AcmeSortableListItem(id: "c", label: "Design preview", description: "Visual regression suite"),
    ]
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        PreviewSection("Tier 4 Layout, Modality & Touch") {
            VStack(alignment: .leading, spacing: theme.space.s5) {
                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Stack & AspectRatio", variant: .label, tone: .secondary)
                    AcmeStack(layout: .horizontal, gap: .sm, align: .center) {
                        AcmeBadge("16:9", tone: .accent)
                        AcmeBadge("Tokenized", tone: .neutral)
                        AcmeBadge("Responsive", tone: .success)
                    }
                    AcmeAspectRatio(ratio: .r16x9) {
                        ZStack {
                            theme.colors.backgroundBase
                            AcmeText("16:9 AspectRatio container", variant: .detail, tone: .secondary)
                        }
                    }
                    .clipShape(RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous))
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("AppShell", variant: .label, tone: .secondary)
                    AppShellSpecimen()
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("NativeSelect", variant: .label, tone: .secondary)
                    AcmeNativeSelect(
                        label: "Region",
                        options: [
                            AcmeNativeSelectOption(value: "kr", label: "Seoul (ap-northeast-2)"),
                            AcmeNativeSelectOption(value: "jp", label: "Tokyo (ap-northeast-1)"),
                            AcmeNativeSelectOption(value: "us", label: "Oregon (us-west-2)"),
                        ],
                        value: selectValue,
                        onChange: { selectValue = $0 }
                    )
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Spoiler", variant: .label, tone: .secondary)
                    AcmeSpoiler(label: "Release notes", maxLines: 2) {
                        AcmeText(
                            "Tier 4 introduces responsive layout shells, media lightboxes, guided form wizards, onboarding tours, sortable lists, and touch-native controls including floating action buttons, pull-to-refresh, swipeable rows, and wheel pickers.",
                            variant: .body,
                            tone: .secondary
                        )
                    }
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("FormWizard", variant: .label, tone: .secondary)
                    AcmeFormWizard(
                        label: "Project setup",
                        steps: [
                            AcmeFormWizardStep(id: "s1", title: "Basics", description: "Choose a workspace name."),
                            AcmeFormWizardStep(id: "s2", title: "Targets", description: "Select web and native clients.", optional: true),
                            AcmeFormWizardStep(id: "s3", title: "Review", description: "Confirm and scaffold."),
                        ],
                        currentStep: wizardStep,
                        summary: "Step \(wizardStep + 1) ready",
                        onStepChange: { wizardStep = $0 },
                        onComplete: { wizardStep = 0 }
                    ) {
                        AcmeText("Configure options for step \(wizardStep + 1).", variant: .body, tone: .secondary)
                    }
                    .acmeTourTarget("tour-wizard")
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("SortableList", variant: .label, tone: .secondary)
                    AcmeSortableList(
                        label: "Build stages",
                        items: sortableItems,
                        onReorder: { ids in
                            let byId = Dictionary(uniqueKeysWithValues: sortableItems.map { ($0.id, $0) })
                            sortableItems = ids.compactMap { byId[$0] }
                        }
                    )
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Tour & Lightbox", variant: .label, tone: .secondary)
                    HStack(spacing: theme.space.s2) {
                        AcmeButton("Start the tour", variant: .secondary, size: .sm) {
                            tourStep = 0
                            tourOpen = true
                        }
                        AcmeButton("Switch theme", variant: .ghost, size: .sm) {}
                            .acmeTourTarget("tour-theme")
                    }
                    AcmeTour(
                        open: tourOpen,
                        steps: [
                            AcmeTourStep(
                                id: "theme", title: "Inspect tokens",
                                description: "Switch light, dark, and contrast modes.",
                                target: "tour-theme"),
                            AcmeTourStep(
                                id: "wizard", title: "Fill in a form",
                                description: "The tour scrolls to what it points at.",
                                target: "tour-wizard"),
                            AcmeTourStep(
                                id: "parity", title: "Verify parity",
                                description: "Every component shares the same contract."),
                        ],
                        currentStep: tourStep,
                        onStepChange: { tourStep = $0 },
                        onOpenChange: { tourOpen = $0 }
                    )
                    AcmeButton("Open Lightbox", variant: .secondary, size: .sm) {
                        lightboxOpen = true
                    }
                    AcmeLightbox(
                        open: lightboxOpen,
                        items: [
                            AcmeLightboxItem(id: "img1", alt: "Preview slide 1", caption: "Token overview"),
                            AcmeLightboxItem(id: "img2", alt: "Preview slide 2", caption: "Component contract"),
                        ],
                        index: lightboxIndex,
                        onIndexChange: { lightboxIndex = $0 },
                        onOpenChange: { lightboxOpen = $0 }
                    )
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Touch-only: Fab, SwipeableRow, PullToRefresh, WheelPicker", variant: .label, tone: .secondary)
                    AcmeSwipeableRow(
                        label: "Inbox message",
                        leadingActions: [AcmeSwipeAction(id: "pin", label: "Pin", tone: .accent, icon: .pin)],
                        trailingActions: [AcmeSwipeAction(id: "delete", label: "Delete", tone: .danger, icon: .trash)],
                        onAction: { _ in }
                    ) {
                        AcmeListRow(title: "Design review", description: "Swipe left or right for actions")
                    }

                    AcmePullToRefresh(refreshing: refreshing, onRefresh: { refreshing = true }) {
                        AcmeCard(title: "Activity feed") {
                            AcmeText("Pull down to refresh recent token updates.", variant: .detail, tone: .secondary)
                        }
                    }
                    .frame(height: theme.space.s16 * 2)
                    .task(id: refreshing) {
                        guard refreshing else { return }
                        try? await Task.sleep(for: .seconds(1))
                        refreshing = false
                    }

                    AcmeWheelPicker(
                        label: "Reminder time",
                        options: [
                            AcmeWheelOption(value: "08:00", label: "8:00 AM", disabled: true),
                            AcmeWheelOption(value: "09:00", label: "9:00 AM"),
                            AcmeWheelOption(value: "10:00", label: "10:00 AM"),
                            AcmeWheelOption(value: "11:00", label: "11:00 AM"),
                        ],
                        value: wheelValue,
                        onChange: { wheelValue = $0 }
                    )

                    HStack {
                        Spacer()
                        AcmeFab(
                            icon: .plus,
                            label: "Quick actions",
                            actions: [
                                AcmeFabAction(id: "note", label: "New note", icon: .fileText),
                                AcmeFabAction(id: "task", label: "New task", icon: .check),
                            ],
                            open: fabOpen,
                            onOpenChange: { fabOpen = $0 },
                            onAction: { _ in }
                        )
                    }
                }
            }
        }
    }
}

/// A shell small enough for a page, in the size class chosen above it.
private struct AppShellSpecimen: View {
    @State private var sizeClass = "compact"
    @State private var place = "home"
    @State private var drawerOpen = false
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.space.s2) {
            AcmeSegmentedControl(
                options: [
                    SegmentedOption(value: "compact", label: "Compact"),
                    SegmentedOption(value: "medium", label: "Medium"),
                    SegmentedOption(value: "expanded", label: "Expanded"),
                ],
                value: $sizeClass,
                label: "Size class"
            )
            AcmeAppShell(
                topBar: AnyView(
                    HStack {
                        AcmeIconButton(icon: .menu, label: "Open drawer", variant: .ghost, size: .sm) {
                            drawerOpen = true
                        }
                        AcmeText("Workspace", variant: .bodyStrong)
                        Spacer()
                    }
                    .padding(theme.space.s2)
                ),
                sidebar: AnyView(
                    AcmeSidebar(sections: previewSidebarSections, value: $place, label: "Places")),
                navigationRail: AnyView(icons(axis: .vertical)),
                tabBar: AnyView(icons(axis: .horizontal)),
                drawer: AnyView(places(["Account", "Help", "Sign out"])),
                drawerOpen: drawerOpen,
                sizeClass: AcmeAppShellSizeClass(rawValue: sizeClass) ?? .auto,
                onDrawerOpenChange: { drawerOpen = $0 }
            ) {
                AcmeText("Main content", tone: .secondary).padding(theme.space.s4)
            }
            .frame(height: theme.space.s16 * 4)
            .clipShape(RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                    .strokeBorder(theme.colors.borderDefault, lineWidth: theme.border.widthThin)
            )
        }
    }

    private func places(_ names: [String]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(names, id: \.self) { AcmeListRow(title: $0, onPress: {}) }
        }
        .frame(width: theme.space.s16 * 2 + theme.space.s8)
    }

    private func icons(axis: Axis) -> some View {
        let layout = axis == .vertical ? AnyLayout(VStackLayout()) : AnyLayout(HStackLayout())
        return layout {
            ForEach([IconName.house, .search, .settings], id: \.self) { icon in
                AcmeIconButton(icon: icon, label: icon.rawValue, variant: .ghost, size: .sm) {}
                    .frame(maxWidth: axis == .horizontal ? .infinity : nil)
            }
        }
        .padding(theme.space.s1)
    }
}
