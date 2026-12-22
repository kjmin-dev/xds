import AcmeUI
import CoreText
import SwiftUI
import UIKit
import XCTest

@MainActor
final class ThemeTests: XCTestCase {
    private let swappedTheme = ThemeTokens(
        light: defaultTheme.dark,
        dark: defaultTheme.light,
        pointer: defaultTheme.touch,
        touch: defaultTheme.pointer,
        space: defaultTheme.space,
        radius: RadiusTokens(sm: 1, md: 2, lg: 3, xl: 4, full: 9999),
        border: defaultTheme.border,
        focus: defaultTheme.focus,
        font: defaultTheme.font,
        typography: defaultTheme.typography,
        motion: defaultTheme.motion,
        shadow: defaultTheme.shadow,
        glass: defaultTheme.glass
    )

    func testThemeColorsResolveModeAndContrast() {
        let light = defaultTheme.colors(for: .light, more: false)
        let lightMore = defaultTheme.colors(for: .light, more: true)
        let dark = defaultTheme.colors(for: .dark, more: false)
        let darkMore = defaultTheme.colors(for: .dark, more: true)

        XCTAssertNotEqual(light.backgroundBase, dark.backgroundBase)
        XCTAssertNotEqual(light.textSecondary, lightMore.textSecondary)
        XCTAssertNotEqual(dark.textSecondary, darkMore.textSecondary)

        // A theme without high-contrast tables keeps its standard colors.
        XCTAssertEqual(swappedTheme.colors(for: .light, more: true), swappedTheme.light)
        XCTAssertEqual(swappedTheme.colors(for: .dark, more: true), swappedTheme.dark)
    }

    func testThemeSizesSwitchByInput() {
        XCTAssertNotEqual(
            defaultTheme.sizes(for: .pointer).controlMd,
            defaultTheme.sizes(for: .touch).controlMd
        )
        XCTAssertEqual(defaultTheme.sizes(for: .touch), defaultTheme.touch)
        XCTAssertEqual(defaultTheme.sizes(for: .pointer), defaultTheme.pointer)
    }

    func testReducedMotionZeroesDurationsAndAnimations() {
        let standard = AcmeThemeData(reducedMotion: false)
        let reduced = AcmeThemeData(reducedMotion: true)
        XCTAssertGreaterThan(standard.duration(standard.motion.durationNormal), 0)
        XCTAssertEqual(reduced.duration(reduced.motion.durationNormal), 0)
        XCTAssertNotNil(standard.animation(standard.motion.easingStandard, duration: standard.motion.durationFast))
        XCTAssertNil(reduced.animation(reduced.motion.easingStandard, duration: reduced.motion.durationFast))
        XCTAssertNil(reduced.defaultSpring)
        XCTAssertNil(reduced.fastSpring)
    }

    func testNativeFamiliesFilterSystemAndGenericNames() {
        XCTAssertEqual(nativeFamilies(["Georgia", "serif"]), ["Georgia"])
        XCTAssertEqual(
            nativeFamilies(["Pretendard Variable", "Pretendard", "-apple-system", "Roboto", "sans-serif"]),
            ["Pretendard Variable", "Pretendard"]
        )
        XCTAssertEqual(nativeFamilies(["system-ui", "Inter"]), [])
    }

    func testFontRegisteredAfterFirstUseIsDrawnFrom() throws {
        let theme = AcmeThemeData(fontFamily: "Late Probe")
        let role = theme.typography.body
        XCTAssertNotEqual(theme.resolvedUIFont(role).familyName, "Late Probe")

        let data = try XCTUnwrap(Data(base64Encoded: Self.lateProbeFont))
        let provider = try XCTUnwrap(CGDataProvider(data: data as CFData))
        let font = try XCTUnwrap(CGFont(provider))
        XCTAssertTrue(CTFontManagerRegisterGraphicsFont(font, nil))
        // Core Text tells of the change on the next turn of the run loop.
        RunLoop.main.run(until: Date().addingTimeInterval(0.2))
        XCTAssertEqual(theme.resolvedUIFont(role).familyName, "Late Probe")

        XCTAssertTrue(CTFontManagerUnregisterGraphicsFont(font, nil))
        RunLoop.main.run(until: Date().addingTimeInterval(0.2))
        XCTAssertNotEqual(theme.resolvedUIFont(role).familyName, "Late Probe")
    }

