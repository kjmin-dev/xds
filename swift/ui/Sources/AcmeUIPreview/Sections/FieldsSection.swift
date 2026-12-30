import AcmeUI
import SwiftUI

public struct FieldsSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var name = "Kyoungjun"
    @State private var password = "correct-horse-battery"
    @State private var invalid = "bad@"
    @State private var notes = "Multiline note with token chrome."
    @State private var search = "SwiftUI"
    @State private var selectedCountry: String? = "kr"
    @State private var room: String? = "maple"
    @State private var selectedTags: Set<String> = ["ios", "swift"]
    @State private var comboValue: String? = "seoul"
    @State private var comboValues: [String] = ["seoul", "tokyo"]
    @State private var cities = [
        SelectOption(value: "seoul", label: "Seoul"),
        SelectOption(value: "busan", label: "Busan"),
        SelectOption(value: "tokyo", label: "Tokyo"),
        SelectOption(value: "sanfrancisco", label: "San Francisco"),
    ]
    @State private var pickedDate: CalendarDate? = previewReferenceDate
    @State private var pickedRange: CalendarDateRange? = CalendarDateRange(
        start: previewReferenceDate,
        end: CalendarDate(year: 2026, month: 12, day: 19)
    )
    @State private var pickedTime: TimeOfDay? = TimeOfDay(hour: 10, minute: 30)

    public init() {}

    public var body: some View {
        PreviewSection("Fields & Pickers", description: "Text inputs and touch sheet pickers.") {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                AcmeTextField(
                    label: "Display name",
                    value: $name,
                    placeholder: "Enter name",
                    description: "Shown on your profile.",
                    maxLength: 32
                )
                AcmeTextField(
                    label: "Password",
                    value: $password,
                    placeholder: "Enter password",
                    secure: true
                )
                AcmeTextField(
                    label: "Email",
                    value: $invalid,
                    placeholder: "you@example.com",
                    error: "Enter a valid email address."
                )
                AcmeTextField(
                    label: "Workspace ID",
                    value: .constant("ws-7f3a9"),
                    description: "Read-only, to select and copy.",
                    readOnly: true
                )
                AcmeTextField(
                    label: "Notes",
                    value: $notes,
                    placeholder: "Add notes",
                    multiline: true,
                    rows: 3
                )
                AcmeSearchField(label: "Search", value: $search, placeholder: "Search components")

                AcmeSelect(
                    label: "Country",
                    options: [
                        SelectOption(value: "kr", label: "South Korea"),
                        SelectOption(value: "jp", label: "Japan"),
                        SelectOption(value: "us", label: "United States"),
                    ],
                    value: $selectedCountry
                )
                AcmeSelect(
                    label: "Meeting room",
                    options: [
                        SelectOption(value: "maple", label: "Maple", group: "First floor"),
                        SelectOption(
                            value: "cedar", label: "Cedar", description: "Closed for repairs",
                            disabled: true, group: "First floor"),
                        SelectOption(value: "birch", label: "Birch", group: "Second floor"),
                        SelectOption(value: "elm", label: "Elm", group: "Second floor"),
                    ],
                    value: $room,
                    placeholder: "Choose a room",
                    clearable: true
                )
                AcmeSelect(
                    label: "Platforms",
                    options: [
                        SelectOption(value: "ios", label: "iOS"),
                        SelectOption(value: "swift", label: "SwiftUI"),
                        SelectOption(value: "uikit", label: "UIKit"),
                    ],
                    values: $selectedTags
                )
                AcmeCombobox(
                    label: "City",
                    options: [
                        SelectOption(value: "seoul", label: "Seoul"),
                        SelectOption(value: "busan", label: "Busan"),
                        SelectOption(value: "tokyo", label: "Tokyo"),
                        SelectOption(value: "sanfrancisco", label: "San Francisco"),
                    ],
                    value: $comboValue
                )
                AcmeCombobox(
                    label: "Cities",
                    options: cities,
                    values: $comboValues,
                    description: "Choose several cities, or type a new one.",
                    onCreate: { name in
                        cities.append(SelectOption(value: name, label: name))
                        comboValues.append(name)
                    }
                )
                AcmeDatePicker(label: "Release date", value: $pickedDate, today: previewReferenceDate)
                AcmeDateRangePicker(label: "Sprint window", value: $pickedRange, today: previewReferenceDate)
                AcmeTimePicker(label: "Standup time", value: $pickedTime)
            }
        }
    }
}
