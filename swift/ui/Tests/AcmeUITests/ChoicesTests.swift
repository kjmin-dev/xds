import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

/// The choice fields: groups, options that cannot be chosen, clearing, and a search the app makes.
@MainActor
final class ChoicesTests: XCTestCase {
    /// Offices by continent, one of them closed, given out of the order of their groups.
    private let offices = [
        SelectOption(value: "any", label: "Anywhere"),
        SelectOption(value: "seoul", label: "Seoul", group: "Asia"),
        SelectOption(value: "berlin", label: "Berlin", group: "Europe"),
        SelectOption(value: "osaka", label: "Osaka", disabled: true, group: "Asia"),
        SelectOption(value: "busan", label: "Busan", group: "Asia"),
    ]

    /// The rows of the sheet alone: SwiftUI makes the elements of a scroll view only for a screen
    /// reader.
    private func rows(
        _ options: [SelectOption<String>], onSelect: @escaping (String) -> Void = { _ in }
    ) -> HostedView {
        HostedView(
            AcmeTheme {
                VStack(spacing: 0) {
                    PickerOptionRows(options: options, isSelected: { $0 == "seoul" }, onSelect: onSelect)
                }
            }
        )
    }

    // behavior: Select.groupsOptions
    func testTheOptionsOfAGroupAreTogetherUnderItsName() throws {
        let hosted = rows(offices)
        XCTAssertEqual(
            hosted.elements.compactMap(\.accessibilityLabel),
            ["Anywhere", "Asia", "Seoul", "Osaka", "Busan", "Europe", "Berlin"])
        for (name, heading) in [("Asia", true), ("Europe", true), ("Seoul", false)] {
            let traits = try XCTUnwrap(hosted.element(name)).accessibilityTraits
            XCTAssertEqual(traits.contains(.header), heading, name)
        }
    }

    // behavior: Select.skipsDisabledOptions
    func testADisabledOptionSaysSoAndIsNotChosen() throws {
        var chosen: [String] = []
        let hosted = rows(offices) { chosen.append($0) }
        let osaka = try XCTUnwrap(hosted.element("Osaka"))
        XCTAssertTrue(osaka.accessibilityTraits.contains(.notEnabled))
        _ = osaka.accessibilityActivate()
        hosted.settle()
        XCTAssertEqual(chosen, [])
        try hosted.press("Busan")
        XCTAssertEqual(chosen, ["busan"])
    }

    private struct RadiosOnScreen: View {
        @ObservedObject var state: Choices

        var body: some View {
            AcmeTheme {
                AcmeRadioGroup(
                    options: [
                        RadioOption(value: "berlin", label: "Berlin"),
                        RadioOption(value: "osaka", label: "Osaka", disabled: true),
                        RadioOption(value: "busan", label: "Busan"),
                    ],
                    value: Binding(
                        get: { state.one ?? "berlin" }, set: { state.one = $0 })
                )
            }
        }
    }

    // behavior: RadioGroup.skipsDisabledOptions
    func testADisabledRadioSaysSoAndIsNotChosen() throws {
        let state = Choices()
        let hosted = HostedView(RadiosOnScreen(state: state))
        let osaka = try XCTUnwrap(hosted.element("Osaka"))
        XCTAssertTrue(osaka.accessibilityTraits.contains(.notEnabled))
        _ = osaka.accessibilityActivate()
        hosted.settle()
        XCTAssertNil(state.one)
        try hosted.press("Busan")
        XCTAssertEqual(state.one, "busan")
    }

    // MARK: Clearing

    /// What the app keeps, and what it heard.
    private final class Choices: ObservableObject {
        @Published var one: String?
        @Published var set: Set<String> = []
        @Published var several: [String] = []
        @Published var day: CalendarDate?
        @Published var stay: CalendarDateRange?
        @Published var time: TimeOfDay?
        var heard: [String] = []
    }

    private struct FieldOnScreen: View {
        let label: String
        @ObservedObject var state: Choices
        let options: [SelectOption<String>]
        var disabled = false

