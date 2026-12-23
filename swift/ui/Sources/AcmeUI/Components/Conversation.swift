import SwiftUI
import UIKit

/// Scrollable feed of agent and user messages, which stays at its end while the reader is there,
/// with a control that jumps back to it.
///
/// A short feed takes its messages as `content` and draws them all. A long one takes `count` and
/// `renderItem`, and draws those near the ones in view; with `itemKey`, earlier messages put
/// before those it has do not move what is being read.
///
/// In a page that scrolls, where there is no height to fill, the feed is as tall as its messages
/// up to the height of the window.
public struct AcmeConversation<Content: View>: View {
    private let label: String
    private let empty: String?
    private let streaming: Bool
    private let atBottom: Bool?
    private let jumpToLatestLabel: String?
    private let onJumpToLatest: (() -> Void)?
    private let onAtBottomChange: ((Bool) -> Void)?
    private let messages: Messages

    private enum Messages {
        case none
        case all(() -> Content)
        case windowed(count: Int, key: ((Int) -> String)?, render: (Int) -> AnyView)
    }

    @State private var follower: FeedFollower
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    /// - Parameter atBottom: Whether the feed follows its end. Nil leaves it to the scroll.
    /// - Parameter onAtBottomChange: Called when the scroll reaches the end of the feed and when it
    ///   leaves it, whatever `atBottom` says.
    public init(
        label: String,
        empty: String? = nil,
        streaming: Bool = false,
        atBottom: Bool? = nil,
        jumpToLatestLabel: String? = nil,
        onJumpToLatest: (() -> Void)? = nil,
        onAtBottomChange: ((Bool) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.init(
            label: label, empty: empty, streaming: streaming, atBottom: atBottom,
            jumpToLatestLabel: jumpToLatestLabel, onJumpToLatest: onJumpToLatest,
            onAtBottomChange: onAtBottomChange, messages: .all(content))
    }

    private init(
        label: String,
        empty: String?,
        streaming: Bool,
        atBottom: Bool?,
        jumpToLatestLabel: String?,
        onJumpToLatest: (() -> Void)?,
        onAtBottomChange: ((Bool) -> Void)?,
        messages: Messages
    ) {
        self.label = label
        self.empty = empty
        self.streaming = streaming
        self.atBottom = atBottom
        self.jumpToLatestLabel = jumpToLatestLabel
        self.onJumpToLatest = onJumpToLatest
        self.onAtBottomChange = onAtBottomChange
        self.messages = messages
        self._follower = State(initialValue: FeedFollower(atBottom: atBottom ?? true))
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        BoundedHeightLayout(maxIdealHeight: follower.windowHeight) {
            feed
        }
        .frame(maxWidth: .infinity)
        .overlay(alignment: .bottom) {
            if !(atBottom ?? follower.atBottom) {
                AcmeButton(
                    jumpToLatestLabel ?? labels.jumpToLatest,
                    variant: .secondary,
                    size: .sm,
                    iconStart: .arrowDown
                ) {
                    follower.jump(animated: !theme.reducedMotion)
                    onJumpToLatest?()
                }
                .padding(.bottom, theme.space.s3)
            }
        }
        .background(c.backgroundBase)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
        .onAppear {
            // After the messages the feed opens with have appeared.
            DispatchQueue.main.async { follower.opened = true }
        }
    }

    private var asked: FeedFollower.Asked {
        FeedFollower.Asked(
            atBottom: atBottom, near: theme.space.s6, onAtBottomChange: onAtBottomChange)
    }

    @ViewBuilder
    private var feed: some View {
        switch messages {
        case .windowed(let count, let key, let render) where count > 0:
            FeedList(
                count: count,
                itemKey: key,
                renderItem: render,
                streaming: streaming,
                follower: follower,
                asked: asked,
                spacing: theme.space.s3
            )
        case .all(let content):
            shortFeed(content())
                .environment(\.acmeFeedArrival, FeedArrival { [follower] in follower.opened })
        default:
            shortFeed(
                Group {
                    if let empty, !empty.isEmpty {
                        AcmeText(empty, variant: .body, tone: .secondary)
                            .frame(maxWidth: .infinity, alignment: .center)
                            .padding(.vertical, theme.space.s6)
                    }
                }
            )
        }
    }

    private func shortFeed(_ content: some View) -> some View {
        ScrollView(.vertical) {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                content
                if streaming {
                    AcmeSpinner(size: .sm)
                }
            }
            .padding(theme.space.s3)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(EnclosingScrollView(follower: follower, asked: asked))
        }
    }
}

