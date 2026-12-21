import SwiftUI

public enum AcmeBarListTone: String, Sendable, Hashable, CaseIterable {
    case accent
    case neutral
    case success
    case warning
    case danger
}

public enum AcmeBarListSize: String, Sendable, Hashable, CaseIterable {
    case sm
    case md
}

public struct AcmeBarListItem: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let value: Double
    public let formattedValue: String?

    public init(
        id: String,
        label: String,
        value: Double,
        formattedValue: String? = nil
    ) {
        self.id = id
        self.label = label
        self.value = value
        self.formattedValue = formattedValue
    }
}

/// Horizontal proportional ranking bars pairing each item label with a relative bar width and value.
public struct AcmeBarList: View {
    private let label: String
    private let items: [AcmeBarListItem]
    private let max: Double?
    private let tone: AcmeBarListTone?
    private let size: AcmeBarListSize?
    private let showValues: Bool
    private let sort: Bool
    private let onSelect: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        items: [AcmeBarListItem],
        max: Double? = nil,
        tone: AcmeBarListTone? = nil,
        size: AcmeBarListSize? = nil,
        showValues: Bool = true,
        sort: Bool = false,
        onSelect: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.items = items
        self.max = max
        self.tone = tone
        self.size = size
        self.showValues = showValues
        self.sort = sort
        self.onSelect = onSelect
    }

    private var resolvedTone: AcmeBarListTone {
        tone ?? defaults.barList.tone ?? .accent
    }

    private var resolvedSize: AcmeBarListSize {
        size ?? defaults.barList.size ?? .md
    }

    private var fillColor: Color {
        let c = theme.colors
        switch resolvedTone {
        case .accent: return c.barListFill
        case .neutral: return c.barListTrack
        case .success: return c.statusSuccessSubtle
        case .warning: return c.statusWarningSubtle
        case .danger: return c.statusDangerSubtle
        }
    }

    private var rowMinHeight: CGFloat {
        resolvedSize == .sm ? 28 : 36
    }

    private var textVariant: TextVariant {
        resolvedSize == .sm ? .detail : .body
    }

    private static func formatNumber(_ value: Double) -> String {
        if value.isFinite && value.rounded() == value && abs(value) < 1e15 {
            return String(Int64(value))
        }
        return String(value)
    }

    public var body: some View {
        let c = theme.colors
        let ordered = sort ? items.sorted { $0.value > $1.value } : items
        let peak: Double = {
            if let max, max.isFinite, max > 0 {
                return max
            }
            return ordered.reduce(0.0) { acc, item in
                item.value.isFinite ? Swift.max(acc, item.value) : acc
            }
        }()

        VStack(alignment: .leading, spacing: theme.space.s2) {
            ForEach(ordered) { item in
                let safeValue = item.value.isFinite ? Swift.max(0.0, item.value) : 0.0
                let ratio = peak > 0 ? Swift.min(1.0, Swift.max(0.0, safeValue / peak)) : 0.0
                let displayValue = item.formattedValue ?? Self.formatNumber(item.value)

                if let onSelect {
                    SwiftUI.Button {
                        onSelect(item.id)
                    } label: {
                        rowContent(item: item, ratio: ratio, displayValue: displayValue, colors: c)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(item.label), \(displayValue)")
                } else {
                    rowContent(item: item, ratio: ratio, displayValue: displayValue, colors: c)
                        .accessibilityElement(children: .combine)
                        .accessibilityLabel("\(item.label), \(displayValue)")
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private func rowContent(
        item: AcmeBarListItem,
        ratio: Double,
        displayValue: String,
        colors c: ColorTokens
    ) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius.sm, style: .continuous)

        return ZStack(alignment: .leading) {
            GeometryReader { proxy in
                shape
                    .fill(fillColor)
                    .frame(width: proxy.size.width * CGFloat(ratio), height: proxy.size.height)
            }
            .accessibilityHidden(true)

            HStack(spacing: theme.space.s2) {
                AcmeText(
                    item.label,
                    variant: textVariant,
                    tone: .inherit,
                    color: c.textPrimary,
                    lineLimit: 1
                )
                Spacer(minLength: 0)
                if showValues {
                    AcmeText(
                        displayValue,
                        variant: textVariant,
                        tone: .inherit,
                        color: c.textSecondary,
                        lineLimit: 1
                    )
                }
            }
            .padding(.horizontal, theme.space.s2)
            .padding(.vertical, theme.space.s1)
        }
        .frame(minHeight: rowMinHeight)
        .clipShape(shape)
        .contentShape(shape)
    }
}
