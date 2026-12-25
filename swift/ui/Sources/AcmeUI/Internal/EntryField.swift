import SwiftUI
import UIKit

/// Composite editors share the native text system, including selection and code autofill.
struct EntryField<Leading: View, Trailing: View>: View {
    let label: String
    @Binding var text: String
    let description: String?
    let error: String?
    let disabled: Bool
    let traits: TextInputTraits
    let onCommit: (() -> Void)?
    @ViewBuilder let leading: () -> Leading
    @ViewBuilder let trailing: () -> Trailing
    @State private var focused = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight

    var body: some View {
        let inactive = disabled || !isEnabled
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md)
        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            AcmeText.styled(
                label, variant: .label, tone: .inherit,
                color: inactive ? c.textDisabled : c.textPrimary)
            HStack(spacing: theme.space.s2) {
                leading()
                NativeSingleLineField(
                    text: $text, placeholder: nil, disabled: inactive, readOnly: false,
                    maxLength: nil, traits: traits,
                    font: theme.resolvedUIFont(
                        theme.typography.body, dynamicTypeSize: dynamicTypeSize,
                        boldText: legibilityWeight == .bold),
                    textColor: UIColor(inactive ? c.textDisabled : c.fieldText),
                    placeholderColor: UIColor(c.fieldPlaceholder),
                    tintColor: UIColor(c.accentDefault), autoFocus: false,
                    onFocusChange: { next in
                        if focused && !next { onCommit?() }
                        focused = next
                    },
                    onSubmit: {
                        focused = false
                        onCommit?()
                    }
                )
                .frame(minHeight: theme.sizes.controlMd)
                .accessibilityLabel(label)
                .accessibilityHint(error ?? description ?? "")
                trailing()
            }
            .padding(.horizontal, theme.space.s3)
            .frame(minHeight: theme.sizes.controlMd)
            .background(shape.fill(inactive ? c.backgroundDisabled : c.fieldBackground))
            .overlay(
                shape.strokeBorder(
                    error != nil
                        ? c.fieldBorderInvalid : focused ? c.fieldBorderFocus : c.fieldBorder,
                    lineWidth: error != nil || focused
                        ? theme.border.widthThick : theme.border.widthThin))
            if let help = error ?? description {
                AcmeText(help, variant: .footnote, tone: error == nil ? .secondary : .danger)
            }
        }
    }
}
