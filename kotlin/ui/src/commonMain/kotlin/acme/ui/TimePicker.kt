package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier

/** Minutes from one time a [TimePicker] offers to the next, unless it is given a step. */
const val TIME_PICKER_DEFAULT_STEP: Int = 30

private const val MINUTES_IN_DAY = 24 * 60

/** Minutes after midnight of a strict `HH:MM` time on a 24-hour clock, or null for anything else. */
fun parseTime(value: String?): Int? {
    val match = value?.let { Regex("""^(\d{2}):(\d{2})$""").matchEntire(it) } ?: return null
    val hours = match.groupValues[1].toInt()
    val minutes = match.groupValues[2].toInt()
    return if (hours < 24 && minutes < 60) hours * 60 + minutes else null
}

/** Minutes after midnight written as `HH:MM`. */
fun isoTime(minutes: Int): String =
    "${(minutes / 60).toString().padStart(2, '0')}:${(minutes % 60).toString().padStart(2, '0')}"

/**
 * The times a picker offers, in minutes after midnight: from `min` to `max`, `step` apart. A step
 * of less than a minute or more than a day is taken as 30. A chosen time between two steps, or
 * outside them, is offered too, in its place, so the field and the list both show it. The same as
 * the web libraries' `timeOptions`.
 */
fun timeMinutes(min: String?, max: String?, step: Int, value: String?): List<Int> {
    val first = parseTime(min) ?: 0
    val last = parseTime(max) ?: (MINUTES_IN_DAY - 1)
    val every = if (step in 1..MINUTES_IN_DAY) step else TIME_PICKER_DEFAULT_STEP
    val times = (first..last step every).toMutableList()
    val chosen = parseTime(value)
    if (chosen != null && chosen !in times) {
        times += chosen
        times.sort()
    }
    return times
}

/**
 * A field for choosing a time of day. Closed, it looks like a [Select] with a clock: the chosen
 * time on the platform locale's own clock ("9:30 AM", "09:30"). Pressing it opens the times from
 * `min` to `max`, `step` minutes apart, as a [Select] opens its options: with a pointer a popup
 * under the field, on touch a [BottomSheet] titled with `label`, with the chosen time checked.
 * Choosing one calls `onValueChange` with it as `HH:MM` on a 24-hour clock and closes the list.
 *
 * @param label Always visible, above the field. A screen reader names the field with it.
 * @param value The chosen time as `HH:MM`, or null while none is chosen.
 * @param min The first time offered, as `HH:MM`. Midnight unless set.
 * @param max The last time that may be offered. A minute to midnight unless set.
 * @param step Minutes from one time offered to the next, from `min`.
 * @param placeholder Shown in the field while no time is chosen.
 * @param description Help shown under the field. Replaced by `error` while there is one.
 * @param error What is wrong and how to fix it. Clear it when the value changes.
 * @param clearable Shows a control in the field that takes the time away, while there is one.
 * @param onClear Called when that control is pressed. The app is the one that takes it away.
 */
@Composable
fun TimePicker(
    label: String,
    value: String?,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    min: String? = null,
    max: String? = null,
    step: Int = TIME_PICKER_DEFAULT_STEP,
    placeholder: String? = null,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    clearable: Boolean = false,
    onClear: (() -> Unit)? = null,
) {
    TimePicker(
        label, value, onValueChange, modifier, min, max, step, placeholder, description, error, enabled,
        initiallyOpen = false, clearable = clearable, onClear = onClear,
    )
}

/**
 * @param initiallyOpen Starts with the list open, for drawing it into an image.
 * @param use24Hour Writes the times on a 24-hour clock, for a [DateTimePicker] that asks for it.
 */
@Composable
fun TimePickerField(
    label: String,
    value: String?,
    onValueChange: (String) -> Unit,
    modifier: Modifier,
    min: String?,
    max: String?,
    step: Int,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    initiallyOpen: Boolean = false,
    use24Hour: Boolean = false,
    clearable: Boolean = false,
    onClear: (() -> Unit)? = null,
) {
    val locale = remember { calendarLocale() }
    val options = remember(min, max, step, value, locale, use24Hour) {
        timeMinutes(min, max, step, value).map { minutes ->
            SelectOption(isoTime(minutes), if (use24Hour) isoTime(minutes) else locale.shortTime(minutes / 60, minutes % 60))
        }
    }
    SelectPickerField(
        label, options, parseTime(value)?.let(::isoTime), onValueChange, modifier, placeholder, description, error,
        enabled, initiallyOpen, fieldIcon = IconName.Clock, clearable = clearable, onClear = onClear,
    )
}

/**
 * @param initiallyOpen Starts with the list open, for drawing it into an image.
 * @param use24Hour Writes the times on a 24-hour clock, for a [DateTimePicker] that asks for it.
 */
@Composable
internal fun TimePicker(
    label: String,
    value: String?,
    onValueChange: (String) -> Unit,
    modifier: Modifier,
    min: String?,
    max: String?,
    step: Int,
    placeholder: String?,
    description: String?,
    error: String?,
    enabled: Boolean,
    initiallyOpen: Boolean,
    use24Hour: Boolean = false,
    clearable: Boolean = false,
    onClear: (() -> Unit)? = null,
) {
    TimePickerField(
        label, value, onValueChange, modifier, min, max, step, placeholder, description, error,
        enabled, initiallyOpen, use24Hour, clearable, onClear,
    )
}
