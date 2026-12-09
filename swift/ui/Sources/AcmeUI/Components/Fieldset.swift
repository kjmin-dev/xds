import SwiftUI

/// Groups related form controls under a visible legend with optional description and error.
public struct AcmeFieldset<Content: View>: View {
    private let legend: String
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let content: () -> Content

    @Environment(\.acmeTheme) private var theme

    public init(
        legend: String,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.legend = legend
        self.description = description
        self.error = error
        self.disabled = disabled
        self.content = content
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let borderColor = error != nil ? c.fieldBorderInvalid : c.borderDefault

        VStack(alignment: .leading, spacing: theme.space.s3) {
            AcmeText(legend, variant: .bodyStrong, tone: .primary)
            if let description {
                AcmeText(description, variant: .detail, tone: .secondary)
            }
            content()
            if let error {
                AcmeText(error, variant: .detail, tone: .danger)
            }
        }
        .padding(theme.space.s4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(
            shape.strokeBorder(borderColor, lineWidth: theme.border.widthThin)
        )
        .opacity(disabled ? 0.6 : 1)
        .disabled(disabled)
    }
}
