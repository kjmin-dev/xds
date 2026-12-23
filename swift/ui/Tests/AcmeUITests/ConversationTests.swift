import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class ConversationTests: XCTestCase {
    @MainActor
    @Observable
    final class Feed {
        var messages: [String]
        var atBottomChanges: [Bool] = []
        var jumps = 0
        /// By the view that draws it: another may draw a message before the last one is gone.
        @ObservationIgnored var drawn: [UUID: (id: String, frame: CGRect)] = [:]

        var mounted: Set<String> { Set(drawn.values.map(\.id)) }
        var frames: [String: CGRect] {
            Dictionary(drawn.values.map { ($0.id, $0.frame) }, uniquingKeysWith: { $1 })
        }

        init(count: Int) {
            messages = (0..<count).map { "Message \($0)" }
        }
    }

    /// A message of a height of its own, which tells where it is.
    private struct Row: View {
        let feed: Feed
        let id: String

        @State private var view = UUID()

        private var height: CGFloat {
            let number = Int(id.split(separator: " ").last ?? "") ?? 0
            return 40 + CGFloat(abs(number) * 37 % 160)
        }

        var body: some View {
            AcmeText(id)
                .frame(height: height, alignment: .top)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: {
                    feed.drawn[view] = (id, $0)
                }
                .onDisappear { feed.drawn[view] = nil }
        }
    }

    private struct Short: View {
        let feed: Feed
        var streaming = false

        var body: some View {
            AcmeConversation(
                label: "Agent", streaming: streaming,
                onJumpToLatest: { feed.jumps += 1 },
                onAtBottomChange: { feed.atBottomChanges.append($0) }
            ) {
                ForEach(feed.messages, id: \.self) { Row(feed: feed, id: $0) }
            }
            .frame(height: 500)
        }
    }

    private struct Long: View {
        let feed: Feed

        var body: some View {
            AcmeConversation(
                label: "Agent",
                count: feed.messages.count,
                itemKey: { feed.messages[$0] },
                onAtBottomChange: { feed.atBottomChanges.append($0) }
            ) {
                Row(feed: feed, id: feed.messages[$0])
            }
            .frame(height: 500)
        }
    }

    private func distanceToEnd(_ view: UIScrollView) -> CGFloat {
        view.contentSize.height + view.adjustedContentInset.bottom - view.bounds.height
            - view.contentOffset.y
    }

    // behavior: Conversation.sticksToBottom
    func testFeedStaysAtItsEndAsContentArrivesAndGrows() throws {
        let feed = Feed(count: 20)
        let hosted = HostedView(AcmeTheme { Short(feed: feed) })
        let view = try XCTUnwrap(hosted.scrollViews.first)
        XCTAssertGreaterThan(view.contentSize.height, 1000)
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1, "opens at its end")

        let before = view.contentSize.height
        feed.messages += ["Message 100", "Message 101"]
        hosted.settle()
        XCTAssertGreaterThan(view.contentSize.height, before + 80)
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1, "without `streaming`")
        XCTAssertEqual(feed.atBottomChanges, [])
    }

    // behavior: Conversation.releasesOnScrollUp
    func testScrollingUpLetsGoOfTheEnd() throws {
        let feed = Feed(count: 20)
        let hosted = HostedView(AcmeTheme { Short(feed: feed, streaming: true) })
        let view = try XCTUnwrap(hosted.scrollViews.first)
        let leaves = hosted.leaves().count

        // However little, and in the middle of a stream.
        view.contentOffset.y -= 30
        hosted.settle()
        XCTAssertEqual(feed.atBottomChanges, [false])
        XCTAssertGreaterThan(hosted.leaves().count, leaves, "the jump control is there")

        let place = view.contentOffset.y
        feed.messages.append("Message 100")
        hosted.settle()
        XCTAssertEqual(view.contentOffset.y, place, accuracy: 0.5)
        XCTAssertGreaterThan(distanceToEnd(view), 30)

        // Back near the end, it follows again.
        view.contentOffset.y += distanceToEnd(view) - 10
        hosted.settle()
        XCTAssertEqual(feed.atBottomChanges, [false, true])
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1)
    }

    // behavior: Conversation.jumpsToLatest
    func testJumpControlScrollsToTheEndAndFollowsAgain() throws {
        let feed = Feed(count: 20)
        let hosted = HostedView(AcmeTheme(motion: .reduced) { Short(feed: feed) })
        let view = try XCTUnwrap(hosted.scrollViews.first)
        view.contentOffset.y = 0
        hosted.settle()
        XCTAssertEqual(feed.atBottomChanges, [false])

        try hosted.press("Jump to latest")
        hosted.settle()
        XCTAssertEqual(feed.jumps, 1)
        XCTAssertEqual(feed.atBottomChanges, [false, true])
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1)
        XCTAssertNil(hosted.element("Jump to latest"))

        feed.messages.append("Message 100")
        hosted.settle()
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1)
    }

    func testTheAppsWordOnAtBottomWins() throws {
        let feed = Feed(count: 20)
        let hosted = HostedView(
            AcmeTheme {
                AcmeConversation(label: "Agent", atBottom: false) {
                    ForEach(feed.messages, id: \.self) { Row(feed: feed, id: $0) }
                }
                .frame(height: 500)
            }
        )
        let view = try XCTUnwrap(hosted.scrollViews.first)
        XCTAssertEqual(view.contentOffset.y, 0, accuracy: 1)
        XCTAssertNotNil(hosted.element("Jump to latest"))
    }

    // behavior: Conversation.windowsLongFeed
    func testLongFeedDrawsWhatIsNearTheViewAndKeepsItsPlace() throws {
        let feed = Feed(count: 1000)
        let hosted = HostedView(AcmeTheme { Long(feed: feed) })
        let view = try XCTUnwrap(hosted.scrollViews.first)
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1)
        XCTAssertTrue(feed.mounted.contains("Message 999"))
        XCTAssertLessThan(feed.mounted.count, 40)
        feed.messages.append("Message 1000")
        hosted.settle()
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1)
        feed.messages.insert("Earlier -51", at: 0)
        hosted.settle()
        XCTAssertEqual(distanceToEnd(view), 0, accuracy: 1)
        XCTAssertEqual(feed.atBottomChanges, [], "nobody scrolled")

        // Up through messages never drawn, whose heights become known on the way: what is read
        // moves by what was scrolled, and by nothing else.
        for _ in 0..<12 {
            let window = view.convert(view.bounds, to: hosted.window)
            let before = feed.frames.filter { $0.value.minY > window.minY && $0.value.maxY < window.maxY }
            view.contentOffset.y -= 150
            hosted.settle()
            let moved = before.compactMap { id, frame in
                feed.frames[id].map { $0.minY - frame.minY }
            }
            XCTAssertFalse(moved.isEmpty)
            for distance in moved { XCTAssertEqual(distance, 150, accuracy: 1) }
        }
        XCTAssertLessThan(feed.mounted.count, 40)

        // Earlier messages do not move it either.
        let window = view.convert(view.bounds, to: hosted.window)
        let reading = feed.frames.filter { $0.value.minY > window.minY && $0.value.maxY < window.maxY }
        XCTAssertFalse(reading.isEmpty)
        feed.messages.insert(contentsOf: (1...50).map { "Earlier -\($0)" }, at: 0)
        hosted.settle()
        for (id, frame) in reading {
            XCTAssertEqual(try XCTUnwrap(feed.frames[id]).minY, frame.minY, accuracy: 1, id)
        }

        // Nor do new ones.
        feed.messages.append("Message 2000")
        hosted.settle()
        for (id, frame) in reading {
            XCTAssertEqual(try XCTUnwrap(feed.frames[id]).minY, frame.minY, accuracy: 1, id)
        }
    }

    func testFeedInAPageThatScrollsIsNoTallerThanTheWindow() throws {
        let feed = Feed(count: 1000)
        let hosted = HostedView(
            AcmeTheme {
                ScrollView {
                    AcmeConversation(label: "Agent", count: 1000) { index in
                        Row(feed: feed, id: feed.messages[index])
                    }
                }
            }
        )
        XCTAssertLessThanOrEqual(hosted.scrollViews.last?.bounds.height ?? .infinity, 845)
        XCTAssertLessThan(feed.mounted.count, 60)
    }
}
