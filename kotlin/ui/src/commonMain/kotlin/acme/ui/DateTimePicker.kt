package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import kotlin.time.Clock
import kotlinx.datetime.DateTimeUnit
import kotlinx.datetime.LocalDate
import kotlinx.datetime.TimeZone
import kotlinx.datetime.plus
import kotlinx.datetime.todayIn

private fun parseDateOrNull(raw: String?): LocalDate? =
    raw?.takeIf { it.length == 10 }?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

/** A bound as `YYYY-MM-DDTHH:mm`: a day alone is its first minute, or its last for `max`. */
private fun bound(raw: String?, time: String): String? {
    val day = parseDateOrNull(raw?.substringBefore('T')) ?: return null
    return "${day}T${isoTime(parseTime(raw?.substringAfter('T', "")?.take(5)) ?: parseTime(time) ?: 0)}"
}

/**
 * What a choice makes of the value, held between `min` and `max`. Written so, times compare as
 * their texts do. Without a day it is `today`, and without a time nine in the morning.
 */
internal fun dateTimeOf(day: LocalDate?, time: String?, today: LocalDate, min: String?, max: String?): String {
    val chosen = "${day ?: today}T${time ?: "09:00"}"
    val first = bound(min, "00:00")
    val last = bound(max, "23:59")
    return when {
        first != null && chosen < first -> first
        last != null && chosen > last -> last
        else -> chosen
    }
}

/**
 * The day that a time chosen first is of: `today`, which `min` and `max` then hold, or the first
 * after it that can be chosen. Null where there is none within a year, or up to `max`.
 */
internal fun firstDayToChoose(
    today: LocalDate,
    min: String?,
    max: String?,
    isDateUnavailable: ((LocalDate) -> Boolean)?,
): LocalDate? {
    val last = parseDateOrNull(max?.substringBefore('T'))
    val from = clamp(today, parseDateOrNull(min?.substringBefore('T')), last)
    if (isDateUnavailable?.invoke(from) != true) return today
    return (1..366).asSequence()
        .map { from.plus(it, DateTimeUnit.DAY) }
        .takeWhile { last == null || it <= last }
        .firstOrNull { !isDateUnavailable(it) }
}

/** The first and the last time offered on `day`: a bound's own, on the bound's day only. */
internal fun timesOn(day: LocalDate?, min: String?, max: String?): Pair<String?, String?> {
    fun on(bound: String?) = bound?.takeIf { day != null && it.startsWith("${day}T") }?.substringAfter('T')
    return on(bound(min, "00:00")) to on(bound(max, "23:59"))
}

enum class DateTimePickerSize { Sm, Md }

/**
 * A day and a time of day, chosen in a [DatePicker] and a [TimePicker] side by side, as one local
 * value: `YYYY-MM-DDTHH:mm`. Choosing a day keeps the time, or takes nine in the morning while
 * there is none; choosing a time first takes today.
 *
 * @param value The value, where the app keeps it. Without it the picker keeps its own, from `defaultValue`.
 * @param min The first moment that can be chosen, as `YYYY-MM-DDTHH:mm`. Its time limits the times of its own day only.
 * @param max The last moment that can be chosen, in the same way.
 * @param step Minutes from one time offered to the next.
 * @param isDateUnavailable Whether a day cannot be chosen, though it is between `min` and `max`. A
 *   time chosen first is then of the first day from today on that can be.
 * @param use24Hour Writes the times on a 24-hour clock, whatever the platform's locale does.
 * @param clearable Shows a control in the field of the day that takes the day and the time away,
 *   while there is a day.
 * @param onClear Called when that control is pressed. Where the app keeps the value, it is the one
 *   that takes it away.
 */

@Composable
fun DateTimePicker(
    label: String,
    value: String? = null,
    defaultValue: String = "",
    min: String? = null,
    max: String? = null,
    step: Int = 30,
    use24Hour: Boolean = false,
    placeholder: String? = null,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    size: DateTimePickerSize = LocalComponentDefaults.current.dateTimePicker.size ?: DateTimePickerSize.Md,
    onValueChange: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier,
    isDateUnavailable: ((LocalDate) -> Boolean)? = null,
    clearable: Boolean = false,
    onClear: (() -> Unit)? = null,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    var uncontrolled by remember { mutableStateOf(defaultValue) }
    val current = value ?: uncontrolled
    val parts = current.split("T")
    val day = parseDateOrNull(parts[0])
    val time = parseTime(parts.getOrNull(1)?.take(5))?.let(::isoTime)
    val (firstTime, lastTime) = timesOn(day, min, max)

    fun update(nextDay: LocalDate?, nextTime: String?) {
        val today = Clock.System.todayIn(TimeZone.currentSystemDefault())
        val on = nextDay ?: firstDayToChoose(today, min, max, isDateUnavailable) ?: return
        val next = dateTimeOf(on, nextTime, today, min, max)
        if (value == null) uncontrolled = next
        onValueChange?.invoke(next)
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(Space.s1),
    ) {
        BasicText(
            text = label,
            style = Typography.label.copy(color = colors.textPrimary),
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            DatePickerField(
                label = formatNameLabel(labels.dateField, label),
                value = day,
                onValueChange = { update(it, time) },
                min = parseDateOrNull(min?.substringBefore('T')),
                max = parseDateOrNull(max?.substringBefore('T')),
                placeholder = placeholder ?: labels.choose,
                enabled = enabled,
                modifier = Modifier.weight(1.3f),
                isDateUnavailable = isDateUnavailable,
                clearable = clearable,
                onClear = {
                    // Also while the app keeps the value: one that clears it to `null` leaves it to
                    // the picker, which may still hold what was chosen before the app gave any.
                    uncontrolled = ""
                    onClear?.invoke()
                },
                description = null,
                error = null,
                previousLabel = labels.previousMonth,
                nextLabel = labels.nextMonth,
                // The field shares its row with the one of the time.
                clearOverIcon = true,
            )
            TimePickerField(
                label = formatNameLabel(labels.timeField, label),
                value = time,
                onValueChange = { update(day, it) },
                min = firstTime,
                max = lastTime,
                step = step,
                placeholder = null,
                description = null,
                error = null,
                enabled = enabled,
                initiallyOpen = false,
                use24Hour = use24Hour,
                modifier = Modifier.weight(1f),
            )
        }
        if (description != null && error == null) {
            BasicText(
                text = description,
                style = Typography.detail.copy(color = colors.textSecondary),
            )
        }
        if (error != null) {
            BasicText(
                text = error,
                style = Typography.detail.copy(color = colors.statusDanger),
            )
        }
    }
}
