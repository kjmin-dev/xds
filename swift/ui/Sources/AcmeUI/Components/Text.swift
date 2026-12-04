import SwiftUI

public enum TextVariant: String, Sendable, Hashable, CaseIterable {
    case display
    case title
    case heading
    case body
    case bodyStrong = "body-strong"
    case label
    case detail
    case footnote
}

public enum TextTone: String, Sendable, Hashable, CaseIterable {
    case primary
    case secondary
    case accent
    case danger
    case success
    case warning
    case inherit
}

/// Renders text in one of the design system's typographic roles and tones, honoring Dynamic Type
/// and Bold Text automatically.
public struct AcmeText: View {
    private let content: String
    private let variant: TextVariant?
    private let tone: TextTone?
    private let colorOverride: Color?
    private let alignment: TextAlignment
    private let lineLimit: Int?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight

    public init(
        _ text: String,
        variant: TextVariant? = nil,
        tone: TextTone? = nil,
        alignment: TextAlignment = .leading,
        lineLimit: Int? = nil
    ) {
        self.content = text
        self.variant = variant
        self.tone = tone
        self.colorOverride = nil
        self.alignment = alignment
        self.lineLimit = lineLimit
    }

    init(
        _ text: String,
        variant: TextVariant? = nil,
        tone: TextTone? = nil,
        color: Color?,
        alignment: TextAlignment = .leading,
        lineLimit: Int? = nil
    ) {
        self.content = text
        self.variant = variant
        self.tone = tone
        self.colorOverride = color
        self.alignment = alignment
        self.lineLimit = lineLimit
    }

    private var resolvedVariant: TextVariant {
        variant ?? defaults.text.variant ?? .body
    }

    private var resolvedTone: TextTone {
        tone ?? defaults.text.tone ?? .primary
    }

    private var role: TypographyToken {
        switch resolvedVariant {
        case .display: theme.typography.display
        case .title: theme.typography.title
        case .heading: theme.typography.heading
        case .body: theme.typography.body
        case .bodyStrong: theme.typography.bodyStrong
        case .label: theme.typography.label
        case .detail: theme.typography.detail
        case .footnote: theme.typography.footnote
        }
    }

    private var resolvedColor: Color? {
        if let colorOverride { return colorOverride }
        let c = theme.colors
        switch resolvedTone {
        case .primary: return c.textPrimary
        case .secondary: return c.textSecondary
        case .accent: return c.textAccent
        case .danger: return c.statusDanger
        case .success: return c.statusSuccess
        case .warning: return c.statusWarning
        case .inherit: return nil
        }
    }

    public var body: some View {
        let token = role
        let base = SwiftUI.Text(content)
            .font(
                theme.resolvedFont(
                    token,
                    dynamicTypeSize: dynamicTypeSize,
                    boldText: legibilityWeight == .bold
                )
            )
            .tracking(token.letterSpacing)
            .lineSpacing(theme.lineSpacing(for: token, dynamicTypeSize: dynamicTypeSize))
            .multilineTextAlignment(alignment)
            .lineLimit(lineLimit)

        if let resolvedColor {
            base.foregroundStyle(resolvedColor)
        } else {
            base
        }
    }
}