public extension AcmeConversation where Content == EmptyView {
    init(
        label: String,
        empty: String? = nil,
        streaming: Bool = false,
        atBottom: Bool? = nil,
        jumpToLatestLabel: String? = nil,
        onJumpToLatest: (() -> Void)? = nil,
        onAtBottomChange: ((Bool) -> Void)? = nil
    ) {
        self.init(
            label: label, empty: empty, streaming: streaming, atBottom: atBottom,
            jumpToLatestLabel: jumpToLatestLabel, onJumpToLatest: onJumpToLatest,
            onAtBottomChange: onAtBottomChange, messages: .none)
    }

    /// A feed of `count` messages that draws only those near the ones in view.
    ///
    /// - Parameter itemKey: What tells a message from the others, by its place from the oldest.
    init<Item: View>(
        label: String,
        count: Int,
        itemKey: ((Int) -> String)? = nil,
        empty: String? = nil,
        streaming: Bool = false,
        atBottom: Bool? = nil,
        jumpToLatestLabel: String? = nil,
        onJumpToLatest: (() -> Void)? = nil,
        onAtBottomChange: ((Bool) -> Void)? = nil,
        @ViewBuilder renderItem: @escaping (Int) -> Item
    ) {
        self.init(
            label: label, empty: empty, streaming: streaming, atBottom: atBottom,
            jumpToLatestLabel: jumpToLatestLabel, onJumpToLatest: onJumpToLatest,
            onAtBottomChange: onAtBottomChange,
            messages: .windowed(count: count, key: itemKey) { AnyView(renderItem($0)) })
    }
}

/// Fills the height it is offered. Where none is, inside another vertical scroll view, the feed
/// may not grow to the height of all its messages, or it would draw them all and scroll none.
private struct BoundedHeightLayout: Layout {
    let maxIdealHeight: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let feed = subviews.first else { return .zero }
        if proposal.height != nil { return feed.sizeThatFits(proposal) }
        let ideal = feed.sizeThatFits(proposal)
        return CGSize(width: ideal.width, height: min(ideal.height, maxIdealHeight))
    }

    func placeSubviews(
        in bounds: CGRect,
        proposal: ProposedViewSize,
        subviews: Subviews,
        cache: inout ()
    ) {
        subviews.first?.place(at: bounds.origin, proposal: ProposedViewSize(bounds.size))
    }
}

/// Follows the scroll view of a feed: whether it is at its end, and keeping it there while the
/// reader is. It reads the UIKit scroll view, since SwiftUI tells of neither the scroll nor who
/// moved it before iOS 18.
@MainActor
@Observable
final class FeedFollower: NSObject {
    /// What the app asks of the feed.
    struct Asked {
        var atBottom: Bool?
        /// How close to the end a scroll down has to come for the feed to follow it again.
        var near: CGFloat
        var onAtBottomChange: ((Bool) -> Void)?
    }

    /// A place is the end within a pixel or so: scroll positions are rounded to the screen's.
    private static let slack: CGFloat = 1

    /// Whether the scroll is at the end, as the feed draws it.
    private(set) var atBottom: Bool
    private(set) var windowHeight: CGFloat = 640

