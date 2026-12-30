import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

/// What a field can be told beside its value: that its text is only to be read, and to say when a
/// change is over.
@MainActor
final class InputOptionsTests: XCTestCase {
    private struct Fields: View {
        @Binding var text: String

        var body: some View {
            AcmeTheme {
                VStack {
                    AcmeTextField(label: "Id", value: $text, readOnly: true)
                    AcmeTextField(label: "Notes", value: $text, readOnly: true, multiline: true)
                    AcmeSearchField(label: "Query", value: $text, readOnly: true)
                    AcmeTextField(label: "Name", value: $text)
                }
            }
        }
    }

    // behavior: TextField.keepsReadOnlyText
    // behavior: SearchField.keepsReadOnlyText
    func testAReadOnlyFieldTakesTheFocusWithoutAKeyboardAndKeepsItsText() throws {
        var text = "ws-7"
        let hosted = HostedView(Fields(text: Binding(get: { text }, set: { text = $0 })))
        // Nothing to empty it with.
        XCTAssertNil(hosted.element("Clear"))
        let all = NSRange(location: 0, length: 4)
        let lines = hosted.views(UITextField.self)
        XCTAssertEqual(lines.count, 3)
        for field in lines.prefix(2) {
            // One that is not enabled would take neither the focus nor a selection.
            XCTAssertTrue(field.isEnabled)
            XCTAssertTrue(field.canBecomeFirstResponder)
            XCTAssertNotNil(field.inputView, "in place of the keyboard")
            XCTAssertEqual(
                field.delegate?.textField?(field, shouldChangeCharactersIn: all, replacementString: "x"),
                false)
        }
        let notes = try XCTUnwrap(hosted.views(UITextView.self).first)
        XCTAssertTrue(notes.isSelectable)
        XCTAssertFalse(notes.isEditable)
        let name = lines[2]
        XCTAssertNil(name.inputView)
        XCTAssertEqual(
            name.delegate?.textField?(name, shouldChangeCharactersIn: all, replacementString: "x"), true)
        XCTAssertEqual(text, "ws-7")
    }

    private final class Heard: ObservableObject {
        @Published var volume = 99.0
        @Published var price = 20.0...80.0
        var events: [String] = []
    }

    private struct Sliders: View {
        @ObservedObject var heard: Heard

        var body: some View {
            AcmeTheme {
                VStack {
                    AcmeSlider(
                        label: "Volume", value: told($heard.volume),
                        onChangeEnd: { heard.events.append("end \($0)") })
                    AcmeSlider(
                        label: "Price", values: told($heard.price), step: 10,
                        onValuesChangeEnd: { heard.events.append("end \($0)") })
                }
            }
        }

        private func told<Value>(_ binding: Binding<Value>) -> Binding<Value> {
            Binding(
                get: { binding.wrappedValue },
                set: {
                    binding.wrappedValue = $0
                    heard.events.append("to \($0)")
                })
        }
    }

    // behavior: Slider.reportsEnd
    func testASliderTellsOfTheEndAfterEachStepThatMovedIt() throws {
        let heard = Heard()
        let hosted = HostedView(Sliders(heard: heard))
        func step(_ label: String, up: Bool) throws {
            let thumb = try XCTUnwrap(hosted.element(label), label)
            if up { thumb.accessibilityIncrement() } else { thumb.accessibilityDecrement() }
            hosted.settle(0.1)
        }
        try step("Volume", up: true)
        // The second has nowhere to go.
        try step("Volume", up: true)
        XCTAssertEqual(heard.events, ["to 100.0", "end 100.0"])
        heard.events = []
        try step("Price, Start", up: true)
        try step("Price, End", up: false)
        XCTAssertEqual(
            heard.events,
            ["to 30.0...80.0", "end 30.0...80.0", "to 30.0...70.0", "end 30.0...70.0"])
    }

    // behavior: Slider.reportsEnd
    func testTheEndTellsWhatTheChangeToldLastAndNothingWithoutOne() {
        var change = SliderChange()
        var ends: [Double] = []
        var bounds: [ClosedRange<Double>] = []
        change.end({ ends.append($0) }, { bounds.append($0) })
        XCTAssertEqual(ends, [])
        change.value = 40
        change.value = 60
        change.end({ ends.append($0) }, { bounds.append($0) })
        change.end({ ends.append($0) }, { bounds.append($0) })
        XCTAssertEqual(ends, [60])
        change.bounds = 20...60
        change.end({ ends.append($0) }, { bounds.append($0) })
        XCTAssertEqual(ends, [60])
        XCTAssertEqual(bounds, [20...60])
    }
}
