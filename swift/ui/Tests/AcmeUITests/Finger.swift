import UIKit
import XCTest

@testable import AcmeUI

/// A finger on a `PanRegion`: the recognizer the region set up tells its coordinator of a drag,
/// with the numbers of the test in place of those UIKit reads off the screen.
@MainActor
final class Finger {
    private final class Pan: UIPanGestureRecognizer {
        var phase = State.possible
        var moved = CGPoint.zero
        var speed = CGPoint.zero
        var place = CGPoint.zero

        override var state: State {
            get { phase }
            set { phase = newValue }
        }
        override func translation(in view: UIView?) -> CGPoint { moved }
        override func velocity(in view: UIView?) -> CGPoint { speed }
        override func location(in view: UIView?) -> CGPoint { place }
    }

    private let pan = Pan()
    private let start: CGPoint
    private let coordinator: PanRegion.Coordinator

    /// The regions from the top, and from the left where they are beside each other.
    static func regions(_ hosted: HostedView) -> [PanRegion.Anchor] {
        let place = { (anchor: PanRegion.Anchor) in
            let frame = anchor.convert(anchor.bounds, to: nil)
            return (frame.minY.rounded(), frame.minX)
        }
        return hosted.views(PanRegion.Anchor.self).sorted { place($0) < place($1) }
    }

    init(on hosted: HostedView, region: Int = 0) throws {
        let anchor = Self.regions(hosted)[region]
        XCTAssertNotNil(anchor.pan.view, "the recognizer is on a view that takes touches")
        coordinator = try XCTUnwrap(anchor.pan.delegate as? PanRegion.Coordinator)
        let frame = anchor.convert(anchor.bounds, to: nil)
        start = CGPoint(x: frame.midX, y: frame.midY)
        send(.began, by: .zero)
    }

    static func begins(_ hosted: HostedView, velocity: CGPoint) throws -> Bool {
        let anchor = try XCTUnwrap(hosted.views(PanRegion.Anchor.self).first)
        let pan = Pan()
        pan.speed = velocity
        return try XCTUnwrap(anchor.pan.delegate).gestureRecognizerShouldBegin?(pan) ?? true
    }

    private func send(_ state: UIGestureRecognizer.State, by moved: CGPoint, velocity: CGPoint = .zero) {
        pan.phase = state
        pan.moved = moved
        pan.speed = velocity
        pan.place = CGPoint(x: start.x + moved.x, y: start.y + moved.y)
        coordinator.panned(pan)
    }

    func move(x: CGFloat = 0, y: CGFloat = 0) {
        send(.changed, by: CGPoint(x: x, y: y))
    }

    func lift(velocity: CGPoint = .zero) {
        send(.ended, by: pan.moved, velocity: velocity)
    }

    func cancel() {
        send(.cancelled, by: pan.moved)
    }
}