    @ObservationIgnored var opened = false
    @ObservationIgnored private var asked: Asked
    /// The same as `atBottom` before the view hears of it, which it may not in its own update.
    @ObservationIgnored private var scrolledToEnd: Bool
    /// Whether the feed is on its way to its end, whatever the app says of `atBottom`.
    @ObservationIgnored private var sent = false
    @ObservationIgnored private var animates = false
    @ObservationIgnored private var adjusts = false
    @ObservationIgnored private var last = (y: CGFloat.zero, end: CGFloat.zero)
    @ObservationIgnored private weak var scrollView: UIScrollView?
    @ObservationIgnored private var observations: [NSKeyValueObservation] = []

    init(atBottom: Bool) {
        self.atBottom = atBottom
        scrolledToEnd = atBottom
        asked = Asked(atBottom: nil, near: 0, onAtBottomChange: nil)
    }

    var follows: Bool { sent || (asked.atBottom ?? scrolledToEnd) }

    func update(_ asked: Asked) {
        self.asked = asked
        moved()
    }

    func attach(_ scrollView: UIScrollView) {
        guard scrollView !== self.scrollView else { return }
        self.scrollView = scrollView
        last = (place(scrollView), end(scrollView))
        let moved: @Sendable (UIScrollView, Any) -> Void = { [weak self] _, _ in
            MainActor.assumeIsolated { self?.moved() }
        }
        observations = [
            scrollView.observe(\.contentOffset) { moved($0, $1) },
            scrollView.observe(\.contentSize) { moved($0, $1) },
            scrollView.observe(\.bounds) { moved($0, $1) },
        ]
        scrollView.panGestureRecognizer.addTarget(self, action: #selector(panned))
        if let height = scrollView.window?.bounds.height, height > 0 { windowHeight = height }
        self.moved()
    }

    /// Content that arrived during a drag waits for its end: moving the feed under a finger would
    /// pull it away from what the finger holds.
    @objc private func panned(_ pan: UIPanGestureRecognizer) {
        guard pan.state == .ended || pan.state == .cancelled else { return }
        DispatchQueue.main.async { [weak self] in self?.moved() }
    }

    private func end(_ scrollView: UIScrollView) -> CGFloat {
        let inset = scrollView.adjustedContentInset
        return max(
            -inset.top, scrollView.contentSize.height + inset.bottom - scrollView.bounds.height)
    }

    /// Not past the end, where the scroll view bounces back from by itself.
    private func place(_ scrollView: UIScrollView) -> CGFloat {
        min(scrollView.contentOffset.y, end(scrollView))
    }

    private func moved() {
        guard let scrollView, scrollView.bounds.height > 0, !adjusts else { return }
        let (y, end) = (place(scrollView), end(scrollView))
        let before = last
        last = (y, end)
        let left = end - y
        // Content taken away moves the feed up as well, and nothing scrolled.
        let up = y < before.y - 0.5 && end >= before.end - 0.5
        if left <= Self.slack {
            sent = false
            setAtEnd(true)
        } else if up {
            sent = false
            setAtEnd(false)
        } else if !scrolledToEnd, y > before.y, left <= asked.near {
            setAtEnd(true)
        }
        if scrollView.isDragging { animates = false }
        // The last message may turn out shorter than its estimate, and leave the scroll past the
        // end. A scroll view brings back only what the finger took there.
        let past = scrollView.contentOffset.y - end > Self.slack && !scrollView.isDecelerating
        if left > Self.slack || past, follows, !scrollView.isDragging, !animates {
            adjust { $0.contentOffset.y = end }
        }
    }

    private func setAtEnd(_ next: Bool) {
        guard next != scrolledToEnd else { return }
        scrolledToEnd = next
        // This may run in an update of the view, which may not change its state or the app's.
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            atBottom = next
            asked.onAtBottomChange?(next)
        }
    }

    /// Moves the scroll without taking it for one of the reader's.
    func adjust(_ change: (UIScrollView) -> Void) {
        guard let scrollView else { return }
        unnoticed { change(scrollView) }
    }

    /// Makes a change that may move the scroll by itself. There may be no scroll to follow yet.
    func unnoticed(_ change: () -> Void) {
        adjusts = true
        change()
        adjusts = false
        if let scrollView { last = (place(scrollView), end(scrollView)) }
    }

