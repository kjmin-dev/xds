import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

/// A finger on a `PanRegion`: the recognizer the region set up tells its coordinator of a drag,
/// with the numbers of the test in place of those UIKit reads off the screen.
@MainActor
private final class Finger {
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

    init(on hosted: HostedView, region: Int = 0) throws {
        let anchors = hosted.views(PanRegion.Anchor.self)
            .sorted { $0.convert($0.bounds, to: nil).minY < $1.convert($1.bounds, to: nil).minY }
        let anchor = anchors[region]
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

@MainActor
final class TouchComponentsTests: XCTestCase {
    /// Tells where it is drawn.
    private final class Place {
        var x: CGFloat = 0
        var y: [String: CGFloat] = [:]
    }

    // MARK: SwipeableRow

    private func swipeable(
        _ place: Place, direction: LayoutDirection = .leftToRight, actions: @escaping (String) -> Void = { _ in }
    ) -> HostedView {
        HostedView(
            AcmeTheme(motion: .reduced) {
                AcmeSwipeableRow(
                    label: "Mail",
                    leadingActions: [AcmeSwipeAction(id: "pin", label: "Pin", icon: .pin)],
                    trailingActions: [
                        AcmeSwipeAction(id: "archive", label: "Archive"),
                        AcmeSwipeAction(id: "delete", label: "Delete", tone: .danger),
                    ],
                    onAction: actions
                ) {
                    AcmeText("Hello").frame(height: 60)
                        .background(
                            GeometryReader { proxy in
                                let x = proxy.frame(in: .global).minX
                                Color.clear.onChange(of: x, initial: true) { place.x = $1 }
                            }
                        )
                }
            }
            .environment(\.layoutDirection, direction)
        )
    }

    // behavior: SwipeableRow.followsFinger
    func testRowFollowsTheFingerAndSettles() throws {
        let place = Place()
        let hosted = swipeable(place)
        let rest = place.x
        let action: CGFloat = 80

        var finger = try Finger(on: hosted)
        finger.move(x: -50)
        hosted.settle()
        XCTAssertEqual(place.x, rest - 50, accuracy: 0.5)
        finger.move(x: -70)
        finger.lift()
        hosted.settle()
        XCTAssertEqual(place.x, rest, accuracy: 0.5, "less than half of two actions")

        finger = try Finger(on: hosted)
        finger.move(x: -90)
        finger.lift()
        hosted.settle()
        XCTAssertEqual(place.x, rest - 2 * action, accuracy: 0.5, "past half")

        finger = try Finger(on: hosted)
        finger.move(x: 20)
        hosted.settle()
        XCTAssertEqual(place.x, rest - 2 * action + 20, accuracy: 0.5, "from where it was")
        finger.lift(velocity: CGPoint(x: 900, y: 0))
        hosted.settle()
        XCTAssertEqual(place.x, rest, accuracy: 0.5, "a flick closes")

        finger = try Finger(on: hosted)
        finger.move(x: 15)
        finger.lift(velocity: CGPoint(x: 900, y: 0))
        hosted.settle()
        XCTAssertEqual(place.x, rest + action, accuracy: 0.5, "a flick opens the leading side")

        finger = try Finger(on: hosted)
        finger.move(x: -60)
        finger.cancel()
        hosted.settle()
        XCTAssertEqual(place.x, rest + action, accuracy: 0.5, "a cancelled drag changes nothing")

        // A drag up or down is the page's.
        XCTAssertFalse(try Finger.begins(hosted, velocity: CGPoint(x: 100, y: 300)))
        XCTAssertTrue(try Finger.begins(hosted, velocity: CGPoint(x: -300, y: 100)))
    }

    func testRowFollowsTheFingerFromRightToLeft() throws {
        let place = Place()
        let hosted = swipeable(place, direction: .rightToLeft)
        let rest = place.x
        let finger = try Finger(on: hosted)
        finger.move(x: 50)
        hosted.settle()
        XCTAssertEqual(place.x, rest + 50, accuracy: 0.5)
        // The trailing actions, which are on the left: 160 wide.
        finger.move(x: 90)
        finger.lift()
        hosted.settle()
        XCTAssertEqual(place.x, rest + 160, accuracy: 0.5)
    }

    // behavior: SwipeableRow.offersActionsWithoutSwipe
    func testActionsAreReachedWithoutASwipe() throws {
        var done: [String] = []
        let hosted = swipeable(Place()) { done.append($0) }
        let names = Set((hosted.element("Hello")?.accessibilityCustomActions ?? []).map(\.name))
        XCTAssertEqual(names, ["Pin", "Archive", "Delete"])
        try hosted.perform("Archive", on: "Hello")
        try hosted.perform("Pin", on: "Hello")
        XCTAssertEqual(done, ["archive", "pin"])
    }

    // MARK: WheelPicker

    @MainActor
    @Observable
    final class Choice {
        var value: String
        var changes: [String] = []
        @ObservationIgnored var takes = true

        init(_ value: String) {
            self.value = value
        }
    }

    private struct WheelHost: View {
        let choice: Choice

        var body: some View {
            AcmeWheelPicker(
                label: "Time",
                options: (0..<8).map {
                    AcmeWheelOption(value: "\($0)", label: "Hour \($0)", disabled: $0 == 3 || $0 == 4)
                },
                value: choice.value
            ) {
                choice.changes.append($0)
                if choice.takes { choice.value = $0 }
            }
        }
    }

    private func turn(_ wheel: UIPickerView, to row: Int) {
        wheel.selectRow(row, inComponent: 0, animated: false)
        wheel.delegate?.pickerView?(wheel, didSelectRow: row, inComponent: 0)
    }

    // behavior: WheelPicker.settlesOnOption
    func testWheelSettlesOnAnEnabledOptionAndReportsItOnce() throws {
        let choice = Choice("1")
        let hosted = HostedView(AcmeTheme(motion: .reduced) { WheelHost(choice: choice) })
        let wheel = try XCTUnwrap(hosted.views(UIPickerView.self).first)
        XCTAssertEqual(wheel.selectedRow(inComponent: 0), 1)

        turn(wheel, to: 2)
        hosted.settle()
        XCTAssertEqual(choice.changes, ["2"])

        // Over the disabled ones, on the way down and on the way up.
        turn(wheel, to: 3)
        hosted.settle()
        XCTAssertEqual(wheel.selectedRow(inComponent: 0), 5)
        XCTAssertEqual(choice.changes, ["2", "5"])
        turn(wheel, to: 4)
        hosted.settle()
        XCTAssertEqual(wheel.selectedRow(inComponent: 0), 2)
        XCTAssertEqual(choice.changes, ["2", "5", "2"])

        // An app that does not take the value has the wheel back at its own.
        choice.takes = false
        turn(wheel, to: 7)
        hosted.settle()
        XCTAssertEqual(choice.changes.last, "7")
        XCTAssertEqual(wheel.selectedRow(inComponent: 0), 2)
        // The platform's element for the wheel is its column, which asks for its name.
        let naming = try XCTUnwrap(wheel.delegate as? UIPickerViewAccessibilityDelegate)
        XCTAssertEqual(naming.pickerView?(wheel, accessibilityLabelForComponent: 0), "Time")
    }

    // behavior: WheelPicker.followsValue
    func testWheelTurnsToAValueTheAppChanges() throws {
        let choice = Choice("1")
        let hosted = HostedView(AcmeTheme { WheelHost(choice: choice) })
        let wheel = try XCTUnwrap(hosted.views(UIPickerView.self).first)
        choice.value = "6"
        hosted.settle(1)
        XCTAssertEqual(wheel.selectedRow(inComponent: 0), 6)
        XCTAssertEqual(choice.changes, [])
    }

    // MARK: PullToRefresh

    func testRefreshLastsAsLongAsTheAppSaysAndIsAnActionOfTheContent() async throws {
        let refresh = PullRefresh()
        var calls = 0
        let pull = Task { await refresh.pull { calls += 1; refresh.refreshing = true } }
        try await Task.sleep(for: .milliseconds(150))
        XCTAssertEqual(calls, 1)
        XCTAssertTrue(refresh.pulled)
        refresh.refreshing = false
        await pull.value
        XCTAssertFalse(refresh.pulled)

        // An app that had nothing to refresh does not keep the indicator.
        await refresh.pull { calls += 1 }
        XCTAssertEqual(calls, 2)

        let hosted = HostedView(
            AcmeTheme { AcmePullToRefresh(refreshing: false, onRefresh: { calls += 1 }) { AcmeText("Row") } })
        XCTAssertNotNil(hosted.scrollViews.first?.refreshControl, "the platform's own control")
    }

    // MARK: SortableList

    @MainActor
    @Observable
    final class Stages {
        var items = ["a", "b", "c", "d", "e"].map {
            AcmeSortableListItem(id: $0, label: "Stage \($0)", disabled: $0 == "c")
        }
        var orders: [[String]] = []
    }

    private struct StagesHost: View {
        let stages: Stages

        var body: some View {
            AcmeSortableList(label: "Stages", items: stages.items) { ids in
                stages.orders.append(ids)
                stages.items = ids.compactMap { id in stages.items.first { $0.id == id } }
            }
        }
    }

    /// The handles' places, from the top.
    private func handles(_ hosted: HostedView) -> [CGFloat] {
        hosted.views(PanRegion.Anchor.self).map { $0.convert($0.bounds, to: nil).midY }.sorted()
    }

    // behavior: SortableList.dragsToReorder
    func testDraggingAHandleMovesTheRowAndReportsOnRelease() throws {
        let stages = Stages()
        let hosted = HostedView(AcmeTheme(motion: .reduced) { StagesHost(stages: stages) })
        let rows = handles(hosted)
        let row = rows[1] - rows[0]

        var finger = try Finger(on: hosted, region: 0)
        for step in 1...8 { finger.move(y: row * 3 * CGFloat(step) / 8) }
        hosted.settle()
        XCTAssertEqual(stages.orders, [], "not before the release")
        // The dragged row is under the finger, and the others have made room for it.
        XCTAssertEqual(handles(hosted).count, 5)
        XCTAssertEqual(handles(hosted)[0], rows[0], accuracy: 1)
        finger.lift()
        hosted.settle()
        // Around the disabled one, which keeps its place.
        XCTAssertEqual(stages.orders, [["b", "d", "c", "a", "e"]])
        XCTAssertEqual(handles(hosted)[3], rows[3], accuracy: 1)

        finger = try Finger(on: hosted, region: 4)
        finger.move(y: -row * 4)
        finger.cancel()
        hosted.settle()
        XCTAssertEqual(stages.orders.count, 1, "a cancelled drag puts it back")
        XCTAssertEqual(handles(hosted), rows)

        // A drag that ends where it began is no new order.
        finger = try Finger(on: hosted, region: 1)
        finger.move(y: 6)
        finger.lift()
        hosted.settle()
        XCTAssertEqual(stages.orders.count, 1)

        // The disabled row takes no drag.
        let disabled = hosted.views(PanRegion.Anchor.self)
            .compactMap { $0.pan.delegate as? PanRegion.Coordinator }.filter(\.parent.disabled)
        XCTAssertEqual(disabled.count, 1)
    }

    // behavior: SortableList.movesWithButtons
    func testMoveButtonsMoveARowAndStayWithIt() throws {
        let stages = Stages()
        let hosted = HostedView(AcmeTheme(motion: .reduced) { StagesHost(stages: stages) })
        let button = try XCTUnwrap(hosted.element("Move down: Stage b"))
        let before = button.accessibilityFrame
        try hosted.press("Move down: Stage b")
        XCTAssertEqual(stages.orders.last, ["a", "d", "c", "b", "e"])
        // The same element, in the row's new place, so the focus on it goes along.
        let after = try XCTUnwrap(hosted.element("Move down: Stage b"))
        XCTAssertTrue(after === button)
        XCTAssertGreaterThan(after.accessibilityFrame.minY, before.minY + 50)

        try hosted.press("Move up: Stage b")
        XCTAssertEqual(stages.orders.last, ["a", "b", "c", "d", "e"])
        for (label, enabled) in [
            ("Move up: Stage a", false), ("Move down: Stage a", true), ("Move up: Stage c", false),
            ("Move down: Stage c", false), ("Move down: Stage e", false),
        ] {
            let traits = try XCTUnwrap(hosted.element(label)).accessibilityTraits
            XCTAssertEqual(traits.contains(.notEnabled), !enabled, label)
        }
    }

    func testADragNearAnEdgeScrolls() {
        XCTAssertEqual(EdgeScroller.speed(at: 400, top: 100, bottom: 800), 0)
        XCTAssertLessThan(EdgeScroller.speed(at: 110, top: 100, bottom: 800), 0)
        XCTAssertGreaterThan(EdgeScroller.speed(at: 790, top: 100, bottom: 800), 0)
        XCTAssertGreaterThan(
            EdgeScroller.speed(at: 850, top: 100, bottom: 800),
            EdgeScroller.speed(at: 770, top: 100, bottom: 800))
    }
}
