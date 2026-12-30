package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import kotlinx.datetime.LocalDate

private val Countries = listOf(
    SelectOption("kr", "Korea"),
    SelectOption("jp", "Japan"),
    SelectOption("tw", "Taiwan"),
    SelectOption("sg", "Singapore"),
    SelectOption("us", "United States"),
)

// With a second line, which the list shows under each label.
private val Languages = listOf(
    SelectOption("ko", "한국어", description = "Korean"),
    SelectOption("en", "English"),
    SelectOption("ja", "日本語", description = "Japanese"),
    SelectOption("zh", "中文", description = "Chinese, simplified"),
)

/** The rooms of a building by floor, one of them closed. */
private val Rooms = listOf(
    SelectOption("maple", "Maple", group = "First floor"),
    SelectOption("cedar", "Cedar", description = "Closed for repairs", enabled = false, group = "First floor"),
    SelectOption("birch", "Birch", group = "Second floor"),
    SelectOption("elm", "Elm", group = "Second floor"),
)

/** The cities the combobox finds by typing; one has an accent that typing can leave out. */
private val Cities = listOf(
    SelectOption("berlin", "Berlin"),
    SelectOption("busan", "Busan"),
    SelectOption("lisbon", "Lisbon"),
    SelectOption("melbourne", "Melbourne"),
    SelectOption("osaka", "Osaka"),
    SelectOption("sao-paulo", "São Paulo"),
    SelectOption("seoul", "Seoul"),
    SelectOption("toronto", "Toronto"),
)

/** The days the select of several chooses reminders on. */
private val Weekdays = listOf(
    SelectOption("mon", "Monday"),
    SelectOption("tue", "Tuesday"),
    SelectOption("wed", "Wednesday"),
    SelectOption("thu", "Thursday"),
    SelectOption("fri", "Friday"),
)

/**
 * @param selectOpen Starts with the list of the select that has a value open.
 * @param datePickerOpen Starts with the calendar of the first date picker open.
 * @param dateRangeOpen Starts with the calendar of the first date range picker open.
 */
