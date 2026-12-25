import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class LayoutComponentsTests: XCTestCase {
    // MARK: AppShell

    /// Counts how often it was made: a view that moves in the tree is made again, without its state.
    private struct Content: View {
        let made: () -> Void

        var body: some View {
            AcmeText("Content").onAppear(perform: made)
        }
    }

    @MainActor
    @Observable
    final class Shell {
        var width: CGFloat = 500
        var sizeClass = AcmeAppShellSizeClass.auto
        var drawerOpen = false
        var hasTabBar = true
        var reported: [AcmeAppShellSizeClass] = []
        @ObservationIgnored var made = 0
    }

    private struct ShellHost: View {
        @Bindable var shell: Shell

        var body: some View {
            AcmeAppShell(
                title: "App",
                sidebar: AnyView(AcmeText("Sidebar")),
                navigationRail: AnyView(AcmeText("Rail")),
                tabBar: shell.hasTabBar ? AnyView(AcmeText("Tabs")) : nil,
                drawerOpen: shell.drawerOpen,
                sizeClass: shell.sizeClass,
                onDrawerOpenChange: { shell.drawerOpen = $0 },
                onSizeClassChange: { shell.reported.append($0) }
            ) {
                Content { shell.made += 1 }
            }
            .frame(width: shell.width)
        }
    }

    private func shown(_ hosted: HostedView) -> [String] {
        ["Tabs", "Rail", "Sidebar"].filter { hosted.element($0) != nil }
    }

    // behavior: AppShell.adaptsToWidth
    func testShellShowsTheNavigationItsOwnWidthHasRoomFor() {
        let shell = Shell()
        let hosted = HostedView(
            AcmeTheme { ShellHost(shell: shell) }.environment(\.acmeInlineOverlays, true),
            width: 1000)
        XCTAssertEqual(shown(hosted), ["Tabs"])
        shell.width = 700
        hosted.settle()
        XCTAssertEqual(shown(hosted), ["Rail"])
        shell.width = 900
        hosted.settle()
        XCTAssertEqual(shown(hosted), ["Sidebar"])
        XCTAssertEqual(shell.reported, [.compact, .medium, .expanded])
        XCTAssertEqual(shell.made, 1, "the content keeps its state")

        // The app's word wins over the width.
        shell.sizeClass = .compact
        hosted.settle()
        XCTAssertEqual(shown(hosted), ["Tabs"])
        XCTAssertEqual(shell.reported.last, .compact)

        // Without a tab bar, the sidebar there is no room for is in the drawer.
        shell.hasTabBar = false
        hosted.settle()
        XCTAssertEqual(shown(hosted), [])
        shell.drawerOpen = true
        hosted.settle(0.6)
        XCTAssertEqual(shown(hosted), ["Sidebar"])
    }

    // behavior: AppShell.drawerIsModal
    func testDrawerTakesTheFocusAndClosesFromOutside() throws {
        let shell = Shell()
        shell.hasTabBar = false
        let hosted = HostedView(
            AcmeTheme { ShellHost(shell: shell) }.environment(\.acmeInlineOverlays, true))
        shell.drawerOpen = true
        hosted.settle(0.6)
        XCTAssertNotNil(hosted.element("Sidebar"))
        try hosted.press("Close")
        XCTAssertFalse(shell.drawerOpen)
        XCTAssertNil(hosted.element("Sidebar"))

        // Escape, as VoiceOver's two-finger scrub.
        shell.drawerOpen = true
        hosted.settle(0.6)
        XCTAssertTrue(escapes(from: try XCTUnwrap(hosted.element("Sidebar"))))
        hosted.settle()
        XCTAssertFalse(shell.drawerOpen)

        assertMovesFocus()
    }

    /// The gesture goes up from the element till something takes it.
    private func escapes(from element: NSObject) -> Bool {
        var next: NSObject? = element
        while let current = next {
            if current.accessibilityPerformEscape() { return true }
            next = (current as? UIAccessibilityElement)?.accessibilityContainer as? NSObject
                ?? (current.value(forKey: "accessibilityContainer") as? NSObject)
        }
        return false
    }

    private func assertMovesFocus() {
        let opener = NSObject()
        var moves: [Any?] = []
        let focus = ModalFocus(focused: { opener }, move: { moves.append($0) })
        focus.opens()
        XCTAssertEqual(moves.count, 0)
        focus.enters()
        XCTAssertEqual(moves.count, 1)
        XCTAssertNil(moves[0], "to the first element of the modal")
        focus.closes()
        XCTAssertTrue(moves.last.flatMap { $0 } as AnyObject === opener, "back to what opened it")
    }

    // MARK: Tour

    @MainActor
    @Observable
    final class Guide {
        var open = true
        var step = 0
    }

    private struct TourHost: View {
        let guide: Guide

        var body: some View {
            ZStack {
                ScrollView {
                    VStack(spacing: 0) {
                        AcmeButton("Top") {}.acmeTourTarget("top")
                        Color.clear.frame(height: 2000)
                        AcmeButton("Bottom") {}.acmeTourTarget("bottom")
                        Color.clear.frame(height: 100)
                    }
                }
                AcmeTour(
                    open: guide.open,
                    steps: [
                        AcmeTourStep(id: "1", title: "First", description: "One.", target: "top"),
                        AcmeTourStep(id: "2", title: "Second", description: "Two.", target: "bottom"),
                        AcmeTourStep(id: "3", title: "Third", description: "Three.", target: "gone"),
                    ],
                    currentStep: guide.step,
                    onStepChange: { guide.step = $0 },
                    onOpenChange: { guide.open = $0 }
                )
            }
        }
    }

    /// What the card takes on the screen, by its title and its buttons.
    private func card(_ hosted: HostedView, title: String) throws -> CGRect {
        try ["Skip", title].reduce(CGRect.null) { frame, label in
            frame.union(try XCTUnwrap(hosted.element(label), label).accessibilityFrame)
        }
    }

    // behavior: Tour.pointsAtTarget
    func testCardSitsBesideItsTargetWhichScrollsIntoView() throws {
        let guide = Guide()
        let hosted = HostedView(
            AcmeTheme(motion: .reduced) { TourHost(guide: guide) }
                .environment(\.acmeInlineOverlays, true))
        hosted.settle()
        let screen = hosted.window.bounds
        let top = try XCTUnwrap(TourTargets.shared.view(named: "top", in: hosted.window))
        let first = try card(hosted, title: "First")
        XCTAssertGreaterThan(first.minY, top.convert(top.bounds, to: nil).maxY, "under it")
        XCTAssertLessThan(first.minY - top.convert(top.bounds, to: nil).maxY, 60)

        try hosted.press("Next")
        hosted.settle(0.5)
        let bottom = try XCTUnwrap(TourTargets.shared.view(named: "bottom", in: hosted.window))
        let target = bottom.convert(bottom.bounds, to: nil)
        XCTAssertTrue(screen.contains(target), "scrolled into view: \(target)")
        let second = try card(hosted, title: "Second")
        XCTAssertLessThan(second.maxY, target.minY, "above it, where there is room")
        XCTAssertTrue(screen.contains(second))

        try hosted.press("Next")
        let third = try card(hosted, title: "Third")
        XCTAssertEqual(third.midY, screen.midY, accuracy: 60, "no target: in the middle")
        XCTAssertNotNil(hosted.element("Step 3 of 3"))
    }

    /// On the beat of the device's screen: `NEEDS_DEVICE` of `swift/scripts/run.ts` names this.
    func testCardFollowsItsTargetAsThePageScrolls() throws {
        let guide = Guide()
        let hosted = HostedView(
            AcmeTheme(motion: .reduced) { TourHost(guide: guide) }
                .environment(\.acmeInlineOverlays, true))
        try hosted.press("Next")
        hosted.settle(0.5)
        let before = try card(hosted, title: "Second").minY
        let page = try XCTUnwrap(hosted.scrollViews.first)
        page.contentOffset.y -= 100
        _ = waits { (try? card(hosted, title: "Second").minY) != before }
        XCTAssertNotEqual(try card(hosted, title: "Second").minY, before)
    }

    func testCardIsKeptOnTheScreen() {
        let room = CGRect(x: 16, y: 60, width: 358, height: 700)
        let card = CGSize(width: 320, height: 180)
        func place(_ target: CGRect?) -> CGRect {
            CGRect(origin: TourCardLayout.place(card: card, beside: target, in: room, gap: 8), size: card)
        }
        for target in [
            CGRect(x: 0, y: 70, width: 40, height: 40), CGRect(x: 360, y: 740, width: 30, height: 20),
            CGRect(x: 20, y: 100, width: 300, height: 640),
        ] {
            XCTAssertTrue(room.contains(place(target)), "\(place(target))")
        }
        XCTAssertEqual(place(CGRect(x: 100, y: 700, width: 60, height: 30)).maxY, 692)
        XCTAssertEqual(place(nil).midY, room.midY)
        XCTAssertEqual(place(CGRect(x: 0, y: 2000, width: 10, height: 10)).midY, room.midY)
    }

    // behavior: Tour.movesFocus
    func testTourMovesTheFocusWithEachStepAndBack() throws {
        let opener = NSObject()
        var moves: [Any?] = []
        let focus = ModalFocus(focused: { opener }, move: { moves.append($0) })
        struct Host: View {
            let guide: Guide
            let focus: ModalFocus
            var body: some View {
                if guide.open {
                    TourOverlay(
                        step: AcmeTourStep(id: "\(guide.step)", title: "Step", description: ""),
                        index: guide.step, count: 2, skipLabel: "Skip", previousLabel: "Back",
                        nextLabel: "Next", finishLabel: "Finish", focus: focus,
                        onStepChange: { guide.step = $0 }, onSkip: { guide.open = false }, onFinish: {})
                }
            }
        }
        let guide = Guide()
        focus.opens()
        let hosted = HostedView(AcmeTheme { Host(guide: guide, focus: focus) })
        XCTAssertEqual(moves.count, 1, "as it opens")
        try hosted.press("Next")
        XCTAssertEqual(moves.count, 2, "with the step")

        // It is modal, and Escape skips it.
        XCTAssertTrue(escapes(from: try XCTUnwrap(hosted.element("Finish"))))
        hosted.settle()
        XCTAssertFalse(guide.open)
        assertMovesFocus()
    }

    // MARK: Lightbox

    @MainActor
    @Observable
    final class Viewer {
        var index = 0
        var open = true
    }

    private struct LightboxHost: View {
        let viewer: Viewer

        var body: some View {
            AcmeLightbox(
                open: viewer.open,
                items: ["One", "Two", "Three"].map { AcmeLightboxItem(id: $0, alt: $0) },
                index: viewer.index,
                onIndexChange: { viewer.index = $0 },
                onOpenChange: { viewer.open = $0 }
            )
        }
    }

    // behavior: Lightbox.navigates
    func testLightboxMovesBetweenItemsAndStopsAtTheEnds() throws {
        let viewer = Viewer()
        let hosted = HostedView(
            AcmeTheme { LightboxHost(viewer: viewer) }.environment(\.acmeInlineOverlays, true))
        func enabled(_ label: String) throws -> Bool {
            !(try XCTUnwrap(hosted.element(label), label).accessibilityTraits.contains(.notEnabled))
        }
        XCTAssertFalse(try enabled("Previous slide"))
        try hosted.press("Next slide")
        XCTAssertEqual(viewer.index, 1)
        XCTAssertNotNil(hosted.element("Two"))
        XCTAssertTrue(try enabled("Previous slide"))
        try hosted.press("Next slide")
        XCTAssertEqual(viewer.index, 2)
        XCTAssertFalse(try enabled("Next slide"))
        try hosted.press("Previous slide")
        XCTAssertEqual(viewer.index, 1)
        try hosted.press("Close")
        XCTAssertFalse(viewer.open)
        XCTAssertNil(hosted.element("Close"))
    }

    // MARK: FormWizard

    func testWizardNamesItsPartsInTheAppsWords() {
        let labels = ComponentLabels(
            next: "다음", optional: "선택 사항", stepProgress: "{length}단계 중 {index}단계")
        let hosted = HostedView(
            AcmeTheme {
                AcmeLabels(labels) {
                    AcmeFormWizard(
                        label: "Setup",
                        steps: [
                            AcmeFormWizardStep(id: "1", title: "Name", optional: true),
                            AcmeFormWizardStep(id: "2", title: "Done"),
                        ],
                        currentStep: 0)
                }
            })
        let said = hosted.elements.compactMap(\.accessibilityLabel)
        XCTAssertTrue(said.contains("다음"), "\(said)")
        XCTAssertTrue(said.contains("2단계 중 1단계"), "\(said)")
        XCTAssertTrue(said.contains { $0.contains("Name") && $0.contains("선택 사항") }, "\(said)")
    }
}
