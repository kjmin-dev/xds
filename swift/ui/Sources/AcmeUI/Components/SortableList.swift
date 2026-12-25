import SwiftUI
import UIKit

public struct AcmeSortableListItem: Sendable, Hashable, Identifiable {
    public let id: String
    public let label: String
    public let description: String?
    /// Keeps its place: the others are moved around it.
    public let disabled: Bool

    public init(id: String, label: String, description: String? = nil, disabled: Bool = false) {
        self.id = id
        self.label = label
        self.description = description
        self.disabled = disabled
    }
}

/// The orders a SortableList goes through. Disabled items keep their place, and the others change
/// theirs among themselves.
struct SortableOrder {
    let ids: [String]
    let fixed: Set<String>

    init(_ items: [AcmeSortableListItem]) {
        ids = items.map(\.id)
        fixed = Set(items.filter(\.disabled).map(\.id))
    }

    var movable: [String] { ids.filter { !fixed.contains($0) } }

    /// The order with `id` at `place` among the items that move.
    func moving(_ id: String, to place: Int) -> [String] {
        var moved = movable
        guard let from = moved.firstIndex(of: id) else { return ids }
        moved.remove(at: from)
        moved.insert(id, at: max(0, min(place, moved.count)))
        var next = moved.makeIterator()
        return ids.map { fixed.contains($0) ? $0 : next.next() ?? $0 }
    }

    /// The order after a press on a move button: nil where there is no further to go.
    func stepping(_ id: String, by step: Int) -> [String]? {
        guard let from = movable.firstIndex(of: id), movable.indices.contains(from + step)
        else { return nil }
        return moving(id, to: from + step)
    }

    /// The order while the middle of `id` is dragged to `middle`: the one that puts it closest.
    func dropping(_ id: String, at middle: CGFloat, heights: [String: CGFloat], gap: CGFloat) -> [String] {
        let half = (heights[id] ?? 0) / 2
        let orders = movable.indices.map { moving(id, to: $0) }
        return orders.min { a, b in
            let to = { (order: [String]) in
                abs((Self.tops(of: order, heights: heights, gap: gap)[id] ?? 0) + half - middle)
            }
            return to(a) < to(b)
        } ?? ids
    }

    static func tops(of ids: [String], heights: [String: CGFloat], gap: CGFloat) -> [String: CGFloat] {
        var top: CGFloat = 0
        var tops: [String: CGFloat] = [:]
        for id in ids {
            tops[id] = top
            top += (heights[id] ?? 0) + gap
        }
        return tops
    }
}

/// Reorderable list: a row is dragged by its handle among the others, which make room for it, or
/// moved with its buttons.
public struct AcmeSortableList: View {
    private let label: String
    private let items: [AcmeSortableListItem]
    private let disabled: Bool
    private let moveUpLabel: String?
    private let moveDownLabel: String?
    private let onReorder: (([String]) -> Void)?

    private struct Dragged {
        let id: String
        /// How far the row is from its place in `order`, which it had as the drag began.
        var travel: CGFloat = 0
        var order: [String]
        var lifted = true
    }