    /// A font of one triangle, of a family no system has.
    private static let lateProbeFont = [
        "AAEAAAAKAIAAAwAgT1MvMkUhRDUAAAEoAAAAYGNtYXAADACUAAABkAAAADRnbHlm9tj21wAAAcwAAAAsaGVhZC+pmXIAAACs",
        "AAAANmhoZWEFFgH2AAAA5AAAACRobXR4AlgAAAAAAYgAAAAGbG9jYQAWAAsAAAHEAAAABm1heHAABAAFAAABCAAAACBuYW1l",
        "CY0g0gAAAfgAAACmcG9zdAAoAAAAAAKgAAAAJgABAAAAAQAAq76sRV8PPPUAAwPoAAAAAOdPqusAAAAA50+q6wAAAAAB9AK8",
        "AAAAAwACAAAAAAAAAAEAAAMg/zgAAAJYAAAAZAH0AAEAAAAAAAAAAAAAAAAAAAABAAEAAAACAAMAAQAAAAAAAgAAAAAAAAAA",
        "AAAAAAAAAAAAAwJYAZAABQAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAA",
        "AEEAQQMg/zgAAAMgAMgAAAAAAAAAAAAAAAAAAAAgAAACWAAAAAAAAAAAAAIAAAADAAAAFAADAAEAAAAUAAQAIAAAAAQABAAB",
        "AAAAQf//AAAAQf///8AAAQAAAAAAAAALABYAAAABAAAAAAH0ArwAAgAAMSERAfQCvAAAAQAAAAAB9AK8AAIAADEhEQH0ArwA",
        "AAAABgBOAAMAAQQJAAEAFAAAAAMAAQQJAAIADgAUAAMAAQQJAAMAEgAiAAMAAQQJAAQAFAAAAAMAAQQJAAUAAgA0AAMAAQQJ",
        "AAYAIgA2AEwAYQB0AGUAIABQAHIAbwBiAGUAUgBlAGcAdQBsAGEAcgBMAGEAdABlAFAAcgBvAGIAZQAxAEwAYQB0AGUAUABy",
        "AG8AYgBlAC0AUgBlAGcAdQBsAGEAcgAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAACQAAA==",
    ].joined()

    func testDefaultsMergePreservesOuterOptions() {
        let outer = ComponentDefaults(
            badge: BadgeDefaults(tone: .accent),
            button: ButtonDefaults(variant: .primary, size: .lg),
            progressRing: ProgressRingDefaults(size: .lg),
            toggleGroup: ToggleGroupDefaults(size: .sm)
        )
        let inner = ComponentDefaults(
            button: ButtonDefaults(size: .sm),
            toggleGroup: ToggleGroupDefaults(size: .lg)
        )
        let merged = outer.merging(inner)
        XCTAssertEqual(merged.button.variant, .primary)
        XCTAssertEqual(merged.button.size, .sm)
        XCTAssertEqual(merged.badge.tone, .accent)
        XCTAssertEqual(merged.progressRing.size, .lg)
        XCTAssertEqual(merged.toggleGroup.size, .lg)
    }

    func testLabelsMergeOverridesSelectedKeysOnly() {
        let ko = BuiltInLabels.english.merging(ComponentLabels(back: "뒤로", close: "닫기"))
        XCTAssertEqual(ko.back, "뒤로")
        XCTAssertEqual(ko.close, "닫기")
        XCTAssertEqual(ko.dismiss, "Dismiss")
        let nested = ko.merging(ComponentLabels(close: "창 닫기", removeItem: "{name} 제거"))
        XCTAssertEqual(nested.back, "뒤로")
        XCTAssertEqual(nested.close, "창 닫기")
        XCTAssertEqual(BuiltInLabels.english.formatRemoveItem("report.pdf"), "Remove report.pdf")
        XCTAssertEqual(nested.formatRemoveItem("report.pdf"), "report.pdf 제거")
    }

