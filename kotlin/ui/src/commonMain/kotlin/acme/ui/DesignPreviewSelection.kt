package acme.ui

import acme.tokens.Space
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun SelectionSection() {
    Section("Selection") {
        var notify by remember { mutableStateOf(true) }
        var quiet by remember { mutableStateOf(false) }
        // Wider apart than other samples: each one ends in a label, and the next must not read
        // as part of it.
        Samples(gap = Space.s6) {
            Switch(notify, { notify = it }, label = "Notifications")
            Switch(quiet, { quiet = it }, label = "Quiet hours")
        }
        Samples(gap = Space.s6) {
            Switch(true, {}, label = "On, disabled", enabled = false)
            Switch(false, {}, label = "Off, disabled", enabled = false)
        }

        var remember by remember { mutableStateOf(true) }
        var updates by remember { mutableStateOf(false) }
        Samples(gap = Space.s6) {
            Checkbox(remember, { remember = it }, label = "Remember me")
            Checkbox(updates, { updates = it }, label = "Send me updates")
            Checkbox(false, {}, label = "Some selected", indeterminate = true)
        }
        Samples(gap = Space.s6) {
            Checkbox(true, {}, label = "On, disabled", enabled = false)
            Checkbox(false, {}, label = "Off, disabled", enabled = false)
        }

        var delivery by remember { mutableStateOf<String?>("standard") }
        RadioGroup(
            label = "Delivery",
            options = listOf(
                RadioOption("standard", "Standard", description = "3 to 5 days, free"),
                RadioOption("express", "Express", description = "The next day, 5,000 won"),
                RadioOption("pickup", "Pick up at the store"),
            ),
            value = delivery,
            onValueChange = { delivery = it },
        )
        // Nothing is chosen yet, which is what the error is about: choosing clears it.
        var billing by remember { mutableStateOf<String?>(null) }
        RadioGroup(
            label = "Billing",
            options = listOf(RadioOption("monthly", "Monthly"), RadioOption("yearly", "Yearly")),
            value = billing,
            onValueChange = { billing = it },
            error = if (billing == null) "Choose how often to be billed." else null,
        )
        RadioGroup(
            label = "Region",
            options = listOf(
                RadioOption("kr", "Korea", description = "Set by your organization"),
                RadioOption("jp", "Japan"),
            ),
            value = "kr",
            onValueChange = {},
            enabled = false,
        )

        val periods = listOf("day" to "Day", "week" to "Week", "month" to "Month")
        var period by remember { mutableStateOf("week") }
        SegmentedControl(periods, period, { period = it })
        SegmentedControl(periods, period, { period = it }, fullWidth = true)
    }
}