    /// Scrolls to the end, and follows it again.
    func jump(animated: Bool) {
        guard let scrollView else { return }
        sent = true
        setAtEnd(true)
        let left = end(scrollView) - place(scrollView)
        // Farther away, the messages in between would only flash by, their heights not known yet.
        guard animated, left < 2 * scrollView.bounds.height else {
            moved()
            return
        }
        animates = true
        scrollView.setContentOffset(
            CGPoint(x: scrollView.contentOffset.x, y: end(scrollView)), animated: true)
        Task { [weak self] in
            // A little longer than UIKit scrolls. Content that arrived meanwhile moved the end.
            try? await Task.sleep(for: .milliseconds(400))
            self?.animates = false
            self?.moved()
        }
    }
}

/// Finds the scroll view a short feed is in, from inside its content.
private struct EnclosingScrollView: UIViewRepresentable {
    let follower: FeedFollower
    let asked: FeedFollower.Asked

    final class Finder: UIView {
        var follower: FeedFollower?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            guard window != nil else { return }
            var parent = superview
            while let view = parent {
                if let scrollView = view as? UIScrollView {
                    follower?.attach(scrollView)
                    return
                }
                parent = view.superview
            }
        }
    }

    func makeUIView(context: Context) -> Finder {
        let finder = Finder()
        finder.isUserInteractionEnabled = false
        return finder
    }

    func updateUIView(_ finder: Finder, context: Context) {
        finder.follower = follower
        follower.update(asked)
    }
}

/// The messages of a long feed, of which only those near the ones in view have a cell. A cell
/// sizes itself, so the height of a message is an estimate till it has been drawn once.
private struct FeedList: UIViewRepresentable {
    let count: Int
    let itemKey: ((Int) -> String)?
    let renderItem: (Int) -> AnyView
    let streaming: Bool
    let follower: FeedFollower
    let asked: FeedFollower.Asked
    let spacing: CGFloat

    enum Item: Hashable {
        case message(String)
        case streaming
    }

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> FeedCollectionView {
        let size = NSCollectionLayoutSize(
            widthDimension: .fractionalWidth(1), heightDimension: .estimated(96))
        let section = NSCollectionLayoutSection(
            group: .vertical(layoutSize: size, subitems: [NSCollectionLayoutItem(layoutSize: size)]))
        section.interGroupSpacing = spacing
        section.contentInsets = NSDirectionalEdgeInsets(
            top: spacing, leading: spacing, bottom: spacing, trailing: spacing)
        let view = FeedCollectionView(
            frame: .zero, collectionViewLayout: UICollectionViewCompositionalLayout(section: section))
        view.backgroundColor = .clear
        view.allowsSelection = false
        view.follower = follower
        context.coordinator.connect(view)
        return view
    }

    func updateUIView(_ view: FeedCollectionView, context: Context) {
        context.coordinator.parent = self
        context.coordinator.environment = context.environment
        context.coordinator.update(view)
        follower.update(asked)
    }

    func sizeThatFits(
        _ proposal: ProposedViewSize, uiView: FeedCollectionView, context: Context
    ) -> CGSize? {
        guard let width = proposal.width else { return nil }
        let content = uiView.collectionViewLayout.collectionViewContentSize.height
        return CGSize(width: width, height: proposal.height ?? content)
    }

    @MainActor
    final class Coordinator {
        var parent: FeedList
        var environment = EnvironmentValues()
        private var items: [Item] = []
        private var indexes: [Item: Int] = [:]
        private var source: UICollectionViewDiffableDataSource<Int, Item>?
        /// The newest message the feed opened with, which is no news.
        private let openedWith: Item?

        init(_ parent: FeedList) {
            self.parent = parent
            openedWith = Self.items(of: parent).last { $0 != .streaming }
        }

        static func items(of feed: FeedList) -> [Item] {
            var seen = Set<Item>()
            var items = (0..<feed.count).map { index in
                // Two messages of one key would be one message to the list.
                let item = Item.message(feed.itemKey?(index) ?? "\(index)")
                return seen.insert(item).inserted ? item : .message("\(index)\u{0}")
            }
            if feed.streaming { items.append(.streaming) }
            return items
        }

