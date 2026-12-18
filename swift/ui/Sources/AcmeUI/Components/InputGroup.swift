import SwiftUI

/// Combines a text input with leading or trailing text addons inside one bordered frame.
public struct AcmeInputGroup<Content: View>: View {
    private let startAddon: String?
    private let endAddon: String?
    private let disabled: Bool
    private let invalid: Bool
    private let content: Content

    @Environment(\.acmeTheme) private var theme

    public init(
        startAddon: String? = nil,
        endAddon: String? = nil,
        disabled: Bool = false,
        invalid: Bool = false,
        @ViewBuilder content: () -> Content
    ) {
        self.startAddon = startAddon
        self.endAddon = endAddon
        self.disabled = disabled
        self.invalid = invalid
        self.content = content()
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let borderColor = invalid ? c.fieldBorderInvalid : c.fieldBorder
        let borderWidth = invalid ? theme.border.widthThick : theme.border.widthThin
        let backgroundColor = disabled ? c.backgroundDisabled : c.fieldBackground

        HStack(spacing: 0) {
            if let startAddon {
                addonView(startAddon)
                Rectangle()
                    .fill(c.borderDefault)
                    .frame(width: theme.border.widthThin)
            }

            content
                .frame(maxWidth: .infinity, minHeight: theme.sizes.controlMd, alignment: .leading)
                .disabled(disabled)

            if let endAddon {
                Rectangle()
                    .fill(c.borderDefault)
                    .frame(width: theme.border.widthThin)
                addonView(endAddon)
            }
        }
        .fixedSize(horizontal: false, vertical: true)
        .background(shape.fill(backgroundColor))
        .clipShape(shape)
        .overlay(shape.strokeBorder(borderColor, lineWidth: borderWidth))
    }

    private func addonView(_ text: String) -> some View {
        AcmeText(text, variant: .detail, tone: .secondary)
            .padding(.horizontal, theme.space.s3)
            .frame(maxHeight: .infinity)
            .background(theme.colors.controlDefault)
    }
}
