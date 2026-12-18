import SwiftUI

public enum DescriptionListLayout: String, Sendable, Hashable, CaseIterable {
    case stacked
    case horizontal
    case grid
}

public struct DescriptionItem: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let term: String
    public let description: String

    public init(id: String? = nil, term: String, description: String) {
        self.id = id ?? term
        self.term = term
        self.description = description
    }
}

/// Displays structured term-and-description metadata pairs in stacked, horizontal, or grid layout.
public struct AcmeDescriptionList: View {
    private let items: [DescriptionItem]
    private let layout: DescriptionListLayout?
    private let columns: Int

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        items: [DescriptionItem],
        layout: DescriptionListLayout? = nil,
        columns: Int = 2
    ) {
        self.items = items
        self.layout = layout
        self.columns = columns
    }

    private var resolvedLayout: DescriptionListLayout {
        layout ?? defaults.descriptionList.layout ?? .stacked
    }

    public var body: some View {
        let c = theme.colors

        switch resolvedLayout {
        case .grid:
            let count = max(1, min(3, columns))
            let gridColumns = Array(repeating: GridItem(.flexible(), spacing: theme.space.s4, alignment: .topLeading), count: count)
            LazyVGrid(columns: gridColumns, alignment: .leading, spacing: theme.space.s4) {
                ForEach(items) { item in
                    VStack(alignment: .leading, spacing: theme.space.s1) {
                        AcmeText(item.term, variant: .detail, tone: .secondary)
                        AcmeText(item.description, variant: .body, tone: .primary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityElement(children: .combine)
                }
            }
        case .horizontal:
            VStack(alignment: .leading, spacing: theme.space.s2) {
                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                    let isLast = index == items.count - 1
                    VStack(spacing: theme.space.s2) {
                        HStack(alignment: .firstTextBaseline, spacing: theme.space.s4) {
                            AcmeText(item.term, variant: .detail, tone: .secondary)
                            Spacer(minLength: theme.space.s2)
                            AcmeText(item.description, variant: .body, tone: .primary, alignment: .trailing)
                        }
                        if !isLast {
                            Rectangle()
                                .fill(c.borderDefault)
                                .frame(height: theme.border.widthThin)
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
        case .stacked:
            VStack(alignment: .leading, spacing: theme.space.s3) {
                ForEach(items) { item in
                    VStack(alignment: .leading, spacing: theme.space.s1) {
                        AcmeText(item.term, variant: .detail, tone: .secondary)
                        AcmeText(item.description, variant: .body, tone: .primary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityElement(children: .combine)
                }
            }
        }
    }
}
