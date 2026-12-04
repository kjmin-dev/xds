package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

/** @param open Starts with the dialog open. */
@Composable
internal fun DialogSection(open: Boolean) {
    Section("Dialog") {
        var shown by remember { mutableStateOf(open) }
        Samples {
            Button("Delete the report", onClick = { shown = true }, variant = ButtonVariant.Danger)
        }
        Dialog(
            open = shown,
            onClose = { shown = false },
            title = "Delete the report?",
            description = "The report and its comments are removed for everyone. This cannot be undone.",
            actions = {
                Button("Cancel", onClick = { shown = false })
                Button("Delete", onClick = { shown = false }, variant = ButtonVariant.Danger)
            },
        )
    }
}
