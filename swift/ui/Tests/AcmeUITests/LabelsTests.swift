import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

/// What the components say of their own parts and states: the words of `AcmeLabels`, or the
/// system's own, which it reads in its language. Never English of theirs.
@MainActor
final class LabelsTests: XCTestCase {
    private func hosted(_ content: some View) -> HostedView {
        HostedView(AcmeTheme { AcmeLabels(locale: "ko-KR") { content } })
    }

    func testPartsAreNamedInTheAppsWords() throws {
        let hosted = hosted(
            VStack {
                AcmeDateTimePicker(label: "출시")
                AcmeStatCard(label: "방문", value: "120", sparkline: [1, 3, 2])
                AcmeButton("저장", loading: true) {}
                AcmeIconButton(icon: .check, label: "확인", loading: true) {}
            })
        let labels = hosted.elements.compactMap(\.accessibilityLabel)
        for part in ["출시 날짜", "출시 시간", "방문 추이"] {
            XCTAssertTrue(labels.contains { $0.contains(part) }, "\(part) in \(labels)")
        }
        XCTAssertEqual(hosted.element("저장")?.accessibilityValue, "불러오는 중")
        XCTAssertEqual(hosted.element("확인")?.accessibilityValue, "불러오는 중")
    }

    func testAnAccordionSaysWhetherItIsOpenInTheAppsWords() throws {
        let hosted = hosted(AccordionOnScreen())
        XCTAssertEqual(hosted.element("배송")?.accessibilityValue, "펼쳐짐")
        XCTAssertEqual(hosted.element("반품")?.accessibilityValue, "접힘")
        try hosted.press("배송")
        XCTAssertEqual(hosted.element("배송")?.accessibilityValue, "접힘")
    }

    func testAFieldWithoutAPlaceholderAsksInTheAppsWords() {
        var none: String?
        let options = [SelectOption(value: "a", label: "A")]
        let value = Binding(get: { none }, set: { none = $0 })
        for field in [
            AnyView(AcmeSelect(options: options, value: value)),
            AnyView(AcmeCombobox(options: options, value: value)),
            AnyView(AcmeDatePicker(value: .constant(nil))),
            AnyView(AcmeDateRangePicker(value: .constant(nil))),
            AnyView(AcmeTimePicker(value: .constant(nil))),
        ] {
            let labels = hosted(field).elements.compactMap(\.accessibilityLabel)
            XCTAssertTrue(labels.contains { $0.contains("선택…") }, "\(labels)")
        }
        XCTAssertNil(none)
    }

    // behavior: Checkbox.showsMixed
    func testASwitchAndACheckboxAreTheSystemsToggle() throws {
        let hosted = hosted(TogglesOnScreen())
        func element(_ label: String) throws -> NSObject {
            try XCTUnwrap(hosted.element(label), "\(hosted.elements.map { $0.accessibilityLabel ?? "-" })")
        }
        for label in ["알림", "동의", "전체"] {
            XCTAssertTrue(try element(label).accessibilityTraits.contains(.toggleButton), label)
        }
        XCTAssertTrue(try element("잠김").accessibilityTraits.contains(.notEnabled))
        // The values the system reads as off, on and mixed, in its language.
        XCTAssertEqual(try element("알림").accessibilityValue, "0")
        XCTAssertEqual(try element("동의").accessibilityValue, "1")
        XCTAssertEqual(try element("전체").accessibilityValue, "2")
        try hosted.press("알림")
        XCTAssertEqual(try element("알림").accessibilityValue, "1")
        try hosted.press("동의")
        XCTAssertEqual(try element("동의").accessibilityValue, "0")
        // A press of a mixed one is one press of the checkbox.
        try hosted.press("전체")
        XCTAssertEqual(try element("전체").accessibilityValue, "1")
    }

    func testNothingIsSaidThatTheAppDidNotName() throws {
        let hosted = hosted(
            VStack {
                AcmeSpinner()
                AcmeSpinner(label: "받는 중")
                AcmeProgressBar(value: 40, label: "올리기")
                AcmePagination(count: 3, value: .constant(2))
                AcmeRadioGroup(
                    label: "크기", options: [RadioOption(value: "s", label: "작게"), RadioOption(value: "l", label: "크게")],
                    value: .constant("s"))
            })
        let elements = hosted.elements
        let said = elements.flatMap { [$0.accessibilityLabel, $0.accessibilityValue] }.compactMap { $0 }
        for text in said {
            XCTAssertNil(text.range(of: "[A-Z][a-z]+", options: .regularExpression), "\(said)")
        }
        XCTAssertNotNil(hosted.element("받는 중"))
        XCTAssertEqual(hosted.element("올리기")?.accessibilityValue, "40%")
        XCTAssertEqual(hosted.element("2")?.accessibilityTraits.contains(.selected), true)
        XCTAssertEqual(hosted.element("작게")?.accessibilityTraits.contains(.selected), true)
        XCTAssertEqual(hosted.element("크게")?.accessibilityTraits.contains(.selected), false)
    }
}

private struct AccordionOnScreen: View {
    @State private var expanded: Set<String> = ["shipping"]

    var body: some View {
        AcmeAccordion(
            items: [
                AccordionItem(value: "shipping", title: "배송") { Text("이틀") },
                AccordionItem(value: "returns", title: "반품") { Text("30일") },
            ], expanded: $expanded)
    }
}

private struct TogglesOnScreen: View {
    @State private var notify = false
    @State private var agree = true
    @State private var all = false
    @State private var some = true

    var body: some View {
        VStack {
            AcmeSwitch("알림", checked: $notify)
            AcmeCheckbox("동의", checked: $agree)
            AcmeCheckbox("전체", checked: $all, indeterminate: some)
                .onChange(of: all) { some = false }
            AcmeSwitch("잠김", checked: .constant(true), disabled: true)
        }
    }
}
