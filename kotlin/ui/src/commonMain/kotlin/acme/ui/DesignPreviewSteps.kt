package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun StepsSection() {
    Section("Steps") {
        var value by remember { mutableStateOf<String?>("delivery") }
        val items =
            listOf(
                StepItem("account", "Account", completed = true),
                StepItem("delivery", "Delivery", "Choose an address"),
                StepItem("payment", "Payment", error = "Payment required"),
                StepItem("review", "Review", disabled = true),
            )
        Steps(
            "Checkout",
            items,
            value,
            onValueChange = { value = it },
            layout = StepsLayout.Horizontal,
        )
        Steps(
            "Vertical checkout",
            items,
            value,
            onValueChange = { value = it },
            layout = StepsLayout.Vertical,
        )
        Steps("Completed flow", listOf(StepItem("done", "Finished", completed = true)), null)
    }
}
