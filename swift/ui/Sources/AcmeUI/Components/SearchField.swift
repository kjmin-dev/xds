import SwiftUI
import UIKit

/// Search input field with leading search icon, keyboard search key submit, and localized clear button.
public struct AcmeSearchField: View {
    private let label: String?
    @Binding private var value: String
    private let placeholder: String?
    private let disabled: Bool
    private let readOnly: Bool
    private let clearLabel: String?
    private let autoFocus: Bool
    private let onSubmit: (() -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight
    @State private var isFocused = false

    public init(
        label: String? = nil,
        value: Binding<String>,
        placeholder: String? = nil,
        disabled: Bool = false,
        readOnly: Bool = false,
        clearLabel: String? = nil,
        autoFocus: Bool = false,
        onSubmit: (() -> Void)? = nil
    ) {
        self.label = label
        self._value = value
        self.placeholder = placeholder
        self.disabled = disabled
        self.readOnly = readOnly
        self.clearLabel = clearLabel
        self.autoFocus = autoFocus
        self.onSubmit = onSubmit
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let borderColor = isFocused ? c.fieldBorderFocus : c.fieldBorder
        let borderWidth = isFocused ? theme.border.widthThick : theme.border.widthThin
        let background = inactive ? c.backgroundDisabled : c.fieldBackground
        let textColor = inactive ? c.textDisabled : c.fieldText
        let shape = Capsule()
        let uiFont = theme.resolvedUIFont(
            theme.typography.body,
            dynamicTypeSize: dynamicTypeSize,
            boldText: legibilityWeight == .bold
        )

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if let label {
                AcmeText.styled(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }

            HStack(spacing: theme.space.s2) {
                AcmeIcon(.search, size: .sm, color: inactive ? c.textDisabled : c.textTertiary)

                NativeSingleLineField(
                    text: $value,
                    placeholder: placeholder,
                    disabled: inactive,
                    readOnly: readOnly,
                    maxLength: nil,
                    traits: TextInputTraits(
                        autocapitalization: .none,
                        autocorrection: .no,
                        returnKeyType: .search
                    ),
                    font: uiFont,
                    textColor: UIColor(textColor),
                    placeholderColor: UIColor(c.fieldPlaceholder),
                    tintColor: UIColor(c.accentDefault),
                    autoFocus: autoFocus,
                    onFocusChange: { isFocused = $0 },
                    onSubmit: onSubmit
                )
                .frame(minHeight: theme.sizes.controlMd - theme.space.s4)

                if !value.isEmpty && !inactive && !readOnly {
                    AcmeIconButton(
                        icon: .x,
                        label: clearLabel ?? labels.clear,
                        variant: .ghost,
                        size: .sm
                    ) {
                        value = ""
                    }
                }
            }
            .padding(.horizontal, theme.space.s3)
            .frame(minHeight: theme.sizes.controlMd)
            .background(shape.fill(background))
            .overlay(shape.strokeBorder(borderColor, lineWidth: borderWidth))
        }
    }
}
