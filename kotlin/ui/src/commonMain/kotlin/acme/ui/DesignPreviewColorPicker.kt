package acme.ui

import androidx.compose.runtime.*

@Composable
internal fun ColorPickerSection() {
    var color by remember { mutableStateOf("#3366CC") }
    Section("ColorPicker") {
        ColorPicker(
            "Accent color",
            value = color,
            description = "Used for report highlights.",
            swatches = listOf("#3366CC", "#EB6500", "#FFF", "#000"),
            onValueChange = { color = it },
        )
        ColorPicker("Locked color", value = "#663399", enabled = false)
    }
}
