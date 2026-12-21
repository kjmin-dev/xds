import SwiftUI

public enum AcmeNativeSelectSize: String, Sendable, Hashable, CaseIterable {
    case sm
    case md
    case lg
}

public struct AcmeNativeSelectOption: Sendable, Hashable, Identifiable {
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

/// Platform-native select control backed by SwiftUI Picker with semantic theme styling.
public struct AcmeNativeSelect: View {
    private let label: String
    private let options: [AcmeNativeSelectOption]
    private let value: String?
    private let placeholder: String?
    private let size: AcmeNativeSelectSize?
    private let disabled: Bool
    private let error: String?
    private let onChange: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        options: [AcmeNativeSelectOption],
        value: String? = nil,
        placeholder: String? = nil,
        size: AcmeNativeSelectSize? = nil,
        disabled: Bool = false,
        error: String? = nil,
        onChange: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.options = options
        self.value = value
        self.placeholder = placeholder
        self.size = size
        self.disabled = disabled
        self.error = error
        self.onChange = onChange
    }

    private var resolvedSize: AcmeNativeSelectSize {
        size ?? defaults.nativeSelect.size ?? .md
    }

    private var minHeight: CGFloat {
        switch resolvedSize {
        case .sm: theme.sizes.controlSm
        case .md: theme.sizes.controlMd
        case .lg: theme.sizes.controlLg
        }
    }

    private var selectedLabel: String {
        if let value, let match = options.first(where: { $0.value == value }) {
            return match.label
        }
        return placeholder ?? options.first?.label ?? ""
    }

    public var body: some View {
        let c = theme.colors
        let hasError = !(error?.isEmpty ?? true)
        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)

        let selection = Binding<String>(
            get: { value ?? "" },
            set: { next in
                guard !disabled, !next.isEmpty else { return }
                if let match = options.first(where: { $0.value == next }), !match.disabled {
                    AcmeHaptics.selection()
                    onChange?(next)
                }
            }
        )

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            AcmeText(label, variant: .label, tone: disabled ? .secondary : .primary)

            Menu {
                Picker(label, selection: selection) {
                    ForEach(options) { option in
                        SwiftUI.Text(option.label)
                            .tag(option.value)
                    }
                }
            } label: {
                HStack(spacing: theme.space.s2) {
                    AcmeText(
                        selectedLabel,
                        variant: .body,
                        tone: (value == nil || disabled) ? .secondary : .primary
                    )
                    Spacer()
                    AcmeIcon(.chevronsUpDown, size: .sm, color: c.textSecondary)
                }
                .padding(.horizontal, theme.space.s3)
                .frame(minHeight: minHeight)
                .background(disabled ? c.backgroundDisabled : c.backgroundSurface)
                .clipShape(shape)
                .overlay(
                    shape.strokeBorder(
                        hasError ? c.fieldBorderInvalid : c.fieldBorder,
                        lineWidth: hasError ? theme.border.widthThick : theme.border.widthThin
                    )
                )
            }
            .disabled(disabled)
            .accessibilityLabel(label)
            .accessibilityValue(selectedLabel)

            if let error, !error.isEmpty {
                AcmeText(error, variant: .detail, tone: .danger)
            }
        }
    }
}
