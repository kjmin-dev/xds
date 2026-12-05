package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun ToggleGroupSection() {
    Section("Toggle group") {
        var view by remember { mutableStateOf(listOf("grid")) }
        ToggleGroup(
            label = "View mode",
            options = listOf(
                ToggleGroupOption("grid", "Grid", icon = IconName.LayoutGrid),
                ToggleGroupOption("list", "List", icon = IconName.List),
            ),
            values = view,
            onValuesChange = { view = it },
        )

        var filters by remember { mutableStateOf(listOf("starred", "saved")) }
        ToggleGroup(
            label = "Quick actions",
            options = listOf(
                ToggleGroupOption("starred", "Starred", icon = IconName.Star, iconOnly = true),
                ToggleGroupOption("liked", "Liked", icon = IconName.Heart, iconOnly = true),
                ToggleGroupOption("saved", "Saved", icon = IconName.Bookmark, iconOnly = true),
                ToggleGroupOption("locked", "Locked", icon = IconName.Lock, iconOnly = true, disabled = true),
            ),
            values = filters,
            onValuesChange = { filters = it },
            multiple = true,
        )

        Samples {
            for (size in ControlSize.entries) {
                ToggleGroup(
                    label = "Density ${size.name}",
                    options = listOf(
                        ToggleGroupOption("compact", "Compact"),
                        ToggleGroupOption("cozy", "Cozy"),
                    ),
                    values = listOf("compact"),
                    onValuesChange = {},
                    size = size,
                )
            }
        }

        ToggleGroup(
            label = "Unavailable toggles",
            options = listOf(
                ToggleGroupOption("a", "One"),
                ToggleGroupOption("b", "Two"),
            ),
            values = listOf("a"),
            onValuesChange = {},
            enabled = false,
        )
    }
}
