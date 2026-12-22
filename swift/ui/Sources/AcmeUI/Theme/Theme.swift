import CoreText
import SwiftUI
import UIKit

/// What the components under an `AcmeTheme` draw with: the token values of a theme, in a color
/// mode and for an input device. An app's own views read the same values with
/// `@Environment(\.acmeTheme)`: `theme.colors.textSecondary`, `theme.space.s4`.
public struct AcmeThemeData: Sendable, Equatable {
    public let tokens: ThemeTokens
    public let colorScheme: ColorScheme
    public let input: Input
    public let contrast: Contrast
    public let density: Density
    public let reducedMotion: Bool
    public let fontFamily: String?

    public init(
        tokens: ThemeTokens = defaultTheme,
        colorScheme: ColorScheme = .light,
        input: Input = .touch,
        contrast: Contrast = .standard,
        density: Density = .comfortable,
        reducedMotion: Bool = false,
        fontFamily: String? = nil
    ) {
        self.tokens = tokens
        self.colorScheme = colorScheme
        self.input = input
        self.contrast = contrast
        self.density = density
        self.reducedMotion = reducedMotion
        self.fontFamily = fontFamily
    }

    /// The families text is drawn in, in order: `fontFamily`, or the theme's.
    public var families: [String] {
        if let fontFamily { return [fontFamily] }
        return nativeFamilies(tokens.font.familySans)
    }

    /// The colors of the mode and the contrast in effect.
    public var colors: ColorTokens {
        tokens.colors(for: colorScheme, more: contrast == .more)
    }

    /// The control sizes of the input device and density in effect.
    public var sizes: SizeTokens {
        tokens.sizes(for: input, density: density)
    }

    public var space: SpaceTokens { tokens.space }
    public var radius: RadiusTokens { tokens.radius }
    public var border: BorderTokens { tokens.border }
    public var focus: FocusTokens { tokens.focus }
    public var font: FontTokens { tokens.font }
    public var typography: TypographyTokens { tokens.typography }
    public var motion: MotionTokens { tokens.motion(reduced: reducedMotion) }
    public var shadow: ShadowTokens { tokens.shadow }
    public var glass: GlassTokens { tokens.glass }

    /// How long an animation of `duration` takes: zero when Reduce Motion is enabled.
    public func duration(_ duration: TimeInterval) -> TimeInterval {
        reducedMotion ? 0 : duration
    }

    /// An easing animation from tokens, or `nil` when Reduce Motion is enabled.
    public func animation(_ curve: CubicBezierToken, duration: TimeInterval) -> Animation? {
        reducedMotion ? nil : curve.animation(duration: duration)
    }

    /// A spring animation matching the mass-1 stiffness and damping ratio tokens.
    public func spring(stiffness: Double, dampingRatio: Double) -> Animation? {
        guard !reducedMotion else { return nil }
        let damping = 2 * dampingRatio * sqrt(stiffness)
        return .interpolatingSpring(mass: 1, stiffness: stiffness, damping: damping)
    }

    public var defaultSpring: Animation? {
        spring(stiffness: motion.springDefaultStiffness, dampingRatio: motion.springDefaultDamping)
    }

    public var fastSpring: Animation? {
        spring(stiffness: motion.springFastStiffness, dampingRatio: motion.springFastDamping)
    }

    /// Resolves a SwiftUI `Font` for a typographic role, honoring Dynamic Type and Bold Text.
    public func resolvedFont(
        _ role: TypographyToken,
        dynamicTypeSize: DynamicTypeSize = .large,
        boldText: Bool = false
    ) -> Font {
        let scaledSize = scaledFontSize(role, dynamicTypeSize: dynamicTypeSize)
        let weight = boldAdjustedWeight(role.weight, boldText: boldText)
        if let family = firstInstalledFamily() {
            return .custom(family, fixedSize: scaledSize).weight(weight)
        }
        return .system(size: scaledSize, weight: weight)
    }

    /// Resolves a `UIFont` for UIKit-backed text inputs, honoring Dynamic Type and Bold Text.
    public func resolvedUIFont(
        _ role: TypographyToken,
        dynamicTypeSize: DynamicTypeSize = .large,
        boldText: Bool = false
    ) -> UIFont {
        let scaledSize = scaledFontSize(role, dynamicTypeSize: dynamicTypeSize)
        let weight = uiFontWeight(boldAdjustedWeight(role.weight, boldText: boldText))
        if let family = firstInstalledFamily() {
            let descriptor = UIFontDescriptor(fontAttributes: [
                .family: family,
                .traits: [UIFontDescriptor.TraitKey.weight: weight],
            ])
            return UIFont(descriptor: descriptor, size: scaledSize)
        }
        return .systemFont(ofSize: scaledSize, weight: weight)
    }

