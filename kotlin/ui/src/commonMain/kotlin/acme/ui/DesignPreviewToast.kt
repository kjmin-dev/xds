package acme.ui

import acme.tokens.Motion
import acme.tokens.Typography
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

/** The reports the Toast section's queue archives at once, one toast each. */
private val Reports = listOf("weekly", "monthly", "yearly")

/** @param open Starts with the toast open, and keeps it until it is drawn. */
@Composable
internal fun ToastSection(open: Boolean) {
    Section("Toast") {
        var shown by remember { mutableStateOf(open) }
        var tone by remember { mutableStateOf(ToastTone.Neutral) }
        Samples {
            for (each in ToastTone.entries) {
                Button(
                    label = if (each == ToastTone.Neutral) "Archive the report" else each.name,
                    size = if (each == ToastTone.Neutral) ControlSize.Md else ControlSize.Sm,
                    onClick = {
                        tone = each
                        shown = true
                    },
                )
            }
        }
        Toast(
            open = shown,
            onClose = { shown = false },
            message = "The report was archived.",
            action = ToastAction("Undo") {},
            duration = if (open) 0 else Motion.durationToast,
            tone = tone,
        )
        var queued by remember { mutableStateOf(emptyList<QueuedToast>()) }
        var archived by remember { mutableStateOf(0) }
        Samples {
            Button(
                "Archive three reports",
                variant = ButtonVariant.Secondary,
                onClick = {
                    queued = Reports.foldIndexed(queued) { index, next, report ->
                        queueToast(
                            next,
                            QueuedToast(archived + index, "The $report report is archived.", tone = ToastTone.Success),
                        )
                    }
                    archived += Reports.size
                },
            )
            Text(
                if (queued.isEmpty()) "Nothing to show." else "${queued.size} to show, one at a time.",
                style = Typography.detail,
                tone = TextTone.Secondary,
            )
        }
        ToastQueue(toasts = queued, onClose = { id -> queued = queued.filter { it.id != id } })
    }
}
