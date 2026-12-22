import AcmeUI
import SwiftUI

struct Tier4Section: View {
    @State private var wizardStep = 0
    @State private var selectValue: String? = "kr"
    @State private var wheelValue = "10:00"
    @State private var fabOpen = false
    @State private var tourOpen = true
    @State private var tourStep = 0
    @State private var lightboxOpen = false
    @State private var lightboxIndex = 0
    @State private var refreshing = false
    @State private var sortableItems = [
        AcmeSortableListItem(id: "a", label: "Design tokens", description: "Colors, typography, spacing"),
        AcmeSortableListItem(id: "b", label: "Core components", description: "Cross-platform primitives"),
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
                    AcmeAppShell(title: "Workspace") {
                        AcmeText("Main shell content area", variant: .body, tone: .secondary)
                            .padding(theme.space.s3)
                    }
                    .frame(height: 110)
                    .clipShape(RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                            .strokeBorder(theme.colors.borderDefault, lineWidth: theme.border.widthThin)
                    )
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
                            AcmeFormWizardStep(id: "s2", title: "Targets", description: "Select web and native clients."),
                            AcmeFormWizardStep(id: "s3", title: "Review", description: "Confirm and scaffold."),
                        ],
                        currentStep: wizardStep,
                        summary: "Step \(wizardStep + 1) ready",
                        onStepChange: { wizardStep = $0 },
                        onComplete: { wizardStep = 0 }
                    ) {
                        AcmeText("Configure options for step \(wizardStep + 1).", variant: .body, tone: .secondary)
                    }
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
                    AcmeTour(
                        open: tourOpen,
                        steps: [
                            AcmeTourStep(id: "t1", title: "Inspect tokens", description: "Switch light, dark, and contrast modes."),
                            AcmeTourStep(id: "t2", title: "Verify parity", description: "Every component shares the same contract."),
                        ],
                        currentStep: tourStep,
                        onStepChange: { tourStep = $0 },
                        onOpenChange: { tourOpen = $0 },
                        onComplete: { tourStep = 0 }
                    )
                    AcmeButton("Open Lightbox", variant: .secondary, size: .sm) {
                        lightboxOpen = true
                    }
                    AcmeLightbox(
                        open: lightboxOpen,
                        items: [
                            AcmeLightboxItem(id: "img1", src: "", alt: "Preview slide 1", caption: "Token overview"),
                            AcmeLightboxItem(id: "img2", src: "", alt: "Preview slide 2", caption: "Component contract"),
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

                    AcmePullToRefresh(refreshing: refreshing, onRefresh: { refreshing = false }) {
                        AcmeCard(title: "Activity feed") {
                            AcmeText("Pull down to refresh recent token updates.", variant: .detail, tone: .secondary)
                        }
                    }

                    AcmeWheelPicker(
                        label: "Reminder time",
                        options: [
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
