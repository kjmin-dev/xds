import AcmeUI
import AcmeUIPreview
import SwiftUI
import UIKit
import XCTest

/// Off-screen renderer for the SwiftUI design preview: draws every section, open overlay, and
/// glass tier in both color modes and at both standard and increased contrast into PNGs.
@MainActor
final class RenderPreviewTests: XCTestCase {
    private static let width: CGFloat = 390
    private static let screenHeight: CGFloat = 844

    private func outputDirectory(filePath: StaticString = #filePath) -> URL {
        if let configured = ProcessInfo.processInfo.environment["XDS_PREVIEW_OUT"], !configured.isEmpty {
            return URL(fileURLWithPath: configured, isDirectory: true)
        }
        // Default: `<root>/swift/build/preview`.
        return URL(fileURLWithPath: "\(filePath)")
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appendingPathComponent("build/preview", isDirectory: true)
    }

    func testRenderDesignPreview() throws {
        let out = outputDirectory()
        let quick = ProcessInfo.processInfo.environment["XDS_PREVIEW_QUICK"] == "1"
        try renderAll(to: out, theme: nil, quick: quick)
    }

    /// Renders every section, contrast mode, overlay, and glass tier into `out`.
    private func renderAll(to out: URL, theme: ThemeTokens?, quick: Bool) throws {
        UIView.setAnimationsEnabled(false)
        defer { UIView.setAnimationsEnabled(true) }

        try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)

        let modes: [(String, ColorScheme, UIUserInterfaceStyle)] = [
            ("light", .light, .light),
            ("dark", .dark, .dark),
        ]

        for (modeName, scheme, uiStyle) in modes {
            // Standard contrast: sections and overlays.
            let sections: [DesignPreviewSection] = quick
                ? [.colors, .buttons, .fields]
                : DesignPreviewSection.allCases
            for section in sections {
                try capture(
                    name: "section-\(section.rawValue)-touch-\(modeName)",
                    view: DesignPreview(section: section, scrolls: true),
                    theme: theme,
                    scheme: scheme,
                    uiStyle: uiStyle,
                    contrast: .standard,
                    height: Self.screenHeight,
                    to: out
                )
            }

            // More contrast verification in both color modes.
            try capture(
                name: "contrast-more-touch-\(modeName)",
                view: DesignPreview(section: .buttons, scrolls: true),
                theme: theme,
                scheme: scheme,
                uiStyle: uiStyle,
                contrast: .more,
                height: Self.screenHeight,
                to: out
            )

            let overlays: [DesignPreviewOverlay] = quick
                ? [.sheet, .dialog, .datepicker]
                : DesignPreviewOverlay.allCases
            for overlay in overlays {
                try capture(
                    name: "open-\(overlay.rawValue)-touch-\(modeName)",
                    view: DesignPreview(section: .buttons, openOverlay: overlay, scrolls: true),
                    theme: theme,
                    scheme: scheme,
                    uiStyle: uiStyle,
                    contrast: .standard,
                    height: Self.screenHeight,
                    to: out
                )
            }

            // Glass tiers: blur vs opaque fallback, with and without a glass sheet.
            for (tierName, blur) in [("blur", true), ("solid", false)] {
                try capture(
                    name: "glass-\(tierName)-touch-\(modeName)",
                    view: GlassPreviewScene(showSheet: false, blurEnabled: blur),
                    theme: theme,
                    scheme: scheme,
                    uiStyle: uiStyle,
                    contrast: .standard,
                    height: Self.screenHeight,
                    to: out
                )
                try capture(
                    name: "glass-sheet-\(tierName)-touch-\(modeName)",
                    view: GlassPreviewScene(showSheet: true, blurEnabled: blur),
                    theme: theme,
                    scheme: scheme,
                    uiStyle: uiStyle,
                    contrast: .standard,
                    height: Self.screenHeight,
                    to: out
                )
            }
        }
    }

    private func capture<V: View>(
        name: String,
        view: V,
        theme: ThemeTokens?,
        scheme: ColorScheme,
        uiStyle: UIUserInterfaceStyle,
        contrast: Contrast,
        height: CGFloat,
        to directory: URL
    ) throws {
        let wrapped = AcmeTheme(
            theme: theme,
            colorScheme: scheme,
            input: .touch,
            contrast: contrast
        ) {
            view
                .environment(\.acmeInlineOverlays, true)
                .environment(\.dynamicTypeSize, .large)
        }

        let bounds = CGRect(x: 0, y: 0, width: Self.width, height: height)
        let host = UIHostingController(rootView: wrapped)
        host.overrideUserInterfaceStyle = uiStyle
        host.view.frame = bounds
        host.view.backgroundColor = .clear

        let window = UIWindow(frame: bounds)
        window.overrideUserInterfaceStyle = uiStyle
        window.rootViewController = host
        window.makeKeyAndVisible()
        host.view.setNeedsLayout()
        host.view.layoutIfNeeded()
        RunLoop.main.run(until: Date().addingTimeInterval(0.02))

        let format = UIGraphicsImageRendererFormat()
        format.scale = 2.0
        format.opaque = true
        let renderer = UIGraphicsImageRenderer(bounds: bounds, format: format)
        let image = renderer.image { ctx in
            host.view.layer.render(in: ctx.cgContext)
        }
        guard let png = image.pngData() else {
            XCTFail("Failed to encode PNG for \(name)")
            return
        }
        try png.write(to: directory.appendingPathComponent("\(name).png"))
        window.isHidden = true
        window.rootViewController = nil
    }
}