        var body: some View {
            let clear = { state.heard.append("clear") }
            AcmeTheme {
                switch label {
                case "Place":
                    AcmeSelect(
                        label: label, options: options, value: $state.one, placeholder: "Nothing",
                        disabled: disabled, clearable: true, onClear: clear)
                case "Places":
                    AcmeSelect(
                        label: label, options: options, values: $state.set, placeholder: "Nothing",
                        disabled: disabled, clearable: true, onClear: clear)
                case "Office":
                    AcmeCombobox(
                        label: label, options: options, value: $state.one, placeholder: "Nothing",
                        disabled: disabled, clearable: true, onClear: clear)
                case "Offices":
                    AcmeCombobox(
                        label: label, options: options, values: $state.several,
                        placeholder: "Nothing", disabled: disabled, clearable: true, onClear: clear)
                case "Day":
                    AcmeDatePicker(
                        label: label, value: $state.day, placeholder: "Nothing",
                        disabled: disabled, clearable: true, onClear: clear)
                case "Stay":
                    AcmeDateRangePicker(
                        label: label, value: $state.stay, placeholder: "Nothing",
                        disabled: disabled, clearable: true, onClear: clear)
                default:
                    AcmeTimePicker(
                        label: label, value: $state.time, placeholder: "Nothing",
                        disabled: disabled, clearable: true, onClear: clear)
                }
            }
        }
    }

    private func filled() -> Choices {
        let state = Choices()
        let day = CalendarDate(year: 2026, month: 3, day: 10)
        state.one = "seoul"
        state.set = ["seoul", "busan"]
        state.several = ["seoul", "busan"]
        state.day = day
        state.stay = CalendarDateRange(start: day, end: CalendarDate(year: 2026, month: 3, day: 12))
        state.time = TimeOfDay(hour: 14, minute: 0)
        return state
    }

    // behavior: Select.clears
    // behavior: Combobox.clears
    // behavior: DatePicker.clears
    // behavior: DateRangePicker.clears
    // behavior: TimePicker.clears
    func testTheControlInAFieldTakesTheChoiceAwayAndGoesWithIt() throws {
        let isEmpty: [(String, (Choices) -> Bool)] = [
            ("Place", { $0.one == nil }), ("Places", { $0.set.isEmpty }),
            ("Office", { $0.one == nil }), ("Offices", { $0.several.isEmpty }),
            ("Day", { $0.day == nil }), ("Stay", { $0.stay == nil }), ("Time", { $0.time == nil }),
        ]
        for (label, isEmpty) in isEmpty {
            let state = filled()
            let hosted = HostedView(FieldOnScreen(label: label, state: state, options: offices))
            let control = try XCTUnwrap(hosted.element("Clear \(label)"), label)
            let size = control.accessibilityFrame.size
            XCTAssertGreaterThanOrEqual(min(size.width, size.height), 44, label)
            _ = try button(label, in: hosted)
            try hosted.press("Clear \(label)")
            XCTAssertTrue(isEmpty(state), label)
            XCTAssertEqual(state.heard, ["clear"], label)
            XCTAssertNil(hosted.element("Clear \(label)"), label)
            XCTAssertNil(hosted.window.rootViewController?.presentedViewController, "\(label) opened")

            let disabled = HostedView(
                FieldOnScreen(label: label, state: filled(), options: offices, disabled: true))
            XCTAssertNil(disabled.element("Clear \(label)"), "\(label) is disabled")
        }
    }

    // MARK: Searching

    nonisolated private static let everyone = [
        SelectOption(value: "ada", label: "Ada Lovelace"),
        SelectOption(value: "adele", label: "Adele Goldberg"),
        SelectOption(value: "alan", label: "Alan Turing"),
        SelectOption(value: "grace", label: "Grace Hopper"),
    ]

    /// An app that searches by itself, and answers when it is told to.
    private final class Search: ObservableObject {
        @Published var options = [ChoicesTests.everyone[2]]
        @Published var loading = false
        @Published var one: String?
        @Published var several: [String] = []
        var asked: [String] = []

        func ask(_ query: String) {
            asked.append(query)
            loading = !query.isEmpty
            options = query.isEmpty ? [ChoicesTests.everyone[2]] : []
        }

        func answer(_ values: String...) {
            loading = false
            options = ChoicesTests.everyone.filter { values.contains($0.value) }
        }
    }

    private struct SearchOnScreen: View {
        @ObservedObject var search: Search
        let several: Bool

        var body: some View {
            AcmeTheme {
                if several {
                    AcmeCombobox(
                        label: "Team", options: search.options, values: $search.several,
                        filter: false, loading: search.loading, onQueryChange: search.ask)
                } else {
                    AcmeCombobox(
                        label: "Owner", options: search.options, value: $search.one,
                        filter: false, loading: search.loading, onQueryChange: search.ask)
                }
            }
        }
    }

    private struct ComboboxOnScreen: View {
        @ObservedObject var state: Choices
        let options: [SelectOption<String>]

        var body: some View {
            AcmeTheme { AcmeCombobox(label: "Office", options: options, value: $state.one) }
        }
    }

