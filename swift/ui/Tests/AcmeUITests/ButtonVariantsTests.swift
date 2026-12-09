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

    @MainActor
    func testCustomBadgeAndBannerTonesResolveAndMergeDefaults() {
        let beta = CustomBadgeTone(
            name: "beta",
            base: .accent,
            appearance: BadgeAppearanceSpec(
                background: .custom(
                    name: "beta.background",
                    light: srgb(0xEEF2FF),
                    dark: srgb(0x312E81),
                    lightMore: srgb(0xE0E7FF),
                    darkMore: srgb(0x1E1B4B)
                ),
                foreground: .custom(
                    name: "beta.text",
                    light: srgb(0x3730A3),
                    dark: srgb(0xE0E7FF),
                    lightMore: srgb(0x312E81),
                    darkMore: srgb(0xEEF2FF)
                )
            )
        )
        let announcement = CustomBannerTone(
            name: "announcement",
            base: .warning,
            appearance: BannerAppearanceSpec(
                background: .custom(
                    name: "announce.background",
                    light: srgb(0xEFF6FF),
                    dark: srgb(0x172554),
                    lightMore: srgb(0xDBEAFE),
                    darkMore: srgb(0x0F172A)
                ),
                foreground: .custom(
                    name: "announce.text",
                    light: srgb(0x1E3A8A),
                    dark: srgb(0xDBEAFE),
                    lightMore: srgb(0x1E3A8A),
                    darkMore: srgb(0xEFF6FF)
                ),
                accent: .custom(
                    name: "announce.accent",
                    light: srgb(0x1D4ED8),
                    dark: srgb(0x93C5FD),
                    lightMore: srgb(0x1E40AF),
                    darkMore: srgb(0xBFDBFE)
                )
            )
        )

        _ = AcmeBadge("Beta", tone: beta)
        _ = AcmeBanner("Update", tone: announcement)

        let lightTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .light, input: .touch, contrast: .standard)
        let badgeLook = resolveBadgeAppearance(.custom(beta), theme: lightTheme)
        XCTAssertEqual(badgeLook.background, srgb(0xEEF2FF))
        XCTAssertEqual(badgeLook.foreground, srgb(0x3730A3))

        let darkTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .dark, input: .touch, contrast: .standard)
        let bannerLook = resolveBannerAppearance(.custom(announcement), theme: darkTheme)
        XCTAssertEqual(bannerLook.base, .warning)
        XCTAssertEqual(bannerLook.background, srgb(0x172554))
        XCTAssertEqual(bannerLook.accent, srgb(0x93C5FD))

        let defaults = ComponentDefaults(
            badge: BadgeDefaults(tone: beta),
            banner: BannerDefaults(tone: announcement)
        )
        XCTAssertEqual(defaults.badge.resolvedTone(), .custom(beta))
        XCTAssertEqual(defaults.banner.resolvedTone(), .custom(announcement))
    }

    @MainActor
    func testCustomTextVariantResolvesAndMergesDefaults() {
        let eyebrow = CustomTextVariant(
            name: "eyebrow",
            base: .footnote,
            appearance: TextAppearanceSpec(
                fontFamily: .mono,
                fontSize: .xs,
                fontWeight: .semibold,
                lineHeight: .snug,
                letterSpacing: 0.8,
                color: .color(.token(.textAccent))
            )
        )
        _ = AcmeText("Kicker", variant: eyebrow)
        let lightTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .light, input: .touch, contrast: .standard)
        let resolved = resolveTextAppearance(.custom(eyebrow), theme: lightTheme)
        XCTAssertTrue(resolved.mono)
        XCTAssertEqual(resolved.token.fontSize, defaultTheme.font.sizeXs)
        XCTAssertEqual(resolved.token.letterSpacing, 0.8)
        XCTAssertEqual(resolved.color, lightTheme.colors.textAccent)

        let defaults = ComponentDefaults(text: TextDefaults(variant: eyebrow))
        XCTAssertEqual(defaults.text.resolvedVariant(), .custom(eyebrow))
    }

    @MainActor
    func testCustomCardAndChipVariantsResolveAndMergeDefaults() {
        let featured = CustomCardVariant(
            name: "featured",
            base: .standard,
            appearance: CardAppearanceSpec(
                background: .custom(
                    name: "surface-card.bg",
                    light: srgb(0xF8FAFC),
                    dark: srgb(0x1E1B2E),
                    lightMore: srgb(0xF8FAFC),
                    darkMore: srgb(0x1E1B2E)
                ),
                borderColor: .token(.borderDefault),
                borderWidth: .thin,
                shadow: .raised,
                radius: .xl,
                hover: CardStateSpec(background: .token(.cardBackgroundHover)),
                pressed: CardStateSpec(background: .token(.cardBackgroundPressed)),
                selected: CardStateSpec(
                    background: .token(.backgroundSurface),
                    borderColor: .token(.cardBorderSelected),
                    shadow: .raised
                )
            )
        )
        let accentChip = CustomChipVariant(
            name: "filter-accent",
            base: .standard,
            appearance: ChipAppearanceSpec(
                background: .custom(
                    name: "surface-chip.bg",
                    light: srgb(0xEEF2FF),
                    dark: srgb(0x1E1B4B),
                    lightMore: srgb(0xEEF2FF),
                    darkMore: srgb(0x1E1B4B)
                ),
                foreground: .custom(
                    name: "surface-chip.text",
                    light: srgb(0x312E81),
                    dark: srgb(0xE0E7FF),
                    lightMore: srgb(0x312E81),
                    darkMore: srgb(0xE0E7FF)
                ),
                radius: .md,
                hover: ChipStateSpec(
                    background: .token(.chipBackgroundHover),
                    foreground: .token(.chipText)
                ),
                pressed: ChipStateSpec(
                    background: .token(.chipBackgroundPressed),
                    foreground: .token(.chipText)
                ),
                selected: ChipSelectedStateSpec(
                    background: .token(.chipSelectedBackground),
                    backgroundHover: .token(.chipSelectedBackgroundHover),
                    backgroundPressed: .token(.chipSelectedBackgroundPressed),
                    foreground: .token(.chipSelectedText),
                    borderColor: .token(.chipSelectedBorder)
                ),
                disabled: ChipDisabledStateSpec(
                    background: .token(.chipDisabledBackground),
                    foreground: .token(.chipDisabledText)
                )
            )
        )

        _ = AcmeCard(variant: .custom(featured), title: "Featured")
        _ = AcmeChip("Accent", variant: accentChip) {}

        let darkTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .dark, input: .touch, contrast: .standard)
        let cardLook = resolveCardAppearance(.custom(featured), theme: darkTheme)
        XCTAssertEqual(cardLook.background, srgb(0x1E1B2E))
        XCTAssertEqual(cardLook.radius, defaultTheme.radius.xl)

        let lightTheme = AcmeThemeData(tokens: defaultTheme, colorScheme: .light, input: .touch, contrast: .standard)
        let chipLook = resolveChipAppearance(.custom(accentChip), theme: lightTheme)
        XCTAssertEqual(chipLook.background, srgb(0xEEF2FF))
        XCTAssertEqual(chipLook.foreground, srgb(0x312E81))
        XCTAssertEqual(chipLook.radius, defaultTheme.radius.md)

        let defaults = ComponentDefaults(
            card: CardDefaults(variant: featured),
            chip: ChipDefaults(variant: accentChip)
        )
        XCTAssertEqual(defaults.card.resolvedVariant(), .custom(featured))
        XCTAssertEqual(defaults.chip.resolvedVariant(), .custom(accentChip))
    }
}