    /// Scales the token's base size with `UIFontMetrics`; at default `.large`, returns `role.fontSize` verbatim.
    public func scaledFontSize(
        _ role: TypographyToken,
        dynamicTypeSize: DynamicTypeSize
    ) -> CGFloat {
        guard dynamicTypeSize != .large else { return role.fontSize }
        return FontLookupCache.shared.scaledFontSize(role: role, dynamicTypeSize: dynamicTypeSize)
    }

    /// Line spacing beyond the font's natural line height to hit the token's line height.
    public func lineSpacing(
        for role: TypographyToken,
        dynamicTypeSize: DynamicTypeSize = .large
    ) -> CGFloat {
        FontLookupCache.shared.lineSpacing(role: role, dynamicTypeSize: dynamicTypeSize)
    }

    private func firstInstalledFamily() -> String? {
        FontLookupCache.shared.firstInstalledFamily(for: families)
    }
}

private final class FontLookupCache: @unchecked Sendable {
    static let shared = FontLookupCache()

    private struct MetricKey: Hashable {
        let role: TypographyToken
        let dynamicTypeSize: DynamicTypeSize
    }

    private let lock = NSLock()
    private var installedFamilies: [[String]: String?] = [:]
    /// Counts the changes to the registered fonts, so that a lookup one of them overtook does not
    /// store what it found before it.
    private var fontChanges = 0
    private var scaledSizes: [MetricKey: CGFloat] = [:]
    private var lineSpacings: [MetricKey: CGFloat] = [:]

    private init() {
        // An app may register a font after its first render (a downloaded one, or one a package
        // registers late). The family it was missing until then, or a fallback found in its
        // place, may not be kept past that.
        NotificationCenter.default.addObserver(
            forName: Notification.Name(kCTFontManagerRegisteredFontsChangedNotification as String),
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.forgetInstalledFamilies()
        }
    }

    private func forgetInstalledFamilies() {
        lock.lock()
        installedFamilies.removeAll()
        fontChanges += 1
        lock.unlock()
    }

    func firstInstalledFamily(for families: [String]) -> String? {
        guard !families.isEmpty else { return nil }
        lock.lock()
        if let cached = installedFamilies[families] {
            lock.unlock()
            return cached
        }
        let changesBefore = fontChanges
        lock.unlock()

        var resolved: String?
        for family in families {
            if !UIFont.fontNames(forFamilyName: family).isEmpty {
                resolved = family
                break
            }
            if UIFont(name: family, size: 12) != nil {
                resolved = family
                break
            }
        }

        lock.lock()
        if fontChanges == changesBefore {
            installedFamilies[families] = resolved
        }
        lock.unlock()
        return resolved
    }

    func scaledFontSize(role: TypographyToken, dynamicTypeSize: DynamicTypeSize) -> CGFloat {
        let key = MetricKey(role: role, dynamicTypeSize: dynamicTypeSize)
        lock.lock()
        if let cached = scaledSizes[key] {
            lock.unlock()
            return cached
        }
        lock.unlock()

        let traits = UITraitCollection(
            preferredContentSizeCategory: contentSizeCategory(for: dynamicTypeSize)
        )
        let scaled = UIFontMetrics(forTextStyle: role.uiTextStyle)
            .scaledValue(for: role.fontSize, compatibleWith: traits)

        lock.lock()
        scaledSizes[key] = scaled
        lock.unlock()
        return scaled
    }

    func lineSpacing(role: TypographyToken, dynamicTypeSize: DynamicTypeSize) -> CGFloat {
        let key = MetricKey(role: role, dynamicTypeSize: dynamicTypeSize)
        lock.lock()
        if let cached = lineSpacings[key] {
            lock.unlock()
            return cached
        }
        lock.unlock()

        let scaled = dynamicTypeSize == .large
            ? role.fontSize
            : scaledFontSize(role: role, dynamicTypeSize: dynamicTypeSize)
        let scale = scaled / role.fontSize
        let targetLineHeight = role.lineHeight * scale
        let natural = UIFont.systemFont(
            ofSize: role.fontSize * scale,
            weight: uiFontWeight(role.weight)
        ).lineHeight
        let spacing = max(0, targetLineHeight - natural)

        lock.lock()
        lineSpacings[key] = spacing
        lock.unlock()
        return spacing
    }
}

