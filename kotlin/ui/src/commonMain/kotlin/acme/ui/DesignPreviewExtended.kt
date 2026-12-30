package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun ExtendedComponentsSection() {
    var alertOpen by remember { mutableStateOf(false) }
    var scheduleAt by remember { mutableStateOf("2026-03-10T09:30") }
    var tags by remember { mutableStateOf(listOf("design-systems", "compose")) }

    Section("Extended Components") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s4)) {
            Button(
                label = "Delete workspace",
                variant = ButtonVariant.Danger,
                onClick = { alertOpen = true },
            )
            AlertDialog(
                open = alertOpen,
                title = "Delete workspace?",
                description = "This removes all projects and cannot be undone.",
                tone = AlertDialogTone.Danger,
                confirmLabel = "Delete",
                onCancel = { alertOpen = false },
                onConfirm = { alertOpen = false },
                onOpenChange = { alertOpen = it },
            )
            Collapsible(title = "Release notes", defaultOpen = true) {
                Text("Includes density tokens, reduced motion, and new components.")
            }
            CopyButton(value = "xds doctor", label = "Copy command")
            CodeBlock(
                title = "Install",
                language = "sh",
                code = "xds doctor\nmise run //kotlin:check",
                showLineNumbers = true,
            )
            CodeBlock(
                title = "total.ts",
                language = "ts",
                code = "// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return \"0.00\";\n  return sum(prices).toFixed(2);\n}",
            )
            DateTimePicker(
                label = "Publish window",
                value = scheduleAt,
                onValueChange = { scheduleAt = it },
                clearable = true,
                onClear = { scheduleAt = "" },
                description = "Scheduled in your local time zone.",
            )
            FormField(
                label = "Workspace slug",
                required = true,
                description = "Lowercase letters and hyphens only.",
            ) {
                TextField(value = "acme-design", onValueChange = {}, label = "Slug")
            }
            Fieldset(
                legend = "Notification defaults",
                description = "Choose how release updates reach your team.",
            ) {
                Checkbox(checked = true, onCheckedChange = {}, label = "Email digest")
            }
            TagInput(
                label = "Reviewers",
                values = tags,
                placeholder = "Add a tag...",
                suggestions = listOf("design-systems", "accessibility", "ios", "android", "web"),
                onValuesChange = { tags = it },
            )
        }
    }
}
