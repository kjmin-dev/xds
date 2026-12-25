import SwiftUI

public struct BreadcrumbItem: Identifiable {
    public let id: String
    public let label: String
    public let action: (() -> Void)?

    public init(id: String? = nil, label: String, action: (() -> Void)? = nil) {
        self.id = id ?? label
        self.label = label
        self.action = action
    }
}

/// Hierarchical navigation trail naming the current location and its ancestors.
public struct AcmeBreadcrumb: View {
    private let items: [BreadcrumbItem]
    private let label: String?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(items: [BreadcrumbItem], label: String? = nil) {
        self.items = items
        self.label = label
    }

    public var body: some View {
        let c = theme.colors

        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: theme.space.s1_5) {
                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                    let isLast = index == items.count - 1
                    if isLast || item.action == nil {
                        AcmeText.styled(
                            item.label,
                            variant: isLast ? .label : .detail,
                            tone: .inherit,
                            color: isLast ? c.breadcrumbCurrent : c.textSecondary,
                            lineLimit: 1
                        )
                        .accessibilityAddTraits(isLast ? .isSelected : [])
                    } else if let action = item.action {
                        SwiftUI.Button(action: action) {
                            AcmeText.styled(
                                item.label,
                                variant: .detail,
                                tone: .inherit,
                                color: c.textSecondary,
                                lineLimit: 1
                            )
                            .frame(minHeight: theme.sizes.targetMin)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }

                    if !isLast {
                        AcmeIcon(
                            .chevronRight,
                            size: .xs,
                            color: c.breadcrumbSeparator,
                            directional: true
                        )
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label ?? labels.breadcrumb)
    }
}
