import SwiftUI

public struct AcmeTourStep: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let description: String

    public init(id: String, title: String, description: String) {
        self.id = id
        self.title = title
        self.description = description
    }
}

/// Guided onboarding coachmark sequence stepping users through key product workflows.
public struct AcmeTour: View {
    private let open: Bool
    private let steps: [AcmeTourStep]
    private let currentStep: Int
    private let skipLabel: String?
    private let previousLabel: String?
    private let nextLabel: String?
    private let finishLabel: String?
    private let onStepChange: ((Int) -> Void)?
    private let onOpenChange: ((Bool) -> Void)?
    private let onComplete: (() -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        open: Bool,
        steps: [AcmeTourStep],
        currentStep: Int = 0,
        skipLabel: String? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        finishLabel: String? = nil,
        onStepChange: ((Int) -> Void)? = nil,
        onOpenChange: ((Bool) -> Void)? = nil,
        onComplete: (() -> Void)? = nil
    ) {
        self.open = open
        self.steps = steps
        self.currentStep = currentStep
        self.skipLabel = skipLabel
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.finishLabel = finishLabel
        self.onStepChange = onStepChange
        self.onOpenChange = onOpenChange
        self.onComplete = onComplete
    }

    private var clampedStep: Int {
        guard !steps.isEmpty else { return 0 }
        return max(0, min(steps.count - 1, currentStep))
    }

    public var body: some View {
        if open, !steps.isEmpty {
            let c = theme.colors
            let step = steps[clampedStep]
            let isFirst = clampedStep == 0
            let isLast = clampedStep >= steps.count - 1
            let shape = RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)

            VStack(alignment: .leading, spacing: theme.space.s3) {
                HStack(spacing: theme.space.s2) {
                    AcmeBadge("\(clampedStep + 1) / \(steps.count)", tone: .accent)
                    Spacer()
                    AcmeButton(
                        skipLabel ?? labels.skip,
                        variant: .ghost,
                        size: .sm
                    ) {
                        onOpenChange?(false)
                    }
                }

                SwiftUI.Text(step.title)
                    .font(.system(size: theme.typography.heading.fontSize, weight: .semibold))
                    .foregroundStyle(c.tourText)

                SwiftUI.Text(step.description)
                    .font(.system(size: theme.typography.body.fontSize))
                    .foregroundStyle(c.textSecondary)

                HStack(spacing: theme.space.s2) {
                    AcmeButton(
                        previousLabel ?? labels.back,
                        variant: .secondary,
                        size: .sm,
                        disabled: isFirst
                    ) {
                        onStepChange?(max(0, clampedStep - 1))
                    }
                    Spacer()
                    if isLast {
                        AcmeButton(
                            finishLabel ?? labels.finish,
                            variant: .primary,
                            size: .sm
                        ) {
                            onComplete?()
                            onOpenChange?(false)
                        }
                    } else {
                        AcmeButton(
                            nextLabel ?? labels.nextPage,
                            variant: .primary,
                            size: .sm
                        ) {
                            onStepChange?(min(steps.count - 1, clampedStep + 1))
                        }
                    }
                }
            }
            .padding(theme.space.s4)
            .background(c.tourBackground)
            .clipShape(shape)
            .overlay(shape.strokeBorder(c.tourBorder, lineWidth: theme.border.widthThin))
            .acmeShadow(theme.shadow.overlay)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(step.title)
        }
    }
}
