import SwiftUI

/// Single expandable/collapsible disclosure panel.
public struct AcmeCollapsible<Content: View>: View {
    private let title: String
    private let open: Bool?
    private let defaultOpen: Bool
    private let disabled: Bool
    private let onOpenChange: ((Bool) -> Void)?
    private let content: () -> Content

    @State private var uncontrolledOpen: Bool
    @Environment(\.acmeTheme) private var theme

    public init(
        title: String,
        open: Bool? = nil,
        defaultOpen: Bool = false,
        disabled: Bool = false,
        onOpenChange: ((Bool) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.title = title
        self.open = open
        self.defaultOpen = defaultOpen
        self.disabled = disabled
        self.onOpenChange = onOpenChange
        self.content = content
        self._uncontrolledOpen = State(initialValue: defaultOpen)
    }

    private var isOpen: Bool {
        open ?? uncontrolledOpen
    }

    private func toggle() {
        guard !disabled else { return }
        let next = !isOpen
        if open == nil {
            uncontrolledOpen = next
        }
        onOpenChange?(next)
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: 0) {
            SwiftUI.Button(action: toggle) {
                HStack(spacing: theme.space.s2) {
                    AcmeText(title, variant: .bodyStrong, tone: .primary)
                    Spacer()
                    AcmeIcon(
                        isOpen ? .chevronUp : .chevronDown,
                        size: .sm,
                        color: c.accordionIcon
                    )
                }
                .padding(.horizontal, theme.space.s3)
                .padding(.vertical, theme.space.s3)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(disabled)
            .opacity(disabled ? 0.5 : 1)

            if isOpen {
                Rectangle()
                    .fill(c.accordionBorder)
                    .frame(height: theme.border.widthThin)
                content()
                    .padding(theme.space.s3)
            }
        }
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(
            shape.strokeBorder(c.accordionBorder, lineWidth: theme.border.widthThin)
        )
    }
}
