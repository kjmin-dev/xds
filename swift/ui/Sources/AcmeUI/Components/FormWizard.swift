import SwiftUI
import UIKit

public struct AcmeFormWizardStep: Sendable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let description: String?
    /// Said and shown beside the title.
    public let optional: Bool

    public init(id: String, title: String, description: String? = nil, optional: Bool = false) {
        self.id = id
        self.title = title
        self.description = description
        self.optional = optional
    }
}

/// Multi-step guided form shell with step progress, per-step validation gating, and navigation actions.
public struct AcmeFormWizard<Content: View>: View {
    private let label: String
    private let steps: [AcmeFormWizardStep]
    private let currentStep: Int
    private let canAdvance: Bool
    private let previousLabel: String?
    private let nextLabel: String?
    private let completeLabel: String?
    private let summary: String?
    private let onStepChange: ((Int) -> Void)?
    private let onComplete: (() -> Void)?
    private let content: () -> Content

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String,
        steps: [AcmeFormWizardStep],
        currentStep: Int,
        canAdvance: Bool = true,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        completeLabel: String? = nil,
        summary: String? = nil,
        onStepChange: ((Int) -> Void)? = nil,
        onComplete: (() -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.label = label
        self.steps = steps
        self.currentStep = currentStep
        self.canAdvance = canAdvance
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
        self.completeLabel = completeLabel
        self.summary = summary
        self.onStepChange = onStepChange
        self.onComplete = onComplete
        self.content = content
    }

    private var clampedStep: Int {
        guard !steps.isEmpty else { return 0 }
        return max(0, min(steps.count - 1, currentStep))
    }

    private var progress: String {
        labels.formatStepProgress(clampedStep + 1, of: steps.count)
    }

    private var isFirst: Bool { clampedStep == 0 }
    private var isLast: Bool { clampedStep >= max(0, steps.count - 1) }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: theme.space.s4) {
            VStack(alignment: .leading, spacing: theme.space.s2) {
                HStack(spacing: theme.space.s2) {
                    AcmeText(label, variant: .heading, tone: .primary)
                    Spacer()
                    if !steps.isEmpty {
                        AcmeBadge("\(clampedStep + 1) / \(steps.count)", tone: .accent)
                            .accessibilityElement(children: .ignore)
                            .accessibilityLabel(progress)
                    }
                }

                if !steps.isEmpty {
                    HStack(spacing: theme.space.s1_5) {
                        ForEach(Array(steps.enumerated()), id: \.element.id) { index, _ in
                            Capsule()
                                .fill(index <= clampedStep ? c.accentDefault : c.borderDefault)
                                .frame(height: theme.space.s1)
                        }
                    }
                    .accessibilityHidden(true)

                    let active = steps[clampedStep]
                    HStack(alignment: .firstTextBaseline, spacing: theme.space.s2) {
                        AcmeText(active.title, variant: .bodyStrong, tone: .primary)
                        if active.optional {
                            AcmeText(labels.optional, variant: .footnote, tone: .secondary)
                        }
                    }
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(.isHeader)
                    if let description = active.description, !description.isEmpty {
                        AcmeText(description, variant: .detail, tone: .secondary)
                    }
                }
            }

            content()

            if let summary, !summary.isEmpty {
                AcmeText(summary, variant: .detail, tone: .secondary)
            }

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
                        completeLabel ?? labels.complete,
                        variant: .primary,
                        size: .sm,
                        disabled: !canAdvance
                    ) {
                        onComplete?()
                    }
                } else {
                    AcmeButton(
                        nextLabel ?? labels.next,
                        variant: .primary,
                        size: .sm,
                        disabled: !canAdvance
                    ) {
                        onStepChange?(min(steps.count - 1, clampedStep + 1))
                    }
                }
            }
        }
        .padding(theme.space.s4)
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
        .onChange(of: clampedStep) { _, step in
            UIAccessibility.post(
                notification: .announcement, argument: "\(progress): \(steps[step].title)")
        }
    }
}

public extension AcmeFormWizard where Content == EmptyView {
    init(
        label: String,
        steps: [AcmeFormWizardStep],
        currentStep: Int,
        canAdvance: Bool = true,
        previousLabel: String? = nil,
        nextLabel: String? = nil,
        completeLabel: String? = nil,
        summary: String? = nil,
        onStepChange: ((Int) -> Void)? = nil,
        onComplete: (() -> Void)? = nil
    ) {
        self.init(
            label: label,
            steps: steps,
            currentStep: currentStep,
            canAdvance: canAdvance,
            previousLabel: previousLabel,
            nextLabel: nextLabel,
            completeLabel: completeLabel,
            summary: summary,
            onStepChange: onStepChange,
            onComplete: onComplete,
            content: { EmptyView() }
        )
    }
}
