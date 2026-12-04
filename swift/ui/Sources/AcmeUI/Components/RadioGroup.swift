import SwiftUI

public struct RadioOption<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String
    public let description: String?
    public let disabled: Bool

    public var id: Value { value }

    public init(
        value: Value,
        label: String,
        description: String? = nil,
        disabled: Bool = false
    ) {
        self.value = value
        self.label = label
        self.description = description
        self.disabled = disabled
    }
}

/// Mutually exclusive radio options with group label and optional error message.
public struct AcmeRadioGroup<Value: Hashable & Sendable>: View {
    private let label: String?
    private let options: [RadioOption<Value>]
    @Binding private var value: Value
    private let error: String?
    private let disabled: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String? = nil,
        options: [RadioOption<Value>],
        value: Binding<Value>,
        error: String? = nil,
        disabled: Bool = false
    ) {
        self.label = label
        self.options = options
        self._value = value
        self.error = error
        self.disabled = disabled
    }

    public var body: some View {
        let c = theme.colors
        let groupDisabled = disabled || !isEnabled
        let side = theme.sizes.radio

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if let label {
                AcmeText(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: groupDisabled ? c.textDisabled : c.textPrimary
                )
            }

            VStack(alignment: .leading, spacing: theme.space.s1) {
                ForEach(options) { option in
                    let isSelected = option.value == value
                    let rowDisabled = groupDisabled || option.disabled

                    SwiftUI.Button {
                        value = option.value
                    } label: {
                        HStack(alignment: .center, spacing: theme.space.s2_5) {
                            ZStack {
                                Circle()
                                    .fill(rowDisabled ? c.radioDisabledBackground : .clear)
                                    .frame(width: side, height: side)
                                Circle()
                                    .strokeBorder(
                                        rowDisabled
                                            ? c.radioDisabledBackground
                                            : (isSelected ? c.radioBorderChecked : c.radioBorder),
                                        lineWidth: theme.border.widthThick
                                    )
                                    .frame(width: side, height: side)
                                if isSelected {
                                    Circle()
                                        .fill(rowDisabled ? c.radioDisabledDot : c.radioDot)
                                        .frame(width: side * 0.48, height: side * 0.48)
                                }
                            }

                            VStack(alignment: .leading, spacing: theme.space.s0_5) {
                                AcmeText(
                                    option.label,
                                    variant: .body,
                                    tone: .inherit,
                                    color: rowDisabled ? c.textDisabled : c.textPrimary
                                )
                                if let desc = option.description {
                                    AcmeText(
                                        desc,
                                        variant: .footnote,
                                        tone: .inherit,
                                        color: rowDisabled ? c.textDisabled : c.textSecondary
                                    )
                                }
                            }
                            Spacer(minLength: 0)
                        }
                        .frame(minHeight: theme.sizes.targetMin)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .disabled(rowDisabled)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(option.label)
                    .accessibilityValue(isSelected ? "Selected" : "Not selected")
                    .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
                }
            }

            if let error {
                AcmeText(error, variant: .footnote, tone: .danger)
            }
        }
    }
}
