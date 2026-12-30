import SwiftUI
import UIKit

/// Scrolls the scroll view around a drag while the finger is near one of its edges, and counts
/// what was scrolled as part of the drag.
@MainActor
final class EdgeScroller {
    private let axis: Axis

    private static let edge: CGFloat = 48
    /// Points a second at the edge itself.
    private static let speed: CGFloat = 480

    private weak var scrollView: UIScrollView?
    private var onMove: ((CGFloat) -> Void)?
    private var drag: PanRegion.Drag?
    private var from: CGFloat = 0
    private var link: CADisplayLink?

    init(axis: Axis = .vertical) {
        self.axis = axis
    }

    private func offset(of view: UIScrollView) -> CGFloat {
        axis == .vertical ? view.contentOffset.y : view.contentOffset.x
    }

    private func overflows(_ view: UIScrollView) -> Bool {
        axis == .vertical
            ? view.contentSize.height > view.bounds.height : view.contentSize.width > view.bounds.width
    }

    func begin(around anchor: UIView, onMove: @escaping (CGFloat) -> Void) {
        self.onMove = onMove
        drag = nil
        var parent = anchor.superview
        while let view = parent {
            if let found = view as? UIScrollView, overflows(found) {
                scrollView = found
                from = offset(of: found)
                break
            }
            parent = view.superview
        }
        guard scrollView != nil else { return }
        let link = CADisplayLink(target: self, selector: #selector(tick))
        link.add(to: .main, forMode: .common)
        self.link = link
    }

    func move(to drag: PanRegion.Drag) {
        self.drag = drag
        report()
    }

    func end() {
        link?.invalidate()
        link = nil
        scrollView = nil
        onMove = nil
    }

    private func report() {
        guard let drag else { return }
        let moved = axis == .vertical ? drag.translation.height : drag.translation.width
        onMove?(moved + (scrollView.map { offset(of: $0) - from } ?? 0))
    }

    /// How fast to scroll with the finger at `y` of a view between `top` and `bottom`, or as far
    /// across one between its left and its right.
    static func speed(at y: CGFloat, top: CGFloat, bottom: CGFloat) -> CGFloat {
        if y < top + edge { return -speed * min(1, (top + edge - y) / edge) }
        if y > bottom - edge { return speed * min(1, (y - bottom + edge) / edge) }
        return 0
    }

    @objc private func tick(_ link: CADisplayLink) {
        scroll(for: link.targetTimestamp - link.timestamp)
    }

    /// Scrolls as far as the finger asks for in this many seconds.
    func scroll(for seconds: TimeInterval) {
        guard let scrollView, let drag else { return }
        let frame = scrollView.convert(scrollView.bounds, to: nil)
            .inset(by: scrollView.adjustedContentInset)
        let vertical = axis == .vertical
        let speed = vertical
            ? Self.speed(at: drag.location.y, top: frame.minY, bottom: frame.maxY)
            : Self.speed(at: drag.location.x, top: frame.minX, bottom: frame.maxX)
        guard speed != 0 else { return }
        let inset = scrollView.adjustedContentInset
        let start = vertical ? -inset.top : -inset.left
        let end = vertical
            ? scrollView.contentSize.height + inset.bottom - scrollView.bounds.height
            : scrollView.contentSize.width + inset.right - scrollView.bounds.width
        let wanted = offset(of: scrollView) + speed * seconds
        let next = max(start, min(max(start, end), wanted))
        guard next != offset(of: scrollView) else { return }
        if vertical { scrollView.contentOffset.y = next } else { scrollView.contentOffset.x = next }
        report()
    }
}