private func contentSizeCategory(for size: DynamicTypeSize) -> UIContentSizeCategory {
    switch size {
    case .xSmall: .extraSmall
    case .small: .small
    case .medium: .medium
    case .large: .large
    case .xLarge: .extraLarge
    case .xxLarge: .extraExtraLarge
    case .xxxLarge: .extraExtraExtraLarge
    case .accessibility1: .accessibilityMedium
    case .accessibility2: .accessibilityLarge
    case .accessibility3: .accessibilityExtraLarge
    case .accessibility4: .accessibilityExtraExtraLarge
    case .accessibility5: .accessibilityExtraExtraExtraLarge
    @unknown default: .large
    }
}

/// Tracks only the values explicitly set by enclosing `AcmeTheme` scopes so unset values inherit
/// cleanly from outer themes or fall back to live system settings.
struct AcmeThemeExplicit: Sendable, Equatable {
    var tokens: ThemeTokens?
    var colorScheme: ColorScheme?
    var input: Input?
    var contrast: Contrast?
    var density: Density?
    var motion: MotionPreference?
    var fontFamily: String?
}

public extension EnvironmentValues {
    @Entry var acmeTheme: AcmeThemeData = AcmeThemeData()
    @Entry var acmeDefaults: ComponentDefaults = ComponentDefaults()
    @Entry var acmeLabels: BuiltInLabels = .english
    @Entry internal var acmeThemeExplicit: AcmeThemeExplicit = AcmeThemeExplicit()
}

/// Gives the components under it their tokens: the colors of `theme` for `colorScheme`, its sizes
/// for `input`, and its shared values. May wrap the whole app or any subtree; nested scopes inherit
/// anything they do not override.
public struct AcmeTheme<Content: View>: View {
    private let theme: ThemeTokens?
    private let colorScheme: ColorScheme?
    private let input: Input?
    private let contrast: Contrast?
    private let density: Density?
    private let motion: MotionPreference?
    private let fontFamily: String?
    private let content: Content

    @Environment(\.colorScheme) private var systemColorScheme
    @Environment(\.colorSchemeContrast) private var systemContrast
    @Environment(\.accessibilityReduceMotion) private var systemReduceMotion
    @Environment(\.acmeThemeExplicit) private var outer

    public init(
        theme: ThemeTokens? = nil,
        colorScheme: ColorScheme? = nil,
        input: Input? = nil,
        contrast: Contrast? = nil,
        density: Density? = nil,
        motion: MotionPreference? = nil,
        fontFamily: String? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.theme = theme
        self.colorScheme = colorScheme
        self.input = input
        self.contrast = contrast
        self.density = density
        self.motion = motion
        self.fontFamily = fontFamily
        self.content = content()
    }

    public var body: some View {
        let mergedExplicit = AcmeThemeExplicit(
            tokens: theme ?? outer.tokens,
            colorScheme: colorScheme ?? outer.colorScheme,
            input: input ?? outer.input,
            contrast: contrast ?? outer.contrast,
            density: density ?? outer.density,
            motion: motion ?? outer.motion,
            fontFamily: fontFamily ?? outer.fontFamily
        )
        let resolvedScheme = mergedExplicit.colorScheme ?? systemColorScheme
        let resolvedContrast =
            mergedExplicit.contrast ?? (systemContrast == .increased ? .more : .standard)
        let resolvedInput = mergedExplicit.input ?? .touch
        let resolvedDensity = mergedExplicit.density ?? .comfortable
        let resolvedReducedMotion =
            mergedExplicit.motion.map { $0 == .reduced }
            ?? (systemReduceMotion || !UIView.areAnimationsEnabled)
        let data = AcmeThemeData(
            tokens: mergedExplicit.tokens ?? defaultTheme,
            colorScheme: resolvedScheme,
            input: resolvedInput,
            contrast: resolvedContrast,
            density: resolvedDensity,
            reducedMotion: resolvedReducedMotion,
            fontFamily: mergedExplicit.fontFamily
        )
        content
            .environment(\.acmeTheme, data)
            .environment(\.acmeThemeExplicit, mergedExplicit)
            .environment(\.colorScheme, resolvedScheme)
            .tint(data.colors.accentDefault)
            .foregroundStyle(data.colors.textPrimary)
    }
}

public extension View {
    /// Applies an `AcmeTheme` scope to this view subtree.
    func acmeTheme(
        theme: ThemeTokens? = nil,
        colorScheme: ColorScheme? = nil,
        input: Input? = nil,
        contrast: Contrast? = nil,
        density: Density? = nil,
        motion: MotionPreference? = nil,
        fontFamily: String? = nil
    ) -> some View {
        AcmeTheme(
            theme: theme,
            colorScheme: colorScheme,
            input: input,
            contrast: contrast,
            density: density,
            motion: motion,
            fontFamily: fontFamily
        ) {
            self
        }
    }
}
