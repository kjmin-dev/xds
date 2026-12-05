package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun NumberFieldSection() {
    Section("NumberField") {
        var value by remember { mutableStateOf<Double?>(2.0) }
        NumberField(
            "Quantity",
            value,
            { value = it },
            min = 0.0,
            max = 10.0,
            step = 0.5,
            description = "Up to ten, in half steps.",
        )
        NumberField("Adjustment", -1.5, {}, locale = "de-DE", error = "Review this adjustment.")
        NumberField("Locked quantity", 3.0, {}, enabled = false)
    }
}
