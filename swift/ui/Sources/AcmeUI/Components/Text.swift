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
    private let variant: TextVariantStyle?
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
        self.variant = variant.map(TextVariantStyle.builtIn)
        self.tone = tone
        self.colorOverride = nil
        self.alignment = alignment
        self.lineLimit = lineLimit
    }

    public init(
        _ text: String,
        variant: CustomTextVariant,
        tone: TextTone? = nil,
        alignment: TextAlignment = .leading,
        lineLimit: Int? = nil
    ) {
        self.content = text
        self.variant = .custom(variant)
        self.tone = tone
        self.colorOverride = nil
        self.alignment = alignment
        self.lineLimit = lineLimit
    }

    public init(
        _ text: String,
        variant: TextVariantStyle,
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

    public static func styled(
        _ text: String,
        variant: TextVariant? = nil,
        tone: TextTone? = nil,
        color: Color?,
        alignment: TextAlignment = .leading,
        lineLimit: Int? = nil
    ) -> AcmeText {
        AcmeText(
            text,
            variant: variant,
            tone: tone,
            color: color,
            alignment: alignment,
            lineLimit: lineLimit
        )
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
        self.variant = variant.map(TextVariantStyle.builtIn)
        self.tone = tone
        self.colorOverride = color
        self.alignment = alignment
        self.lineLimit = lineLimit
    }

    private var resolvedVariant: TextVariantStyle {
        variant ?? defaults.text.resolvedVariant() ?? .builtIn(.body)
    }

    private var resolvedTone: TextTone {
        tone ?? defaults.text.tone ?? .primary
    }

    private func resolvedColor(customColor: Color?) -> Color? {
        if let colorOverride { return colorOverride }
        if tone == nil, let customColor { return customColor }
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
        let look = resolveTextAppearance(resolvedVariant, theme: theme)
        let token = look.token
        let resolvedFont: Font = if look.mono {
            .system(size: token.fontSize, weight: token.weight, design: .monospaced)
        } else {
            theme.resolvedFont(
                token,
                dynamicTypeSize: dynamicTypeSize,
                boldText: legibilityWeight == .bold
            )
        }
        let base = SwiftUI.Text(content)
            .font(resolvedFont)
            .tracking(token.letterSpacing)
            .lineSpacing(theme.lineSpacing(for: token, dynamicTypeSize: dynamicTypeSize))
            .multilineTextAlignment(alignment)
            .lineLimit(lineLimit)

        if let color = resolvedColor(customColor: look.color) {
            base.foregroundStyle(color)
        } else {
            base
        }
    }
}