@Composable
internal fun ControlsSection(selectOpen: Boolean, datePickerOpen: Boolean, dateRangeOpen: Boolean) {
    Section("Controls") {
        // Empty, chosen, with an error, and disabled.
        var country by remember { mutableStateOf<String?>(null) }
        Select(
            label = "Country",
            options = Countries,
            value = country,
            onValueChange = { country = it },
            placeholder = "Choose a country",
            description = "Where the order is sent.",
        )
        var language by remember { mutableStateOf<String?>("ko") }
        Select(
            label = "Language",
            options = Languages,
            value = language,
            onValueChange = { language = it },
            modifier = Modifier,
            placeholder = null,
            description = null,
            error = null,
            enabled = true,
            initiallyOpen = selectOpen,
        )
        var zone by remember { mutableStateOf<String?>(null) }
        Select(
            label = "Time zone",
            options = listOf(SelectOption("seoul", "Seoul"), SelectOption("tokyo", "Tokyo")),
            value = zone,
            onValueChange = { zone = it },
            placeholder = "Choose a time zone",
            error = if (zone == null) "Choose a time zone to see the right times." else null,
        )
        var reminderDays by remember { mutableStateOf(setOf("mon", "thu")) }
        Select(
            label = "Reminder days",
            options = Weekdays,
            values = reminderDays,
            onValuesChange = { reminderDays = it },
            placeholder = "Choose days",
            description = "Choose as many as you like.",
        )
        var city by remember { mutableStateOf<String?>("lisbon") }
        Combobox(
            label = "City",
            options = Cities,
            value = city,
            onValueChange = { city = it },
            placeholder = "Search cities",
            description = "Type a few letters to find it.",
        )
        var places by remember { mutableStateOf(Cities) }
        var destinations by remember { mutableStateOf(listOf("lisbon", "seoul")) }
        Combobox(
            label = "Destinations",
            options = places,
            values = destinations,
            onValuesChange = { destinations = it },
            placeholder = "Add destinations",
            description = "Choose several cities, or type a new one. Remove a tag to take it away.",
            onCreate = { name ->
                places = places + SelectOption(name, name)
                destinations = destinations + name
            },
        )
        var room by remember { mutableStateOf<String?>("maple") }
        Select(
            label = "Meeting room",
            options = Rooms,
            value = room,
            onValueChange = { room = it },
            placeholder = "Choose a room",
            clearable = true,
            onClear = { room = null },
        )
        Select(
            label = "Currency",
            options = listOf(SelectOption("krw", "Korean won")),
            value = "krw",
            onValueChange = {},
            enabled = false,
        )

        // With a range, empty with an error, and disabled. Fixed days in March 2026, so the
        // images of the open calendar do not change with the day they are drawn on.
        var due by remember { mutableStateOf<LocalDate?>(LocalDate(2026, 3, 10)) }
        DatePickerField(
            label = "Due date",
            value = due,
            onValueChange = { due = it },
            modifier = Modifier,
            min = LocalDate(2026, 3, 5),
            max = LocalDate(2026, 4, 20),
            placeholder = null,
            description = "Within the current sprint.",
            error = null,
            enabled = true,
            previousLabel = "Previous month",
            nextLabel = "Next month",
            initiallyOpen = datePickerOpen,
        )
        var start by remember { mutableStateOf<LocalDate?>(null) }
        DatePicker(
            label = "Start date",
            value = start,
            onValueChange = { start = it },
            placeholder = "Choose a day",
            error = if (start == null) "Choose when the project starts." else null,
        )
        DatePicker(label = "Locked", value = LocalDate(2026, 3, 10), onValueChange = {}, enabled = false)

        // A stay of two nights at least inside March and April, a leave with no bounds and no
        // minimum, where the same day twice is a range of one day, and a locked range.
        var stay by remember { mutableStateOf<DateRange?>(DateRange(LocalDate(2026, 3, 10), LocalDate(2026, 3, 14))) }
        DateRangePicker(
            label = "Stay",
            value = stay,
            onValueChange = { stay = it },
            modifier = Modifier,
            min = LocalDate(2026, 3, 5),
            max = LocalDate(2026, 4, 20),
            minLength = 2,
            maxLength = 14,
            placeholder = null,
            description = "Two nights at least.",
            error = null,
            enabled = true,
            startLabel = "Check-in",
            endLabel = "Check-out",
            previousLabel = "Previous month",
            nextLabel = "Next month",
            doneLabel = "Done",
            initiallyOpen = dateRangeOpen,
        )
        var leave by remember { mutableStateOf<DateRange?>(null) }
        DateRangePicker(
            label = "Leave",
            value = leave,
            onValueChange = { leave = it },
            placeholder = "Choose the days",
            error = if (leave == null) "Choose the days of your leave." else null,
        )
        DateRangePicker(
            label = "Locked range",
            value = DateRange(LocalDate(2026, 3, 10), LocalDate(2026, 3, 14)),
            onValueChange = {},
            enabled = false,
        )

        // The times of the working day, half an hour apart; any quarter of an hour, empty with
        // an error; and a locked one.
        var reminderTime by remember { mutableStateOf<String?>("09:30") }
        TimePicker(
            label = "Reminder time",
            value = reminderTime,
            onValueChange = { reminderTime = it },
            min = "08:00",
            max = "20:00",
            description = "Every half hour, through the working day.",
        )
        var meetingTime by remember { mutableStateOf<String?>(null) }
        TimePicker(
            label = "Meeting time",
            value = meetingTime,
            onValueChange = { meetingTime = it },
            step = 15,
            placeholder = "Choose a time",
            error = if (meetingTime == null) "Choose when the meeting starts." else null,
        )
        TimePicker(label = "Locked time", value = "09:00", onValueChange = {}, enabled = false)

        var volume by remember { mutableStateOf(40f) }
        Slider(label = "Volume", value = volume, onValueChange = { volume = it }, showValue = true)
        var opacity by remember { mutableStateOf(0.75f) }
        Slider(
            label = "Opacity",
            value = opacity,
            onValueChange = { opacity = it },
            min = 0f,
            max = 1f,
            step = 0.05f,
            showValue = true,
        )
        Slider(label = "Brightness", value = 70f, onValueChange = {}, enabled = false)
        var priceRange by remember { mutableStateOf(20f..80f) }
        Slider(
            label = "Price range",
            values = priceRange,
            onValuesChange = { priceRange = it },
            min = 0f,
            max = 100f,
            step = 5f,
            showValue = true,
        )
    }
}
