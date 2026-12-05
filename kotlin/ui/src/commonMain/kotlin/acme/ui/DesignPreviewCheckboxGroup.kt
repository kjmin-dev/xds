package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun CheckboxGroupSection() {
    Section("CheckboxGroup") {
        var values by remember { mutableStateOf(listOf("email")) }
        val options =
            listOf(
                CheckboxOption("email", "Email", "Weekly summary"),
                CheckboxOption("sms", "SMS"),
                CheckboxOption("push", "Push", disabled = true),
            )
        CheckboxGroup(
            "Updates",
            options,
            values,
            { values = it },
            description = "Choose your channels.",
        )
        CheckboxGroup(
            "Required choices",
            options,
            emptyList(),
            {},
            error = "Choose at least one channel.",
        )
        CheckboxGroup("Managed choices", options, listOf("email"), {}, enabled = false)
    }
}
