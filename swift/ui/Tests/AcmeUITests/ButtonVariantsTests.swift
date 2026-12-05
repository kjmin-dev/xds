import SwiftUI
import XCTest
@testable import AcmeUI

private extension CustomButtonVariant {
    static let promotion = CustomButtonVariant(
        name: "promotion",
        base: .primary,
        description: "High-emphasis promotional CTA.",
        appearance: ButtonAppearanceSpec(
            background: .custom(
                name: "promo.background",
                light: srgb(0xB45309),
                dark: srgb(0xFBBF24),
                lightMore: srgb(0x92400E),
                darkMore: srgb(0xFDE047)
            ),
            foreground: .custom(
                name: "promo.text",
                light: srgb(0xFFFFFF),
                dark: srgb(0x18181C),
                lightMore: srgb(0xFFFFFF),
                darkMore: srgb(0x18181C)
            ),
            borderColor: .none,
            borderWidth: .none,
            shadow: .raised,
            radius: .full,
            hover: ButtonStateSpec(
                background: .custom(
                    name: "promo.background-hover",
                    light: srgb(0x92400E),
                    dark: srgb(0xF59E0B),
                    lightMore: srgb(0x92400E),
                    darkMore: srgb(0xF59E0B)
                ),
                foreground: .custom(
                    name: "promo.text",
                    light: srgb(0xFFFFFF),
                    dark: srgb(0x18181C),
                    lightMore: srgb(0xFFFFFF),
                    darkMore: srgb(0x18181C)
                ),
                borderColor: .none,
                shadow: .raised
            ),
            pressed: ButtonStateSpec(
                background: .custom(
                    name: "promo.background-pressed",
                    light: srgb(0x78350F),
                    dark: srgb(0xD97706),
                    lightMore: srgb(0x78350F),
                    darkMore: srgb(0xD97706)
                ),
                foreground: .custom(
                    name: "promo.text",
                    light: srgb(0xFFFFFF),
                    dark: srgb(0x18181C),
                    lightMore: srgb(0xFFFFFF),
                    darkMore: srgb(0x18181C)
                ),
                borderColor: .none,
                shadow: .raised
            ),
            selected: nil,
            disabled: ButtonDisabledStateSpec(
                background: .token(.buttonDisabledBackground),
                foreground: .token(.buttonDisabledText),
                borderColor: .none
            ),
            reserveBorderWhenSelectable: false
        )
    )
}

final class ButtonVariantsTests: XCTestCase {
    func testCustomVariantResolvesAcrossModesAndContrast() {
        let lightStdTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .light, input: .touch, contrast: .standard)
        let lightStd = resolveButtonAppearance(.custom(.promotion), theme: lightStdTheme)
        XCTAssertEqual(lightStd.background, srgb(0xB45309))
        XCTAssertEqual(lightStd.foreground, srgb(0xFFFFFF))
        XCTAssertEqual(lightStd.shadow, defaultTheme.shadow.raised)
        XCTAssertEqual(lightStd.radius, defaultTheme.radius.full)
        XCTAssertNil(lightStd.selected)

        let lightMoreTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .light, input: .touch, contrast: .more)
        let lightMore = resolveButtonAppearance(.custom(.promotion), theme: lightMoreTheme)
        XCTAssertEqual(lightMore.background, srgb(0x92400E))

        let darkMoreTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .dark, input: .touch, contrast: .more)
        let darkMore = resolveButtonAppearance(.custom(.promotion), theme: darkMoreTheme)
        XCTAssertEqual(darkMore.background, srgb(0xFDE047))
        XCTAssertEqual(darkMore.foreground, srgb(0x18181C))
    }

    @MainActor
    func testDotSyntaxAndDefaultsMerging() {
        // Verify dot-syntax works unambiguously for built-in and custom variants.
        _ = AcmeButton("Save", variant: .primary) {}
        _ = AcmeButton("Upgrade", variant: .promotion) {}
        _ = AcmeIconButton(icon: .star, label: "Promote", variant: .promotion) {}

        let outer = ComponentDefaults(button: ButtonDefaults(variant: .promotion, size: .lg))
        let kept = outer.merging(ComponentDefaults(button: ButtonDefaults(size: .sm)))
        XCTAssertEqual(kept.button.resolvedVariant(), .custom(.promotion))
        XCTAssertEqual(kept.button.size, .sm)

        let overridden = outer.merging(ComponentDefaults(button: ButtonDefaults(variant: .primary)))
        XCTAssertEqual(overridden.button.resolvedVariant(), .builtIn(.primary))
    }
}