    /// The field itself, whose label is also written over it.
    private func button(_ label: String, in page: HostedView) throws -> NSObject {
        try XCTUnwrap(
            page.elements.first {
                $0.accessibilityLabel == label && $0.accessibilityTraits.contains(.button)
            }, "no field \(label)")
    }

    /// Opens the field and returns its sheet and what is typed in.
    private func open(_ label: String, in page: HostedView) throws -> (HostedView, UITextField) {
        XCTAssertTrue(try button(label, in: page).accessibilityActivate())
        page.settle()
        let sheet = try page.overlay()
        return (sheet, try XCTUnwrap(sheet.views(UITextField.self).first))
    }

    private func type(_ text: String, in field: UITextField, of sheet: HostedView) {
        field.text = text
        // UIKit sends a control's actions through the app, which these tests run without.
        for target in field.allTargets {
            for action in field.actions(forTarget: target, forControlEvent: .editingChanged) ?? [] {
                _ = (target as NSObject).perform(Selector(action), with: field)
            }
        }
        sheet.settle()
    }

    /// The keyboard's search key.
    private func submit(_ field: UITextField, of sheet: HostedView) {
        _ = field.delegate?.textFieldShouldReturn?(field)
        sheet.settle()
    }

    // behavior: Combobox.skipsDisabledOptions
    func testTheSearchKeyPassesOverADisabledOption() throws {
        let state = Choices()
        let page = HostedView(
            ComboboxOnScreen(
                state: state,
                options: [
                    SelectOption(value: "osaka", label: "Osaka", disabled: true),
                    SelectOption(value: "oslo", label: "Oslo"),
                ]))
        let (sheet, field) = try open("Office", in: page)
        type("osa", in: field, of: sheet)
        submit(field, of: sheet)
        XCTAssertNil(state.one)
        type("os", in: field, of: sheet)
        submit(field, of: sheet)
        XCTAssertEqual(state.one, "oslo")
    }

    // behavior: Combobox.groupsOptions
    func testTheSearchKeyTakesTheFirstOptionAsTheGroupsListThem() throws {
        let state = Choices()
        // The match given first stands under the name of a later one's group.
        let page = HostedView(
            ComboboxOnScreen(
                state: state,
                options: [
                    SelectOption(value: "bergen", label: "Bergen", disabled: true, group: "Europe"),
                    SelectOption(value: "busan", label: "Busan", group: "Asia"),
                    SelectOption(value: "berlin", label: "Berlin", group: "Europe"),
                ]))
        let (sheet, field) = try open("Office", in: page)
        type("b", in: field, of: sheet)
        submit(field, of: sheet)
        XCTAssertEqual(state.one, "berlin")
    }

    // behavior: Combobox.leavesTheSearchToTheApp
    func testAnAppThatSearchesListsItsAnswerAndTheFieldKeepsTheChoice() throws {
        let search = Search()
        let page = HostedView(SearchOnScreen(search: search, several: false))
        let (sheet, field) = try open("Owner", in: page)
        XCTAssertEqual(search.asked, [])
        type("zz", in: field, of: sheet)
        XCTAssertEqual(search.asked, ["zz"])
        XCTAssertNotNil(sheet.element("Loading"))
        XCTAssertNil(sheet.element("No matches"))
        search.answer()
        sheet.settle()
        XCTAssertNil(sheet.element("Loading"))
        XCTAssertNotNil(sheet.element("No matches"))
        // The list would not find these by itself.
        search.answer("ada", "adele")
        sheet.settle()
        submit(field, of: sheet)
        XCTAssertEqual(search.one, "ada", "the first of the answer")
        XCTAssertTrue(waits { search.asked == ["zz", ""] }, "\(search.asked)")
        page.settle()
        // The app lists one other person now.
        XCTAssertEqual(search.options.map(\.value), ["alan"])
        XCTAssertEqual(try button("Owner", in: page).accessibilityValue, "Ada Lovelace")
    }

    // behavior: Combobox.leavesTheSearchToTheApp
    func testWhatWasChosenFromEarlierAnswersStaysInTheOrderItWasChosen() throws {
        let search = Search()
        let page = HostedView(SearchOnScreen(search: search, several: true))
        let (sheet, field) = try open("Team", in: page)
        for value in ["grace", "ada"] {
            type(value, in: field, of: sheet)
            search.answer(value)
            sheet.settle()
            submit(field, of: sheet)
        }
        XCTAssertEqual(search.several, ["grace", "ada"])
        XCTAssertEqual(try button("Team", in: page).accessibilityValue, "Grace Hopper, Ada Lovelace")
        try page.press("Remove Grace Hopper")
        XCTAssertEqual(search.several, ["ada"])
    }

    // MARK: Creating an option

