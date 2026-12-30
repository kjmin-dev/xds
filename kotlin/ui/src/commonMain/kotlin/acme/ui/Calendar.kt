package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.semantics
import kotlinx.datetime.LocalDate

/**
 * Inline calendar grid for choosing a single day without opening a popup or sheet.
 *
 * @param label Names the calendar grid for assistive technology.
 * @param value The chosen day, or null when none is chosen.
 * @param onValueChange Called when a day is chosen.
 * @param min The first day that can be chosen.
 * @param max The last day that can be chosen.
 * @param enabled False shows the calendar and prevents navigation or selection.
 * @param previousLabel Names the previous-month button for assistive technology.
 * @param nextLabel Names the next-month button for assistive technology.
 * @param isDateUnavailable Whether a day cannot be chosen, though it is between `min` and `max`: one
 *   that is booked, or a day of the weekend. It is shown as the days outside them are, and the keys
 *   move over it.
 */
@Composable
fun Calendar(
    label: String,
    value: LocalDate?,
    onValueChange: (LocalDate) -> Unit,
    modifier: Modifier = Modifier,
    min: LocalDate? = null,
    max: LocalDate? = null,
    enabled: Boolean = true,
    previousLabel: String = LocalLabels.current.previousMonth,
    nextLabel: String = LocalLabels.current.nextMonth,
    isDateUnavailable: ((LocalDate) -> Boolean)? = null,
) {
    val colors = LocalColors.current
    val locale = remember { calendarLocale() }
    val shape = RoundedCornerShape(Radius.lg)

    Box(
        modifier = modifier
            .background(colors.datePickerBackground, shape)
            .border(Border.widthThin, colors.borderDefault, shape)
            .semantics {
                contentDescription = label
                if (!enabled) disabled()
            }
            .padding(Space.s3),
    ) {
        CalendarMonthGrid(
            chosen = value,
            min = min,
            max = max,
            locale = locale,
            previousLabel = previousLabel,
            nextLabel = nextLabel,
            byKeyboard = false,
            marks = { DayMarks.chosen(it == value) },
            choosable = { isDateUnavailable?.invoke(it) != true },
            onChoose = { day, _ ->
                if (enabled) onValueChange(day)
                null
            },
            modifier = Modifier,
            enabled = enabled,
            autoFocus = false,
        )
    }
}
