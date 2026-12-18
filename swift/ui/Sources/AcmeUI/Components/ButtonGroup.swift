import SwiftUI

public enum ButtonGroupOrientation: String, Sendable, Hashable, CaseIterable {
    case horizontal
    case vertical
}

/// Groups related buttons in a row or column with shared spacing or joined borders.
public struct AcmeButtonGroup<Content: View>: View {
    private let label: String?
    private let orientation: ButtonGroupOrientation
    private let attached: Bool
    private let content: Content

    @Environment(\.acmeTheme) private var theme

    public init(
        label: String? = nil,
        orientation: ButtonGroupOrientation = .horizontal,
        attached: Bool = false,
        @ViewBuilder content: () -> Content
    ) {
        self.label = label
        self.orientation = orientation
        self.attached = attached
        self.content = content()
    }

    public var body: some View {
        let spacing: CGFloat = attached ? 0 : theme.space.s2
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        Group {
            if orientation == .vertical {
                VStack(alignment: .leading, spacing: spacing) {
                    content
                }
            } else {
                HStack(alignment: .center, spacing: spacing) {
                    content
                }
            }
        }
        .modifier(AttachedGroupModifier(attached: attached, shape: shape, borderColor: theme.colors.borderDefault, borderWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .modifier(OptionalAccessibilityLabelModifier(label: label))
    }
}

private struct AttachedGroupModifier: ViewModifier {
    let attached: Bool
    let shape: RoundedRectangle
    let borderColor: Color
    let borderWidth: CGFloat

    func body(content: Content) -> some View {
        if attached {
            content
                .clipShape(shape)
                .overlay(shape.strokeBorder(borderColor, lineWidth: borderWidth))
        } else {
            content
        }
    }
}

private struct OptionalAccessibilityLabelModifier: ViewModifier {
    let label: String?

    func body(content: Content) -> some View {
        if let label {
            content.accessibilityLabel(label)
        } else {
            content
        }
    }
}
