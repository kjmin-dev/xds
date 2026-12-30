import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class SidebarTests: XCTestCase {
    @MainActor
    @Observable
    final class Place {
        var value = "saved"
        var collapsed = false
        var drawerOpen = false
        /// What the slots of the sidebar and the content beside it take, once they are laid out.
        @ObservationIgnored var frames: [String: CGRect] = [:]
    }

    private static let sections = [
        AcmeSidebarSection(items: [AcmeSidebarItem(value: "home", label: "Home", icon: .house)]),
        AcmeSidebarSection(
            title: "Library",
            items: [
                AcmeSidebarItem(value: "saved", label: "Saved", icon: .bookmark, count: 128),
                AcmeSidebarItem(value: "people", label: "People", icon: .users, count: 3),
            ]),
    ]

    private struct Host: View {
        @Bindable var place: Place

        var body: some View {
            AcmeSidebar(
                sections: SidebarTests.sections, value: $place.value, label: "Main",
                collapsed: place.collapsed)
        }
    }

    private struct Said: Equatable {
        let label: String?
        let value: String?
        let selected: Bool
    }

    /// The buttons a screen reader goes through: what they say, and whether they are selected.
    private func places(_ hosted: HostedView) -> [Said] {
        hosted.elements.filter { $0.accessibilityTraits.contains(.button) }.map {
            Said(
                label: $0.accessibilityLabel,
                value: $0.accessibilityValue.flatMap { $0.isEmpty ? nil : $0 },
                selected: $0.accessibilityTraits.contains(.selected))
        }
    }

    // behavior: Sidebar.saysCurrent
    func testTheCurrentPlaceSaysItIsSelectedAndNoOtherDoes() throws {
        let place = Place()
        let hosted = HostedView(AcmeTheme { Host(place: place) })
        XCTAssertEqual(
            places(hosted),
            [
                Said(label: "Home", value: nil, selected: false),
                Said(label: "Saved", value: "99+", selected: true),
                Said(label: "People", value: "3", selected: false),
            ])
        let title = try XCTUnwrap(hosted.element("Library"))
        XCTAssertTrue(title.accessibilityTraits.contains(.header))

        try hosted.press("People")
        XCTAssertEqual(place.value, "people")
        XCTAssertEqual(places(hosted).map(\.selected), [false, false, true])
    }

    // behavior: Sidebar.keepsNamesCollapsed
    func testACollapsedSidebarShowsNoWordsAndKeepsTheNameOfEachPlace() throws {
        let place = Place()
        place.collapsed = true
        let hosted = HostedView(AcmeTheme { Host(place: place) })
        XCTAssertEqual(
            places(hosted),
            [
                Said(label: "Home", value: nil, selected: false),
                Said(label: "Saved", value: nil, selected: true),
                Said(label: "People", value: nil, selected: false),
            ])
        XCTAssertNil(hosted.element("Library"))
        let sizes = defaultTheme.touch
        for label in ["Home", "Saved", "People"] {
            let frame = try XCTUnwrap(hosted.element(label)).accessibilityFrame
            XCTAssertEqual(frame.width, sizes.sidebarRail - 2 * defaultTheme.space.s2, accuracy: 0.5)
            XCTAssertGreaterThanOrEqual(frame.height, sizes.targetMin)
        }
    }

    // behavior: Sidebar.keepsEdgesInView
    func testThePlacesScrollUnderAHeaderAndAFooterThatStay() throws {
        let many = [
            AcmeSidebarSection(
                items: (0..<30).map {
                    AcmeSidebarItem(value: "\($0)", label: "Place \($0)", icon: .house)
                })
        ]
        let hosted = HostedView(
            AcmeTheme {
                AcmeSidebar(sections: many, value: .constant("0"), label: "Main") {
                    AcmeButton("Header") {}
                } footer: {
                    AcmeButton("Footer") {}
                }
            }, height: 500)
        func edges() throws -> [CGRect] {
            try ["Header", "Footer"].map { try XCTUnwrap(hosted.element($0), $0).accessibilityFrame }
        }
        let before = try edges()
        let list = try XCTUnwrap(hosted.scrollViews.first)
        let room = list.convert(list.bounds, to: nil)
        XCTAssertGreaterThan(list.contentSize.height, room.height, "more places than fit")
        XCTAssertGreaterThanOrEqual(room.minY, before[0].maxY)
        XCTAssertLessThanOrEqual(room.maxY, before[1].minY)
        hosted.scrollToEnd(list)
        XCTAssertGreaterThan(list.contentOffset.y, 0)
        XCTAssertEqual(try edges(), before)
    }

    private struct ShellHost: View {
        @Bindable var place: Place
        let width: CGFloat

        var body: some View {
            AcmeAppShell(
                sidebar: AnyView(Host(place: place).onGeometryChange(for: CGRect.self) {
                    $0.frame(in: .global)
                } action: {
                    place.frames["sidebar"] = $0
                }),
                drawerOpen: place.drawerOpen
            ) {
                Color.clear.onGeometryChange(for: CGRect.self) {
                    $0.frame(in: .global)
                } action: {
                    place.frames["page"] = $0
                }
            }
            .frame(width: width)
        }
    }

    // behavior: Sidebar.fitsShell
    func testAShellGivesTheSidebarItsWidthAndTheContentTheRest() throws {
        for direction in [LayoutDirection.leftToRight, .rightToLeft] {
            let place = Place()
            let hosted = HostedView(
                AcmeTheme { ShellHost(place: place, width: 900) }
                    .environment(\.acmeInlineOverlays, true)
                    .environment(\.layoutDirection, direction),
                width: 900)
            for (collapsed, width) in [
                (false, defaultTheme.touch.sidebar), (true, defaultTheme.touch.sidebarRail),
                (false, defaultTheme.touch.sidebar),
            ] {
                place.collapsed = collapsed
                hosted.settle()
                XCTAssertEqual(place.frames["sidebar"]?.width, width)
                XCTAssertEqual(place.frames["page"]?.width, 900 - width)
            }
        }
    }

    func testInTheDrawerOfACompactShellItFillsTheDrawer() throws {
        let place = Place()
        place.drawerOpen = true
        let hosted = HostedView(
            AcmeTheme { ShellHost(place: place, width: 390) }.environment(\.acmeInlineOverlays, true))
        hosted.settle(0.6)
        let drawer = defaultTheme.space.s16 * 5
        XCTAssertEqual(place.frames["sidebar"]?.width, drawer)
        let row = try XCTUnwrap(hosted.element("Home")).accessibilityFrame
        XCTAssertEqual(row.width, drawer - 2 * defaultTheme.space.s2, accuracy: 0.5)
    }
}
