import SwiftUI

public enum StepsLayout: String, CaseIterable, Sendable { case horizontal, vertical }
public struct StepItem: Identifiable, Sendable {
    public let value: String
    public let label: String
    public let description: String?
    public let completed: Bool
    public let disabled: Bool
    public let error: String?
    public var id: String { value }
    public init(
        value: String, label: String, description: String? = nil, completed: Bool = false,
        disabled: Bool = false, error: String? = nil
    ) {
        self.value = value
        self.label = label
        self.description = description
        self.completed = completed
        self.disabled = disabled
        self.error = error
    }
}
public struct AcmeSteps: View {
    private let label: String
    private let steps: [StepItem]
    private let value: String?
    private let layout: StepsLayout?
    private let completedLabel: String?
    private let onChange: ((String) -> Void)?
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.acmeLabels) private var labels
    public init(
        label: String, steps: [StepItem], value: String?, layout: StepsLayout? = nil,
        completedLabel: String? = nil, onChange: ((String) -> Void)? = nil
    ) {
        precondition(
            Set(steps.map(\.value)).count == steps.count
                && (value == nil || steps.contains { $0.value == value }))
        self.label = label
        self.steps = steps
        self.value = value
        self.layout = layout
        self.completedLabel = completedLabel
        self.onChange = onChange
    }
    public var body: some View {
        Group {
            if (layout ?? defaults.steps.layout ?? .horizontal) == .horizontal {
                ScrollView(.horizontal) {
                    HStack(alignment: .top, spacing: theme.space.s4) { rows }
                }
            } else {
                VStack(alignment: .leading, spacing: theme.space.s4) { rows }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
    private var rows: some View {
        ForEach(Array(steps.enumerated()), id: \.element.id) { index, item in
            let selected = value == item.value
            let rowContent = HStack(alignment: .top, spacing: theme.space.s2) {
                indicator(item, index: index)
                    .frame(width: theme.sizes.controlMd, height: theme.sizes.controlMd)
                    .overlay(
                        Circle().strokeBorder(
                            selected ? theme.colors.borderFocus : theme.colors.borderStrong,
                            lineWidth: selected
                                ? theme.border.widthThick : theme.border.widthThin)
                    )
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: theme.space.s1) {
                    AcmeText.styled(
                        item.label, variant: .label, tone: .inherit,
                        color: item.disabled ? theme.colors.textDisabled : theme.colors.textPrimary
                    )
                    .frame(
                        minHeight: onChange == nil ? nil : theme.sizes.targetMin,
                        alignment: .leading)
                    if item.completed && item.error == nil {
                        AcmeText(
                            completedLabel ?? labels.stepCompleted, variant: .detail,
                            tone: .secondary)
                    }
                    if let description = item.description {
                        AcmeText(description, variant: .detail, tone: .secondary)
                    }
                    if let error = item.error { AcmeText(error, variant: .detail, tone: .danger) }
                }
            }
            if let onChange {
                SwiftUI.Button {
                    onChange(item.value)
                } label: {
                    rowContent
                }
                .buttonStyle(.plain)
                .disabled(item.disabled)
                .accessibilityAddTraits(selected ? .isSelected : [])
            } else {
                rowContent
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
    }
    @ViewBuilder
    private func indicator(_ item: StepItem, index: Int) -> some View {
        if item.completed && item.error == nil {
            AcmeIcon(.check, size: .sm, color: theme.colors.textPrimary)
        } else {
            AcmeText(item.error != nil ? "!" : String(index + 1), variant: .body, tone: .primary)
        }
    }

}
