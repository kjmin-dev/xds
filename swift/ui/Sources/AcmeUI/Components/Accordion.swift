import SwiftUI

public struct AccordionItem<Body: View>: Identifiable {
    public let value: String
    public let title: String
    public let description: String?
    public let content: () -> Body

    public var id: String { value }

    public init(
        value: String,
        title: String,
        description: String? = nil,
        @ViewBuilder content: @escaping () -> Body
    ) {
        self.value = value
        self.title = title
        self.description = description
        self.content = content
    }
}

/// Expandable disclosure list. Only draws a closed item's body once expanded (matching touch clients).
public struct AcmeAccordion<ItemBody: View>: View {
    private let items: [AccordionItem<ItemBody>]
    @Binding private var expanded: Set<String>
    private let multiple: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        items: [AccordionItem<ItemBody>],
        expanded: Binding<Set<String>>,
        multiple: Bool = false
    ) {
        self.items = items
        self._expanded = expanded
        self.multiple = multiple
    }

    private func toggle(_ value: String) {
        withAnimation(
            theme.animation(theme.motion.easingStandard, duration: theme.motion.durationNormal)
        ) {
            if expanded.contains(value) {
                expanded.remove(value)
            } else if multiple {
                expanded.insert(value)
            } else {
                expanded = [value]
            }
        }
    }

    public var body: some View {
        let c = theme.colors
        VStack(spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                let isOpen = expanded.contains(item.value)
                VStack(alignment: .leading, spacing: 0) {
                    SwiftUI.Button {
                        toggle(item.value)
                    } label: {
                        HStack(spacing: theme.space.s3) {
                            VStack(alignment: .leading, spacing: theme.space.s0_5) {
                                AcmeText(item.title, variant: .bodyStrong, tone: .primary)
                                if let description = item.description {
                                    AcmeText(description, variant: .footnote, tone: .secondary)
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)

                            AcmeIcon(.chevronDown, size: .sm, color: c.accordionIcon)
                                .rotationEffect(.degrees(isOpen ? 180 : 0))
                        }
                        .padding(.vertical, theme.space.s3)
                        .padding(.horizontal, theme.space.s4)
                        .frame(minHeight: theme.sizes.listRow)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(AccordionHeaderButtonStyle(theme: theme))
                    .accessibilityValue(isOpen ? labels.stateExpanded : labels.stateCollapsed)

                    if isOpen {
                        item.content()
                            .padding(.horizontal, theme.space.s4)
                            .padding(.bottom, theme.space.s4)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                if index < items.count - 1 {
                    Rectangle()
                        .fill(c.accordionBorder)
                        .frame(height: theme.border.widthThin)
                }
            }
        }
        .background(
            RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
                .fill(c.backgroundSurface)
        )
        .clipShape(RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: theme.radius.lg, style: .continuous)
                .strokeBorder(c.accordionBorder, lineWidth: theme.border.widthThin)
        )
    }
}

private struct AccordionHeaderButtonStyle: ButtonStyle {
    let theme: AcmeThemeData

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(
                configuration.isPressed
                    ? theme.colors.accordionHeaderBackgroundPressed
                    : .clear
            )
    }
}
