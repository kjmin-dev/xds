import SwiftUI

public struct AcmeWheelOption: Sendable, Hashable, Identifiable {
    public var id: String { value }
    public let value: String
    public let label: String
    public let disabled: Bool

    public init(value: String, label: String, disabled: Bool = false) {
        self.value = value
        self.label = label
        self.disabled = disabled
    }
}

/// Touch-native drum wheel picker backed by SwiftUI Picker with `.wheel` style on iOS.
public struct AcmeWheelPicker: View {
    private let label: String
    private let options: [AcmeWheelOption]
    private let value: String
    private let disabled: Bool
    private let onChange: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme

    public init(
        label: String,
        options: [AcmeWheelOption],
        value: String,
        disabled: Bool = false,
        onChange: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.options = options
        self.value = value
        self.disabled = disabled
        self.onChange = onChange
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        let selection = Binding<String>(
            get: { value },
            set: { next in
                guard !disabled else { return }
                if let match = options.first(where: { $0.value == next }), !match.disabled {
                    AcmeHaptics.selection()
                    onChange?(next)
                }
            }
        )

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            AcmeText(label, variant: .label, tone: disabled ? .secondary : .primary)

            Group {
                #if os(iOS)
                Picker(label, selection: selection) {
                    ForEach(options) { option in
                        SwiftUI.Text(option.label)
                            .foregroundStyle(option.disabled ? c.textSecondary : c.textPrimary)
                            .tag(option.value)
                    }
                }
                .pickerStyle(.wheel)
                .frame(height: 150)
                #else
                Picker(label, selection: selection) {
                    ForEach(options) { option in
                        SwiftUI.Text(option.label).tag(option.value)
                    }
                }
                #endif
            }
            .disabled(disabled)
            .background(c.backgroundSurface)
            .clipShape(shape)
            .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
            .accessibilityLabel(label)
        }
    }
}