        func connect(_ view: FeedCollectionView) {
            let cell = UICollectionView.CellRegistration<UICollectionViewCell, Item> {
                [weak self] cell, _, item in
                cell.contentConfiguration = self?.configuration(of: item)
            }
            source = UICollectionViewDiffableDataSource(collectionView: view) { view, path, item in
                view.dequeueConfiguredReusableCell(using: cell, for: path, item: item)
            }
        }

        private func configuration(of item: Item) -> some UIContentConfiguration {
            let index = indexes[item] ?? 0
            let newest = indexes[item] == parent.count - 1
            let isNew = newest && item != openedWith
            return UIHostingConfiguration {
                Group {
                    if item == .streaming {
                        AcmeSpinner(size: .sm)
                    } else {
                        parent.renderItem(index)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .environment(\.acmeFeedArrival, FeedArrival { isNew })
                .environment(\.self, environment)
            }
            .margins(.all, 0)
            .minSize(height: 0)
        }

        func update(_ view: FeedCollectionView) {
            guard let source else { return }
            let next = Self.items(of: parent)
            if next != items {
                items = next
                indexes = Dictionary(uniqueKeysWithValues: next.enumerated().map { ($1, $0) })
                var snapshot = NSDiffableDataSourceSnapshot<Int, Item>()
                snapshot.appendSections([0])
                snapshot.appendItems(next)
                view.holdPlace()
                // It moves the scroll by itself, which is not the reader leaving the end.
                parent.follower.unnoticed { source.apply(snapshot, animatingDifferences: false) }
            }
            for path in view.indexPathsForVisibleItems {
                guard let item = source.itemIdentifier(for: path) else { continue }
                view.cellForItem(at: path)?.contentConfiguration = configuration(of: item)
            }
        }
    }
}

/// Keeps what is being read where it is on the screen. The messages above it are put in after it,
/// or turn out taller or shorter than their estimate as they come into view, and would move it.
private final class FeedCollectionView: UICollectionView {
    var follower: FeedFollower?
    /// The messages in view as they were last laid out, from the top down.
    private var settled: [(item: FeedList.Item, frame: CGRect)] = []
    /// Where the view was before its messages changed.
    private var held: CGFloat?

    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window != nil { follower?.attach(self) }
    }

    func holdPlace() {
        held = held ?? contentOffset.y
    }

    override func layoutSubviews() {
        let before = held ?? contentOffset.y
        held = nil
        super.layoutSubviews()
        if let follower, !follower.follows, let drift = drift(since: before), abs(drift) > 0.5 {
            let moves = isTracking || isDecelerating
            follower.adjust { view in
                let y = view.contentOffset.y + drift
                // Nothing brings a view at rest back from beyond its start.
                view.contentOffset.y = moves ? y : max(-view.adjustedContentInset.top, y)
            }
        }
        let messages = messages
        settled = indexPathsForVisibleItems.sorted().compactMap { path in
            guard let item = messages?.itemIdentifier(for: path),
                let frame = layoutAttributesForItem(at: path)?.frame
            else { return nil }
            return (item, frame)
        }
    }

    private var messages: UICollectionViewDiffableDataSource<Int, FeedList.Item>? {
        dataSource as? UICollectionViewDiffableDataSource<Int, FeedList.Item>
    }

    /// How far the layout moved the first message that is still in view, UIKit's own correction
    /// of the scroll included. Nil after a jump, which leaves nothing to hold on to.
    private func drift(since before: CGFloat) -> CGFloat? {
        for (item, frame) in settled
        where frame.maxY > before && frame.minY < before + bounds.height {
            guard let path = messages?.indexPath(for: item),
                let now = layoutAttributesForItem(at: path)?.frame
            else { continue }
            return (now.minY - contentOffset.y) - (frame.minY - before)
        }
        return nil
    }
}
