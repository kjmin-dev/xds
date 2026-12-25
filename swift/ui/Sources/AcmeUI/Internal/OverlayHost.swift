import SwiftUI
import UIKit

public extension EnvironmentValues {
    /// When true (used by off-screen preview rendering), modal overlays draw inline inside the
    /// current view hierarchy instead of presenting a separate UIKit modal controller so snapshots
    /// capture the exact overlay, backdrop scrim, and glass layer interactions.
    @Entry var acmeInlineOverlays: Bool = false
}

/// The controller an overlay is presented from. It tells when it has appeared, since nothing can be
/// presented from it before that.
class OverlayAnchorController: UIViewController {
    var onAppear: (() -> Void)?

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        onAppear?()
    }
}

/// Presents SwiftUI overlay content in a transparent full-screen UIKit modal controller so live
/// apps get native window layering, VoiceOver modal containment, and keyboard handling while
/// keeping exact xds theme, defaults, labels, color scheme, and animations.
struct ModalOverlayPresenter<OverlayContent: View>: UIViewControllerRepresentable {
    let isPresented: Bool
    let theme: AcmeThemeData
    let defaults: ComponentDefaults
    let labels: BuiltInLabels
    let colorScheme: ColorScheme
    let layoutDirection: LayoutDirection
    let glassBlurOverride: Bool?
    let sheetCoordinator: GlassSheetCoordinator?
    let overlayContent: () -> OverlayContent

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIViewController(context: Context) -> OverlayAnchorController {
        let vc = OverlayAnchorController()
        vc.view.backgroundColor = .clear
        vc.view.isUserInteractionEnabled = false
        return vc
    }

    /// The overlay with what it takes from the view that opens it. The controller it is shown in
    /// starts an environment of its own.
    func rootView(in environment: EnvironmentValues) -> AnyView {
        AnyView(
            overlayContent()
                .environment(\.acmeTheme, theme)
                .environment(\.acmeDefaults, defaults)
                .environment(\.acmeLabels, labels)
                .environment(\.colorScheme, colorScheme)
                .environment(\.layoutDirection, layoutDirection)
                .environment(\.locale, environment.locale)
                .environment(\.acmeGlassBlurOverride, glassBlurOverride)
                .environment(\.acmeGlassSheetCoordinator, sheetCoordinator)
        )
    }

    func updateUIViewController(_ anchor: OverlayAnchorController, context: Context) {
        update(anchor, coordinator: context.coordinator, environment: context.environment)
    }

    func update(
        _ anchor: OverlayAnchorController,
        coordinator: Coordinator,
        environment: EnvironmentValues
    ) {
        anchor.onAppear = nil
        if isPresented {
            let wrapped = rootView(in: environment)
            if let hosting = coordinator.hostingController {
                hosting.rootView = wrapped
            } else if !present(wrapped, from: anchor, coordinator: coordinator) {
                // A view that arrives with its overlay open is updated before it is in a window,
                // or while the screen it is on is still being presented, and maybe not again.
                anchor.onAppear = { [weak anchor, weak coordinator] in
                    guard let anchor, let coordinator else { return }
                    if present(wrapped, from: anchor, coordinator: coordinator) {
                        anchor.onAppear = nil
                    }
                }
            }
        } else if let hosting = coordinator.hostingController {
            coordinator.hostingController = nil
            if hosting.presentingViewController != nil {
                hosting.dismiss(animated: false)
            }
        }
    }

    /// Returns whether UIKit took the overlay, which it does not while the anchor is not in a
    /// window or another presentation is under way.
    private func present(
        _ content: AnyView,
        from anchor: OverlayAnchorController,
        coordinator: Coordinator
    ) -> Bool {
        guard anchor.view.window != nil else { return false }
        let hosting = UIHostingController(rootView: content)
        hosting.modalPresentationStyle = .overFullScreen
        hosting.modalTransitionStyle = .crossDissolve
        hosting.view.backgroundColor = .clear
        anchor.present(hosting, animated: false)
        guard hosting.presentingViewController != nil else { return false }
        coordinator.hostingController = hosting
        return true
    }

    static func dismantleUIViewController(_ anchor: OverlayAnchorController, coordinator: Coordinator) {
        anchor.onAppear = nil
        if let hosting = coordinator.hostingController, hosting.presentingViewController != nil {
            hosting.dismiss(animated: false)
        }
        coordinator.hostingController = nil
    }

    @MainActor
    final class Coordinator {
        var hostingController: UIHostingController<AnyView>?
    }
}

public extension View {
    @ViewBuilder
    func acmeOverlayPresentation<Overlay: View>(
        isPresented: Bool,
        inline: Bool,
        theme: AcmeThemeData,
        defaults: ComponentDefaults,
        labels: BuiltInLabels,
        colorScheme: ColorScheme,
        layoutDirection: LayoutDirection,
        glassBlurOverride: Bool?,
        sheetCoordinator: GlassSheetCoordinator?,
        @ViewBuilder content: @escaping () -> Overlay
    ) -> some View {
        if inline {
            overlay {
                if isPresented {
                    content()
                        .environment(\.acmeTheme, theme)
                        .environment(\.acmeDefaults, defaults)
                        .environment(\.acmeLabels, labels)
                        .environment(\.colorScheme, colorScheme)
                        .environment(\.layoutDirection, layoutDirection)
                        .environment(\.acmeGlassBlurOverride, glassBlurOverride)
                        .environment(\.acmeGlassSheetCoordinator, sheetCoordinator)
                }
            }
        } else {
            background(
                ModalOverlayPresenter(
                    isPresented: isPresented,
                    theme: theme,
                    defaults: defaults,
                    labels: labels,
                    colorScheme: colorScheme,
                    layoutDirection: layoutDirection,
                    glassBlurOverride: glassBlurOverride,
                    sheetCoordinator: sheetCoordinator,
                    overlayContent: content
                )
            )
        }
    }
}
