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
import kotlinx.datetime.LocalDate

private fun parseDateOrNull(raw: String?): LocalDate? =
    raw?.takeIf { it.length == 10 }?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

enum class DateTimePickerSize { Sm, Md }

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
) {
    val colors = LocalColors.current
    var uncontrolled by remember { mutableStateOf(defaultValue) }
    val current = value ?: uncontrolled
    val parts = current.split("T")
    val datePart = parts.getOrNull(0).orEmpty()
    val timePart = parts.getOrNull(1).orEmpty().take(5)
    val minParts = min?.split("T")
    val maxParts = max?.split("T")
    val resolvedSize = size

    fun update(nextDate: String, nextTime: String) {
        val next = if (nextDate.isNotEmpty()) "${nextDate}T${nextTime.ifEmpty { "00:00" }}" else ""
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
            DatePicker(
                label = "$label date",
                value = parseDateOrNull(datePart),
                onValueChange = { nextDate -> update(nextDate.toString(), timePart.ifEmpty { "09:00" }) },
                min = parseDateOrNull(minParts?.getOrNull(0)),
                max = parseDateOrNull(maxParts?.getOrNull(0)),
                placeholder = placeholder ?: if (resolvedSize == DateTimePickerSize.Sm) "Date" else "Select date",
                enabled = enabled,
                modifier = Modifier.weight(1.3f),
            )
            TimePicker(
                label = "$label time",
                value = timePart.ifEmpty { null },
                onValueChange = { nextTime -> update(datePart.ifEmpty { "2026-01-01" }, nextTime) },
                min = minParts?.getOrNull(1)?.take(5)?.ifEmpty { null },
                max = maxParts?.getOrNull(1)?.take(5)?.ifEmpty { null },
                step = step,
                enabled = enabled,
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
