import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

/// A test host has no app to present a sheet in, so these hold what the presenter asks of UIKit.
@MainActor
final class OverlayHostTests: XCTestCase {
    private final class RecordingAnchor: OverlayAnchorController {
        var presented: [UIViewController] = []

        override func present(
            _ controller: UIViewController,
            animated: Bool,
            completion: (() -> Void)? = nil
        ) {
            presented.append(controller)
        }
    }

    private func presenter<Content: View>(
        isPresented: Bool = true,
        @ViewBuilder content: @escaping () -> Content
    ) -> ModalOverlayPresenter<Content> {
        ModalOverlayPresenter(
            isPresented: isPresented,
            theme: AcmeThemeData(),
            defaults: ComponentDefaults(),
            labels: .english,
            colorScheme: .light,
            layoutDirection: .leftToRight,
            glassBlurOverride: nil,
            sheetCoordinator: nil,
            overlayContent: content
        )
    }

    private func show(_ controller: UIViewController) -> UIWindow {
        let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 844))
        window.rootViewController = controller
        window.makeKeyAndVisible()
        RunLoop.main.run(until: Date().addingTimeInterval(0.1))
        return window
    }

    func testOverlayThatArrivesOpenIsPresentedOnceItsAnchorAppears() {
        let anchor = RecordingAnchor()
        let open = presenter { Color.red }
        let coordinator = open.makeCoordinator()
        open.update(anchor, coordinator: coordinator, environment: EnvironmentValues())
        XCTAssertEqual(anchor.presented.count, 0)

        let window = show(anchor)
        XCTAssertEqual(anchor.presented.count, 1)
        XCTAssertNotNil(window.rootViewController)
    }

    func testOverlayClosedBeforeItsAnchorAppearsIsNotPresented() {
        let anchor = RecordingAnchor()
        let open = presenter { Color.red }
        let coordinator = open.makeCoordinator()
        open.update(anchor, coordinator: coordinator, environment: EnvironmentValues())
        presenter(isPresented: false) { Color.red }
            .update(anchor, coordinator: coordinator, environment: EnvironmentValues())

        _ = show(anchor)
        XCTAssertEqual(anchor.presented.count, 0)
    }

    func testOverlayKeepsTheLocaleOfTheViewThatOpensIt() {
        struct Probe: View {
            let onRead: (Locale) -> Void
            @Environment(\.locale) private var locale
            var body: some View {
                Color.clear.onAppear { onRead(locale) }
            }
        }
        let korean = Locale(identifier: "ko_KR")
        var read: Locale?
        var environment = EnvironmentValues()
        environment.locale = korean
        _ = HostedView(presenter { Probe { read = $0 } }.rootView(in: environment))
        XCTAssertEqual(read, korean)
    }
}
