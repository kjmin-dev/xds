import SwiftUI
import UIKit

public extension EnvironmentValues {
    /// When true (used by off-screen preview rendering), modal overlays draw inline inside the
    /// current view hierarchy instead of presenting a separate UIKit modal controller so snapshots
    /// capture the exact overlay, backdrop scrim, and glass layer interactions.
    @Entry var acmeInlineOverlays: Bool = false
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

    func makeUIViewController(context: Context) -> UIViewController {
        let vc = UIViewController()
        vc.view.backgroundColor = .clear
        vc.view.isUserInteractionEnabled = false
        return vc
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {
        if isPresented {
            let wrapped = AnyView(
                overlayContent()
                    .environment(\.acmeTheme, theme)
                    .environment(\.acmeDefaults, defaults)
                    .environment(\.acmeLabels, labels)
                    .environment(\.colorScheme, colorScheme)
                    .environment(\.layoutDirection, layoutDirection)
                    .environment(\.acmeGlassBlurOverride, glassBlurOverride)
                    .environment(\.acmeGlassSheetCoordinator, sheetCoordinator)
            )
            if let hosting = context.coordinator.hostingController {
                hosting.rootView = wrapped
            } else if uiViewController.view.window != nil {
                let hosting = UIHostingController(rootView: wrapped)
                hosting.modalPresentationStyle = .overFullScreen
                hosting.modalTransitionStyle = .crossDissolve
                hosting.view.backgroundColor = .clear
                context.coordinator.hostingController = hosting
                uiViewController.present(hosting, animated: false)
            }
        } else if let hosting = context.coordinator.hostingController {
            context.coordinator.hostingController = nil
            if hosting.presentingViewController != nil {
                hosting.dismiss(animated: false)
            }
        }
    }

    static func dismantleUIViewController(_ uiViewController: UIViewController, coordinator: Coordinator) {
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

extension View {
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