    @State private var heights: [String: CGFloat] = [:]
    @State private var dragged: Dragged?
    @State private var scroller = EdgeScroller()
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String,
        items: [AcmeSortableListItem],
        disabled: Bool = false,
        moveUpLabel: String? = nil,
        moveDownLabel: String? = nil,
        onReorder: (([String]) -> Void)? = nil
    ) {
        self.label = label
        self.items = items
        self.disabled = disabled
        self.moveUpLabel = moveUpLabel
        self.moveDownLabel = moveDownLabel
        self.onReorder = onReorder
    }

    private var order: SortableOrder { SortableOrder(items) }

    private func step(_ id: String, by step: Int) {
        guard let next = order.stepping(id, by: step) else { return }
        AcmeHaptics.selection()
        withAnimation(theme.fastSpring) { onReorder?(next) }
    }

    private func begin(_ id: String, _ anchor: UIView) {
        AcmeHaptics.impactLight()
        dragged = Dragged(id: id, order: items.map(\.id))
        scroller.begin(around: anchor) { scrolled in drag(id, by: scrolled) }
    }

    /// `translation` is that of the finger over the list, which may itself have scrolled.
    private func drag(_ id: String, by translation: CGFloat) {
        guard var next = dragged, next.id == id else { return }
        let top = SortableOrder.tops(of: items.map(\.id), heights: heights, gap: theme.border.widthThin)[id] ?? 0
        let middle = top + (heights[id] ?? 0) / 2 + translation
        let order = order.dropping(id, at: middle, heights: heights, gap: theme.border.widthThin)
        if order != next.order { AcmeHaptics.selection() }
        next.travel = translation
        next.order = order
        // Only the others move by themselves: the row stays under the finger.
        withAnimation(theme.fastSpring) { dragged = next }
    }

    private func release(_ id: String, reorders: Bool) {
        scroller.end()
        guard var last = dragged, last.id == id else { return }
        let before = items.map(\.id)
        guard reorders, last.order != before else {
            withAnimation(theme.fastSpring) { dragged = nil }
            return
        }
        AcmeHaptics.impactLight()
        let gap = theme.border.widthThin
        let from = SortableOrder.tops(of: before, heights: heights, gap: gap)[id] ?? 0
        let to = SortableOrder.tops(of: last.order, heights: heights, gap: gap)[id] ?? 0
        onReorder?(last.order)
        // The app has put the row in its new place, which it is still on its way to.
        last.travel += from - to
        last.lifted = false
        dragged = last
        DispatchQueue.main.async {
            withAnimation(theme.fastSpring) { dragged = nil }
        }
    }

    /// How far a row is drawn from its place in `items`.
    private func shift(of id: String) -> CGFloat {
        guard let dragged else { return 0 }
        if id == dragged.id { return dragged.travel }
        guard dragged.lifted else { return 0 }
        let gap = theme.border.widthThin
        let now = SortableOrder.tops(of: items.map(\.id), heights: heights, gap: gap)
        let next = SortableOrder.tops(of: dragged.order, heights: heights, gap: gap)
        return (next[id] ?? 0) - (now[id] ?? 0)
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        VStack(alignment: .leading, spacing: theme.border.widthThin) {
            ForEach(items) { item in
                row(item)
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: {
                        heights[item.id] = $0
                    }
                    .offset(y: shift(of: item.id))
                    .transaction { transaction in
                        if dragged?.id == item.id, dragged?.lifted == true {
                            transaction.animation = nil
                        }
                    }
                    .zIndex(dragged?.id == item.id ? 1 : 0)
            }
        }
        // Shows between the rows, as the lines that divide them.
        .background(c.borderDefault)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private func row(_ item: AcmeSortableListItem) -> some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled || item.disabled
        let lifted = dragged?.id == item.id

        return HStack(spacing: theme.space.s2_5) {
            AcmeIcon(.gripVertical, size: .sm, color: inactive ? c.textDisabled : c.textSecondary)
                .frame(width: theme.sizes.targetMin, height: theme.sizes.targetMin)
                .background(
                    PanRegion(
                        direction: .any,
                        disabled: inactive,
                        onBegin: { begin(item.id, $0) },
                        onChange: { scroller.move(to: $0) },
                        onEnd: { release(item.id, reorders: $0 != nil) }
                    )
                )
                // The buttons do the same for assistive technology.
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: theme.space.s0_5) {
                AcmeText.styled(
                    item.label, variant: .bodyStrong, tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
                if let description = item.description, !description.isEmpty {
                    AcmeText.styled(
                        description, variant: .detail, tone: .inherit,
                        color: inactive ? c.textDisabled : c.textSecondary
                    )
                }
            }
            .padding(.vertical, theme.space.s1)

            Spacer(minLength: theme.space.s2)

            HStack(spacing: theme.space.s1) {
                moveButton(item, icon: .arrowUp, name: moveUpLabel ?? labels.moveUp, step: -1, inactive)
                moveButton(item, icon: .arrowDown, name: moveDownLabel ?? labels.moveDown, step: 1, inactive)
            }
        }
        .padding(.trailing, theme.space.s3)
        .padding(.vertical, theme.space.s1)
        .background(c.backgroundSurface)
        .acmeShadow(theme.shadow.raised, colorOverride: lifted ? nil : .clear)
    }

    private func moveButton(
        _ item: AcmeSortableListItem, icon: IconName, name: String, step: Int, _ inactive: Bool
    ) -> some View {
        AcmeIconButton(
            icon: icon,
            label: "\(name): \(item.label)",
            variant: .ghost,
            size: .sm,
            disabled: inactive || order.stepping(item.id, by: step) == nil
        ) {
            self.step(item.id, by: step)
        }
    }
}

/// Scrolls the scroll view around a drag while the finger is near one of its edges, and counts
/// what was scrolled as part of the drag.
@MainActor
final class EdgeScroller {
    private static let edge: CGFloat = 48
    /// Points a second at the edge itself.
    private static let speed: CGFloat = 480

    private weak var scrollView: UIScrollView?
    private var onMove: ((CGFloat) -> Void)?
    private var drag: PanRegion.Drag?
    private var from: CGFloat = 0
    private var link: CADisplayLink?

    func begin(around anchor: UIView, onMove: @escaping (CGFloat) -> Void) {
        self.onMove = onMove
        drag = nil
        var parent = anchor.superview
        while let view = parent {
            if let found = view as? UIScrollView, found.contentSize.height > found.bounds.height {
                scrollView = found
                from = found.contentOffset.y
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
        onMove?(drag.translation.height + (scrollView.map { $0.contentOffset.y - from } ?? 0))
    }

    /// How fast to scroll with the finger at `y` of a view between `top` and `bottom`.
    static func speed(at y: CGFloat, top: CGFloat, bottom: CGFloat) -> CGFloat {
        if y < top + edge { return -speed * min(1, (top + edge - y) / edge) }
        if y > bottom - edge { return speed * min(1, (y - bottom + edge) / edge) }
        return 0
    }

    @objc private func tick(_ link: CADisplayLink) {
        guard let scrollView, let drag else { return }
        let frame = scrollView.convert(scrollView.bounds, to: nil)
            .inset(by: scrollView.adjustedContentInset)
        let speed = Self.speed(at: drag.location.y, top: frame.minY, bottom: frame.maxY)
        guard speed != 0 else { return }
        let inset = scrollView.adjustedContentInset
        let end = max(-inset.top, scrollView.contentSize.height + inset.bottom - scrollView.bounds.height)
        let wanted = scrollView.contentOffset.y + speed * (link.targetTimestamp - link.timestamp)
        let next = max(-inset.top, min(end, wanted))
        guard next != scrollView.contentOffset.y else { return }
        scrollView.contentOffset.y = next
        report()
    }
}