    func testNestedAcmeThemeEnvironmentPropagation() {
        var capturedOuter: AcmeThemeData?
        var capturedInner: AcmeThemeData?

        struct Probe: View {
            let onRead: (AcmeThemeData) -> Void
            @Environment(\.acmeTheme) private var theme
            var body: some View {
                Color.clear.onAppear { onRead(theme) }
            }
        }

        let host = UIHostingController(
            rootView: AcmeTheme(theme: swappedTheme, colorScheme: .dark, input: .pointer) {
                VStack {
                    Probe { capturedOuter = $0 }
                    AcmeTheme(colorScheme: .light) {
                        Probe { capturedInner = $0 }
                    }
                }
            }
        )
        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 200, height: 200))
        window.rootViewController = host
        window.makeKeyAndVisible()
        host.view.layoutIfNeeded()
        RunLoop.main.run(until: Date().addingTimeInterval(0.05))

        XCTAssertEqual(capturedOuter?.colorScheme, .dark)
        XCTAssertEqual(capturedOuter?.input, .pointer)
        XCTAssertEqual(capturedOuter?.tokens, swappedTheme)

        XCTAssertEqual(capturedInner?.colorScheme, .light)
        XCTAssertEqual(capturedInner?.input, .pointer)
        XCTAssertEqual(capturedInner?.tokens, swappedTheme)
    }

    func testAcmeHostingControllerBridgeConfiguresSizingAndBackground() {
        let controller = AcmeHostingController(theme: defaultTheme, colorScheme: .dark) {
            AcmeButton("Hosted", variant: .primary) {}
        }
        XCTAssertEqual(controller.sizingOptions, .intrinsicContentSize)
        XCTAssertEqual(controller.view.backgroundColor, .clear)
    }

    func testThemeSizesSwitchByDensityAndReducedMotionTokens() {
        XCTAssertLessThanOrEqual(MemoryLayout<ThemeTokens>.size, 16)
        XCTAssertEqual(defaultTheme.sizes(for: .pointer, density: .comfortable).controlMd, 36)
        XCTAssertEqual(defaultTheme.sizes(for: .pointer, density: .compact).controlMd, 30)
        XCTAssertEqual(defaultTheme.sizes(for: .touch, density: .comfortable).controlMd, 48)
        XCTAssertEqual(defaultTheme.sizes(for: .touch, density: .compact).controlMd, 40)

        let reduced = defaultTheme.motion(reduced: true)
        XCTAssertEqual(reduced.durationFast, 0)
        XCTAssertEqual(reduced.durationNormal, 0)
        XCTAssertEqual(reduced.pressScale, 1)
        XCTAssertEqual(reduced.durationToast, defaultTheme.motion.durationToast)
    }

    func testNestedDensityAndMotionEnvironmentPropagation() {
        var capturedOuter: AcmeThemeData?
        var capturedInner: AcmeThemeData?

        struct Probe: View {
            let onRead: (AcmeThemeData) -> Void
            @Environment(\.acmeTheme) private var theme
            var body: some View {
                Color.clear.onAppear { onRead(theme) }
            }
        }

        let host = UIHostingController(
            rootView: AcmeTheme(input: .pointer, density: .compact, motion: .reduced) {
                VStack {
                    Probe { capturedOuter = $0 }
                    AcmeTheme(density: .comfortable, motion: .standard) {
                        Probe { capturedInner = $0 }
                    }
                }
            }
        )
        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 200, height: 200))
        window.rootViewController = host
        window.makeKeyAndVisible()
        host.view.layoutIfNeeded()
        RunLoop.main.run(until: Date().addingTimeInterval(0.05))

        XCTAssertEqual(capturedOuter?.density, .compact)
        XCTAssertEqual(capturedOuter?.sizes.controlMd, 30)
        XCTAssertEqual(capturedOuter?.reducedMotion, true)
        XCTAssertEqual(capturedOuter?.motion.durationFast, 0)

        XCTAssertEqual(capturedInner?.density, .comfortable)
        XCTAssertEqual(capturedInner?.sizes.controlMd, 36)
        XCTAssertEqual(capturedInner?.reducedMotion, false)
        XCTAssertEqual(capturedInner?.motion.durationFast, defaultTheme.motion.durationFast)
    }
}
