import SwiftUI

public enum AcmeSourcesVariant: String, Sendable, Hashable, CaseIterable {
    case inline
    case list
}

public struct AcmeSourceItem: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let title: String
    public let url: String?
    public let domain: String?
    public let snippet: String?

    public init(
        id: String,
        title: String,
        url: String? = nil,
        domain: String? = nil,
        snippet: String? = nil
    ) {
        self.id = id
        self.title = title
        self.url = url
        self.domain = domain
        self.snippet = snippet
    }
}

/// Displays inline citation pills or an expandable list of cited references with title, domain/URL, and optional snippet.
public struct AcmeSources: View {
    private let label: String
    private let items: [AcmeSourceItem]
    private let variant: AcmeSourcesVariant?
    private let onSelect: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        items: [AcmeSourceItem],
        variant: AcmeSourcesVariant? = nil,
        onSelect: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.items = items
        self.variant = variant
        self.onSelect = onSelect
    }

    private var resolvedVariant: AcmeSourcesVariant {
        variant ?? defaults.sources.variant ?? .inline
    }

    public var body: some View {
        let c = theme.colors

        VStack(alignment: .leading, spacing: theme.space.s2) {
            AcmeText(label, variant: .label, tone: .secondary)

            if resolvedVariant == .inline {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: theme.space.s1_5) {
                        ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                            inlinePill(index: index + 1, item: item, colors: c)
                        }
                    }
                }
            } else {
                VStack(alignment: .leading, spacing: theme.space.s2) {
                    ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                        listCard(index: index + 1, item: item, colors: c)
                    }
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    @ViewBuilder
    private func inlinePill(index: Int, item: AcmeSourceItem, colors c: ColorTokens) -> some View {
        let shape = Capsule()
        let content = HStack(spacing: theme.space.s1) {
            AcmeText("[\(index)]", variant: .footnote, tone: .accent)
            AcmeText(item.domain ?? item.title, variant: .footnote, tone: .primary, lineLimit: 1)
            if item.url != nil {
                AcmeIcon(.externalLink, size: .xs, color: c.textTertiary)
            }
        }
        .padding(.horizontal, theme.space.s2_5)
        .padding(.vertical, theme.space.s1)
        .background(c.chipBackground)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))

        if let onSelect {
            SwiftUI.Button {
                onSelect(item.id)
            } label: {
                content
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(index). \(item.title)")
        } else {
            content
                .accessibilityElement(children: .combine)
                .accessibilityLabel("\(index). \(item.title)")
        }
    }

    @ViewBuilder
    private func listCard(index: Int, item: AcmeSourceItem, colors c: ColorTokens) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
        let card = HStack(alignment: .top, spacing: theme.space.s2) {
            AcmeText("[\(index)]", variant: .label, tone: .accent)
            VStack(alignment: .leading, spacing: 2) {
                AcmeText(item.title, variant: .bodyStrong, tone: .primary)
                if let domain = item.domain, !domain.isEmpty {
                    AcmeText(domain, variant: .footnote, tone: .secondary)
                } else if let url = item.url, !url.isEmpty {
                    AcmeText(url, variant: .footnote, tone: .secondary, lineLimit: 1)
                }
                if let snippet = item.snippet, !snippet.isEmpty {
                    AcmeText(snippet, variant: .detail, tone: .secondary, lineLimit: 2)
                }
            }
            Spacer(minLength: 0)
            if item.url != nil {
                AcmeIcon(.externalLink, size: .xs, color: c.textTertiary)
            }
        }
        .padding(theme.space.s2_5)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(c.backgroundSurface)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))

        if let onSelect {
            SwiftUI.Button {
                onSelect(item.id)
            } label: {
                card
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(index). \(item.title)")
        } else {
            card
                .accessibilityElement(children: .combine)
                .accessibilityLabel("\(index). \(item.title)")
        }
    }
}
