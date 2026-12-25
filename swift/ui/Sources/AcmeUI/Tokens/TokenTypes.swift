import SwiftUI
import UIKit

/// Constructs an explicit sRGB `Color` from a 24-bit hex RGB integer and straight alpha.
public func srgb(_ rgb: UInt32, _ alpha: Double = 1) -> Color {
    let r = Double((rgb >> 16) & 0xFF) / 255.0
    let g = Double((rgb >> 8) & 0xFF) / 255.0
    let b = Double(rgb & 0xFF) / 255.0
    return Color(.sRGB, red: r, green: g, blue: b, opacity: alpha)
}

/// The input device a theme's sizes are for: a mouse or a trackpad, or fingers.
public enum Input: String, Sendable, Hashable, CaseIterable {
    case pointer
    case touch
}

/// The contrast the colors are drawn at: standard, or the more a person asks the system for.
public enum Contrast: String, Sendable, Hashable, CaseIterable {
    case standard
    case more
}

/// Layout density scale: comfortable (default) or tightened compact chrome.
public enum Density: String, Sendable, Hashable, CaseIterable {
    case comfortable
    case compact
}

/// Motion preference: standard animated transitions or reduced/instant transitions.
public enum MotionPreference: String, Sendable, Hashable, CaseIterable {
    case standard
    case reduced
}

/// A drop shadow as the token files describe it: lengths in points, blur as CSS Gaussian diameter.
public struct ShadowToken: Sendable, Equatable, Hashable {
    public let color: Color
    public let offsetX: CGFloat
    public let offsetY: CGFloat
    public let blur: CGFloat
    public let spread: CGFloat

    public init(
        color: Color,
        offsetX: CGFloat,
        offsetY: CGFloat,
        blur: CGFloat,
        spread: CGFloat
    ) {
        self.color = color
        self.offsetX = offsetX
        self.offsetY = offsetY
        self.blur = blur
        self.spread = spread
    }

    /// CoreAnimation's `shadowRadius` is the Gaussian standard deviation, half of CSS's blur length.
    public var radius: CGFloat {
        blur / 2
    }
}

/// A cubic Bézier timing curve from the motion tokens.
public struct CubicBezierToken: Sendable, Equatable, Hashable {
    public let x1: Double
    public let y1: Double
    public let x2: Double
    public let y2: Double

    public init(x1: Double, y1: Double, x2: Double, y2: Double) {
        self.x1 = x1
        self.y1 = y1
        self.x2 = x2
        self.y2 = y2
    }

    public func animation(duration: TimeInterval) -> Animation {
        .timingCurve(x1, y1, x2, y2, duration: duration)
    }
}

/// A typographic role with its base metrics and Dynamic Type scaling anchor.
public struct TypographyToken: Sendable, Equatable, Hashable {
    public let fontSize: CGFloat
    public let weight: Font.Weight
    public let lineHeight: CGFloat
    public let letterSpacing: CGFloat
    public let textStyle: Font.TextStyle

    public init(
        fontSize: CGFloat,
        weight: Font.Weight,
        lineHeight: CGFloat,
        letterSpacing: CGFloat,
        textStyle: Font.TextStyle
    ) {
        self.fontSize = fontSize
        self.weight = weight
        self.lineHeight = lineHeight
        self.letterSpacing = letterSpacing
        self.textStyle = textStyle
    }

    public var uiTextStyle: UIFont.TextStyle {
        switch textStyle {
        case .largeTitle: .largeTitle
        case .title: .title1
        case .title2: .title2
        case .title3: .title3
        case .headline: .headline
        case .subheadline: .subheadline
        case .body: .body
        case .callout: .callout
        case .footnote: .footnote
        case .caption: .caption1
        case .caption2: .caption2
        @unknown default: .body
        }
    }
}

/// Maps `Font.Weight` to `UIFont.Weight` for UIKit-backed fields and controls.
public func uiFontWeight(_ weight: Font.Weight) -> UIFont.Weight {
    switch weight {
    case .ultraLight: .ultraLight
    case .thin: .thin
    case .light: .light
    case .regular: .regular
    case .medium: .medium
    case .semibold: .semibold
    case .bold: .bold
    case .heavy: .heavy
    case .black: .black
    default: .regular
    }
}

/// Steps up font weight when iOS Bold Text (`legibilityWeight == .bold`) is enabled.
public func boldAdjustedWeight(_ weight: Font.Weight, boldText: Bool) -> Font.Weight {
    guard boldText else { return weight }
    switch weight {
    case .ultraLight, .thin, .light, .regular: return .semibold
    case .medium: return .bold
    case .semibold, .bold: return .heavy
    case .heavy, .black: return .black
    default: return .bold
    }
}

/// Extracts named families that appear before CSS's system-UI names, skipping generic CSS families.
public func nativeFamilies(_ families: [String]) -> [String] {
    let systemUi: Set<String> = [
        "-apple-system",
        "BlinkMacSystemFont",
        "system-ui",
        "ui-sans-serif",
    ]
    let generic: Set<String> = [
        "sans-serif",
        "serif",
        "monospace",
        "cursive",
        "fantasy",
        "ui-serif",
        "ui-monospace",
        "ui-rounded",
        "math",
        "emoji",
        "fangsong",
    ]
    var found: [String] = []
    for family in families {
        if systemUi.contains(family) { break }
        if !generic.contains(family) {
            found.append(family)
        }
    }
    return found
}

public extension View {
    func acmeShadow(_ token: ShadowToken, colorOverride: Color? = nil) -> some View {
        shadow(
            color: colorOverride ?? token.color,
            radius: token.radius,
            x: token.offsetX,
            y: token.offsetY
        )
    }
}
