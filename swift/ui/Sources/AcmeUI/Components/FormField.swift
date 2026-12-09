import SwiftUI

/// Wraps a form control with a label, required indicator, description, and error message.
public struct AcmeFormField<Content: View>: View {
    private let label: String
    private let description: String?
    private let error: String?
    private let required: Bool
    private let disabled: Bool
    private let content: () -> Content

    @Environment(\.acmeTheme) private var theme

    public init(
        label: String,
        description: String? = nil,
        error: String? = nil,
        required: Bool = false,
        disabled: Bool = false,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.label = label
        self.description = description
        self.error = error
        self.required = required
        self.disabled = disabled
        self.content = content
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: theme.space.s1) {
            HStack(spacing: theme.space.s1) {
                AcmeText(label, variant: .label, tone: .primary)
                if required {
                    AcmeText("*", variant: .label, tone: .danger)
                }
            }
            content()
            if let description, error == nil {
                AcmeText(description, variant: .detail, tone: .secondary)
            }
            if let error {
                AcmeText(error, variant: .detail, tone: .danger)
            }
        }
        .opacity(disabled ? 0.6 : 1)
        .disabled(disabled)
    }
}
