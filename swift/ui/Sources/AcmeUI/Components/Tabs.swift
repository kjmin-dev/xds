import SwiftUI

public struct TabItem<Value: Hashable & Sendable>: Sendable, Identifiable {
    public let value: Value
    public let label: String
    public let icon: IconName?

    public var id: Value { value }

    public init(value: Value, label: String, icon: IconName? = nil) {
        self.value = value
        self.label = label
        self.icon = icon
    }
}

/// Underline tab strip with sliding active indicator.
public struct AcmeTabs<Value: Hashable & Sendable>: View {
    private let items: [TabItem<Value>]
    @Binding private var value: Value
    private let label: String?
    private let fullWidth: Bool

    @Environment(\.acmeTheme) private var theme
    @Namespace private var indicatorNamespace

    public init(
        items: [TabItem<Value>],
        value: Binding<Value>,
        label: String? = nil,
        fullWidth: Bool = false
    ) {
        self.items = items
        self._value = value
        self.label = label
        self.fullWidth = fullWidth
    }

    public var body: some View {
        let c = theme.colors

        let strip = HStack(spacing: fullWidth ? 0 : theme.space.s2) {
            ForEach(items) { item in
                let isSelected = item.value == value
                SwiftUI.Button {
                    withAnimation(theme.fastSpring) {
                        value = item.value
                    }
                } label: {
                    VStack(spacing: 0) {
                        HStack(spacing: theme.space.s1_5) {
                            if let icon = item.icon {
                                AcmeIcon(
                                    icon,
                                    size: .sm,
                                    color: isSelected ? c.tabsTextSelected : c.tabsText,
                                    filled: isSelected
                                )
                            }
                            AcmeText.styled(
                                item.label,
                                variant: .label,
                                tone: .inherit,
                                color: isSelected ? c.tabsTextSelected : c.tabsText,
                                lineLimit: 1
                            )
                        }
                        .padding(.horizontal, theme.space.s3)
                        .frame(maxWidth: fullWidth ? .infinity : nil, minHeight: theme.sizes.tab)

                        ZStack {
                            Rectangle()
                                .fill(.clear)
                                .frame(height: theme.border.widthThick)
                            if isSelected {
                                Rectangle()
                                    .fill(c.tabsIndicator)
                                    .frame(height: theme.border.widthThick)
                                    .matchedGeometryEffect(id: "tabIndicator", in: indicatorNamespace)
                            }
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
            }
        }
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(c.tabsBorder)
                .frame(height: theme.border.widthThin)
        }

        Group {
            if fullWidth {
                strip
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    strip
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label ?? "")
    }
}
