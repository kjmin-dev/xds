import SwiftUI
import UIKit

/// A drag on a view, by the platform's own recognizer: it knows the finger's velocity, begins only
/// in the direction asked for, and keeps a scroll view around the view from taking the drag. A
/// `DragGesture` does none of these before iOS 18, and there stops the scroll view for good.
struct PanRegion: UIViewRepresentable {
    enum Direction {
        /// A drag to the side. One up or down is the scroll view's.
        case horizontal
        case any
    }

    /// A drag so far, in the window's coordinates.
    struct Drag: Equatable {
        var translation: CGSize
        var velocity: CGSize
        var location: CGPoint
    }

    var direction: Direction
    var disabled = false
    /// Whether a touch at a point of the window is on what is drawn over the anchor, which nothing
    /// tells the recognizer where something else lies over it.
    var takes: (UIView, CGPoint) -> Bool = { _, _ in true }
    /// The view the drag is on, as it begins.
    var onBegin: (UIView) -> Void = { _ in }
    let onChange: (Drag) -> Void
    /// Nil where the system took the drag away.
    let onEnd: (Drag?) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> Anchor {
        let anchor = Anchor()
        anchor.isUserInteractionEnabled = false
        anchor.pan.addTarget(context.coordinator, action: #selector(Coordinator.panned))
        anchor.pan.delegate = context.coordinator
        anchor.pan.maximumNumberOfTouches = 1
        context.coordinator.anchor = anchor
        return anchor
    }

    func updateUIView(_ anchor: Anchor, context: Context) {
        context.coordinator.parent = self
    }

    static func dismantleUIView(_ anchor: Anchor, coordinator: Coordinator) {
        anchor.pan.view?.removeGestureRecognizer(anchor.pan)
    }

    /// Lies behind the view and tells where it is. The view itself is SwiftUI's to draw and has
    /// none of UIKit's, so the recognizer is on the outermost one, and minds this one's bounds.
    final class Anchor: UIView {
        let pan = UIPanGestureRecognizer()

        override func didMoveToWindow() {
            super.didMoveToWindow()
            pan.view?.removeGestureRecognizer(pan)
            guard let window else { return }
            var outermost: UIView = self
            while let parent = outermost.superview, parent !== window { outermost = parent }
            outermost.addGestureRecognizer(pan)
        }
    }

    @MainActor
    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var parent: PanRegion
        weak var anchor: Anchor?

        init(_ parent: PanRegion) {
            self.parent = parent
        }

        @objc func panned(_ pan: UIPanGestureRecognizer) {
            guard let anchor else { return }
            let translation = pan.translation(in: nil)
            let velocity = pan.velocity(in: nil)
            let drag = Drag(
                translation: CGSize(width: translation.x, height: translation.y),
                velocity: CGSize(width: velocity.x, height: velocity.y),
                location: pan.location(in: nil)
            )
            switch pan.state {
            case .began:
                parent.onBegin(anchor)
                parent.onChange(drag)
            case .changed: parent.onChange(drag)
            case .ended: parent.onEnd(drag)
            case .cancelled, .failed: parent.onEnd(nil)
            default: break
            }
        }

        func holds(_ touch: CGPoint, of recognizer: UIGestureRecognizer) -> Bool {
            guard let anchor, let view = recognizer.view, !parent.disabled else { return false }
            guard anchor.bounds.contains(anchor.convert(touch, from: view)) else { return false }
            // What a scroll view has moved out of itself is still there for the recognizer.
            var around = anchor.superview
            while let clip = around, clip !== view {
                if clip is UIScrollView, !clip.bounds.contains(clip.convert(touch, from: view)) { return false }
                around = clip.superview
            }
            return parent.takes(anchor, view.convert(touch, to: nil))
        }

        func gestureRecognizer(
            _ recognizer: UIGestureRecognizer, shouldReceive touch: UITouch
        ) -> Bool {
            holds(touch.location(in: recognizer.view), of: recognizer)
        }

        func gestureRecognizerShouldBegin(_ recognizer: UIGestureRecognizer) -> Bool {
            guard parent.direction == .horizontal,
                let velocity = (recognizer as? UIPanGestureRecognizer)?.velocity(in: nil)
            else { return true }
            return abs(velocity.x) > abs(velocity.y)
        }

        /// The drags of a scroll view wait to hear whether this one begins.
        func gestureRecognizer(
            _ recognizer: UIGestureRecognizer,
            shouldBeRequiredToFailBy other: UIGestureRecognizer
        ) -> Bool {
            other is UIPanGestureRecognizer && other.view is UIScrollView
        }
    }
}
