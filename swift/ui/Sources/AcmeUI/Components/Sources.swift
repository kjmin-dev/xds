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

extension AcmeSourceItem {
    /// The domain a source is known by: its own, or the host of its address.
    var shownDomain: String? {
        if let domain, !domain.isEmpty { return domain }
        guard let url, let host = URL(string: url)?.host(), !host.isEmpty else { return nil }
        return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }

    /// Whether there is more to show than the title, which a citation is announced with.
    var hasPreview: Bool {
        shownDomain != nil || snippet?.isEmpty == false
    }

    func spokenName(index: Int) -> String {
        ["\(index)", title, shownDomain].compactMap { $0 }.joined(separator: ", ")
    }
}

/// Displays inline citation pills or an expandable list of cited references with title, domain/URL, and optional snippet.
/// A long press on an inline citation shows its source in a sheet.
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
                            SourceCitation(index: index + 1, item: item, onSelect: onSelect)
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
    private func listCard(index: Int, item: AcmeSourceItem, colors c: ColorTokens) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)
        let card = HStack(alignment: .top, spacing: theme.space.s2) {
            AcmeText("[\(index)]", variant: .label, tone: .accent)
            VStack(alignment: .leading, spacing: 2) {
                AcmeText(item.title, variant: .bodyStrong, tone: .primary)
                if let domain = item.shownDomain {
                    AcmeText(domain, variant: .footnote, tone: .secondary, lineLimit: 1)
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
            .accessibilityLabel(item.spokenName(index: index))
        } else {
            card
                .accessibilityElement(children: .combine)
                .accessibilityLabel(item.spokenName(index: index))
        }
    }
}

/// An inline citation: a press selects its source, and a long press shows it in a sheet.
struct SourceCitation: View {
    let index: Int
    let item: AcmeSourceItem
    let onSelect: ((String) -> Void)?

    @State private var previews = false
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    var body: some View {
        if item.hasPreview {
            pill
                .longPressOpens($previews)
                .accessibilityAction(named: SwiftUI.Text(labels.preview)) { previews = true }
                .background(
                    AcmeBottomSheet(open: $previews, title: item.title) {
                        CitationPreview(item: item)
                    }
                )
        } else {
            pill
        }
    }

    @ViewBuilder
    private var pill: some View {
        let c = theme.colors
        let shape = Capsule()
        let content = HStack(spacing: theme.space.s1) {
            AcmeText("[\(index)]", variant: .footnote, tone: .accent)
            AcmeText(item.shownDomain ?? item.title, variant: .footnote, tone: .primary, lineLimit: 1)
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
            .accessibilityLabel(item.spokenName(index: index))
        } else {
            content
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(item.spokenName(index: index))
        }
    }
}

/// What the sheet of a citation says under its title.
private struct CitationPreview: View {
    let item: AcmeSourceItem

    @Environment(\.acmeTheme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.space.s1) {
            if let domain = item.shownDomain {
                AcmeText(domain, variant: .footnote, tone: .secondary)
            }
            if let snippet = item.snippet, !snippet.isEmpty {
                AcmeText(snippet, variant: .body, tone: .primary)
            }
        }
        .padding(.horizontal, theme.space.s4)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