    private final class Topics: ObservableObject {
        @Published var options = [
            SelectOption(value: "bug", label: "Bug"),
            SelectOption(value: "cafe", label: "Café"),
            SelectOption(value: "bugle", label: "Bugle"),
        ]
        @Published var one: String? = "cafe"
        @Published var several = ["bug"]
        @Published var loading = false
        var made: [String] = []
        var asked: [String] = []
    }

    private struct TopicsOnScreen: View {
        @ObservedObject var topics: Topics
        let several: Bool
        var filter = true

        var body: some View {
            AcmeTheme {
                if several {
                    AcmeCombobox(
                        label: "Topics", options: topics.options, values: $topics.several,
                        onQueryChange: { topics.asked.append($0) },
                        onCreate: { name in
                            topics.made.append(name)
                            topics.options.append(SelectOption(value: name, label: name))
                            topics.several.append(name)
                        })
                } else {
                    AcmeCombobox(
                        label: "Topic", options: topics.options, value: $topics.one,
                        filter: filter, loading: topics.loading,
                        onCreate: { topics.made.append($0) })
                }
            }
        }
    }

    // behavior: Combobox.createsOption
    func testWhatIsTypedAndNamesNoOptionIsMadeOneByTheSearchKey() throws {
        for (typed, made, one) in [(" bu ", [], "bug"), (" CAFE ", [], "cafe"), (" Chore ", ["Chore"], "cafe")] {
            let topics = Topics()
            let page = HostedView(TopicsOnScreen(topics: topics, several: false))
            let (sheet, field) = try open("Topic", in: page)
            type(typed, in: field, of: sheet)
            XCTAssertNil(sheet.element("No matches"), "there is a row to choose")
            submit(field, of: sheet)
            XCTAssertEqual(topics.made, made)
            XCTAssertEqual(topics.one, one, "to create an option chooses nothing by itself")
            XCTAssertTrue(waits { field.text == "" }, "the sheet closes")
        }
    }

    func testASheetOfSeveralStaysOpenWithNothingTypedOnceAnOptionIsMade() throws {
        let topics = Topics()
        let page = HostedView(TopicsOnScreen(topics: topics, several: true))
        let (sheet, field) = try open("Topics", in: page)
        type("Go", in: field, of: sheet)
        submit(field, of: sheet)
        XCTAssertEqual(topics.several, ["bug", "Go"])
        XCTAssertEqual(field.text, "")
        XCTAssertEqual(topics.asked, ["Go", ""])
        XCTAssertNotNil(page.window.rootViewController?.presentedViewController)
        XCTAssertEqual(try button("Topics", in: page).accessibilityValue, "Bug, Go")
    }

    func testNothingIsOfferedWhileTheOptionsAreOnTheirWay() throws {
        let topics = Topics()
        topics.options = []
        topics.loading = true
        let page = HostedView(TopicsOnScreen(topics: topics, several: false, filter: false))
        let (sheet, field) = try open("Topic", in: page)
        type("Grace", in: field, of: sheet)
        XCTAssertNotNil(sheet.element("Loading"))
        submit(field, of: sheet)
        XCTAssertEqual(topics.made, [])
        topics.loading = false
        sheet.settle()
        submit(field, of: sheet)
        XCTAssertEqual(topics.made, ["Grace"])
    }

    // behavior: Combobox.createsOption
    func testTheRowThatCreatesAnOptionComesAfterTheMatchesAndTakesAPress() throws {
        let topics = Topics().options
        func name(_ query: String, chosen: [SelectOption<String>] = []) -> String? {
            let listed = AcmeCombobox<String>.filterOptions(topics, query: query)
            return AcmeCombobox<String>.newName(query, listed: listed, chosen: chosen)
        }
        XCTAssertNil(name("bug"))
        XCTAssertNil(name("  "))
        XCTAssertEqual(name(" bu "), "bu")
        // An app that searches by itself no longer lists the one that is chosen.
        XCTAssertNil(name("Grace", chosen: [SelectOption(value: "g", label: "GRACE")]))

        var made = 0
        let hosted = HostedView(
            AcmeTheme {
                VStack(spacing: 0) {
                    PickerOptionRows(
                        options: AcmeCombobox<String>.filterOptions(topics, query: "bu"),
                        added: AddedRow(title: BuiltInLabels.english.formatCreateOption("bu")) { made += 1 },
                        isSelected: { _ in false }, onSelect: { _ in })
                }
            })
        XCTAssertEqual(
            hosted.elements.compactMap(\.accessibilityLabel), ["Bug", "Bugle", "Create \"bu\""])
        try hosted.press("Create \"bu\"")
        XCTAssertEqual(made, 1)
    }
}
