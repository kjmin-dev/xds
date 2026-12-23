import SwiftUI
import UIKit

/// Surface style for touch navigation bars and bottom sheets.
public enum Surface: String, Sendable, Hashable, CaseIterable {
    case solid
    case glass
}

/// Tracks live iOS system settings that disable backdrop blur: Reduce Transparency,
/// Increase Contrast, and Low Power Mode.
@MainActor
@Observable
final class GlassSystemSettings {
    static let shared = GlassSystemSettings()

    private(set) var blurAllowed: Bool

    private init() {
        self.blurAllowed = Self.computeAllowed()
        let center = NotificationCenter.default
        let names: [Notification.Name] = [
            UIAccessibility.reduceTransparencyStatusDidChangeNotification,
            UIAccessibility.darkerSystemColorsStatusDidChangeNotification,
            .NSProcessInfoPowerStateDidChange,
        ]
        for name in names {
            center.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated {
                    self?.blurAllowed = Self.computeAllowed()
                }
            }
        }
    }

    private static func computeAllowed() -> Bool {
        !UIAccessibility.isReduceTransparencyEnabled
            && !UIAccessibility.isDarkerSystemColorsEnabled
            && !ProcessInfo.processInfo.isLowPowerModeEnabled
    }
}

/// Prevents glass navigation bars behind an open glass sheet from double-blurring the backdrop.
@MainActor
@Observable
public final class GlassSheetCoordinator {
    public var activeSheetCount: Int = 0

    public init() {}

    public func sheetAppeared() {
        activeSheetCount += 1
    }

    public func sheetDisappeared() {
        activeSheetCount = max(0, activeSheetCount - 1)
    }
}

public extension EnvironmentValues {
    /// Allows the design preview and tests to deterministically render both glass tiers (blur vs fallback).
    @Entry var acmeGlassBlurOverride: Bool? = nil
    @Entry var acmeGlassSheetCoordinator: GlassSheetCoordinator? = nil
}

/// App Store-safe UIKit blur backdrop backed by public `UIBlurEffect`.
struct SystemBlurView: UIViewRepresentable {
    let style: UIBlurEffect.Style

    final class Coordinator {
        var lastStyle: UIBlurEffect.Style

        init(style: UIBlurEffect.Style) {
            self.lastStyle = style
        }
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(style: style)
    }

    func makeUIView(context: Context) -> UIVisualEffectView {
        UIVisualEffectView(effect: UIBlurEffect(style: style))
    }

    func updateUIView(_ uiView: UIVisualEffectView, context: Context) {
        guard context.coordinator.lastStyle != style else { return }
        context.coordinator.lastStyle = style
        uiView.effect = UIBlurEffect(style: style)
    }
}

/// Renders an xds glass surface (or its opaque fallback when blur is disallowed or suppressed).
public struct GlassPanel<Content: View>: View {
    private let cornerRadius: CGFloat
    private let topCornersOnly: Bool
    private let sheet: Bool
    private let content: Content

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeGlassBlurOverride) private var blurOverride
    @Environment(\.acmeGlassSheetCoordinator) private var sheetCoordinator

    public init(
        cornerRadius: CGFloat,
        topCornersOnly: Bool = false,
        sheet: Bool = false,
        @ViewBuilder content: () -> Content
    ) {
        self.cornerRadius = cornerRadius
        self.topCornersOnly = topCornersOnly
        self.sheet = sheet
        self.content = content()
    }

    private var blurEnabled: Bool {
        if let blurOverride {
            return blurOverride
        }
        let systemAllows =
            GlassSystemSettings.shared.blurAllowed
            && theme.contrast != .more
        if !systemAllows { return false }
        if !sheet, let coordinator = sheetCoordinator, coordinator.activeSheetCount > 0 {
            return false
        }
        return true
    }

    private var panelShape: UnevenRoundedRectangle {
        UnevenRoundedRectangle(
            topLeadingRadius: cornerRadius,
            bottomLeadingRadius: topCornersOnly ? 0 : cornerRadius,
            bottomTrailingRadius: topCornersOnly ? 0 : cornerRadius,
            topTrailingRadius: cornerRadius,
            style: .continuous
        )
    }

    /// A panel at the bottom of the screen reaches its edge, under the home indicator, which its
    /// content stays above.
    private var outerEdges: Edge.Set { topCornersOnly ? .bottom : [] }

    public var body: some View {
        let c = theme.colors
        let blur = blurEnabled
        let shadowToken = sheet ? theme.shadow.overlay : theme.shadow.raised
        let blurStyle: UIBlurEffect.Style =
            theme.colorScheme == .dark ? .systemUltraThinMaterialDark : .systemUltraThinMaterialLight

        content
            .background {
                ZStack {
                    if blur {
                        SystemBlurView(style: blurStyle)
                        (sheet ? c.glassTintStrong : c.glassTint)
                        LinearGradient(
                            stops: [
                                .init(color: c.glassHighlight, location: 0),
                                .init(color: c.glassHighlight.opacity(0), location: 0.5),
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    } else {
                        c.glassFallback
                    }
                }
                .clipShape(panelShape)
                .ignoresSafeArea(.container, edges: outerEdges)
            }
            .overlay {
                panelShape
                    .strokeBorder(c.glassBorder, lineWidth: theme.border.widthThin)
                    .ignoresSafeArea(.container, edges: outerEdges)
            }
            .acmeShadow(shadowToken, colorOverride: c.glassShadow)
    }
}
