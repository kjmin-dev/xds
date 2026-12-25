import SwiftUI

public struct SegmentedOption<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String

    public var id: Value { value }

    public init(value: Value, label: String) {
        self.value = value
        self.label = label
    }
}

/// Sliding pill control for switching between a small set of mutually exclusive views or modes.
public struct AcmeSegmentedControl<Value: Hashable & Sendable>: View {
    private let options: [SegmentedOption<Value>]
    @Binding private var value: Value
    private let fullWidth: Bool
    private let label: String?

    @Environment(\.acmeTheme) private var theme
    @Namespace private var selectionNamespace

    public init(
        options: [SegmentedOption<Value>],
        value: Binding<Value>,
        fullWidth: Bool = false,
        label: String? = nil
    ) {
        self.options = options
        self._value = value
        self.fullWidth = fullWidth
        self.label = label
    }

    public var body: some View {
        let c = theme.colors
        let outerShape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let innerRadius = max(theme.radius.sm, theme.radius.md - theme.space.s0_5)
        let innerShape = RoundedRectangle(cornerRadius: innerRadius, style: .continuous)

        HStack(spacing: theme.space.s1) {
            ForEach(options) { option in
                let isSelected = option.value == value
                SwiftUI.Button {
                    withAnimation(theme.fastSpring) {
                        value = option.value
                    }
                } label: {
                    AcmeText.styled(
                        option.label,
                        variant: .label,
                        tone: .inherit,
                        color: isSelected ? c.segmentedSelectedText : c.segmentedText,
                        lineLimit: 1
                    )
                    .padding(.horizontal, theme.space.s3)
                    .frame(
                        maxWidth: fullWidth ? .infinity : nil,
                        minHeight: theme.sizes.controlSm
                    )
                    .background {
                        if isSelected {
                            innerShape
                                .fill(c.segmentedSelectedBackground)
                                .overlay(
                                    innerShape.strokeBorder(
                                        c.segmentedSelectedBorder,
                                        lineWidth: theme.border.widthThin
                                    )
                                )
                                .acmeShadow(theme.shadow.subtle)
                                .matchedGeometryEffect(id: "segment", in: selectionNamespace)
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
            }
        }
        .padding(theme.space.s1)
        .background(outerShape.fill(c.segmentedTrack))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label ?? "")
    }
}
