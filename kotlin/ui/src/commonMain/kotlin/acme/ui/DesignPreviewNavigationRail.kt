package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp

@Composable
internal fun NavigationRailSection(colors: Colors) {
    Section("Navigation rail") {
        var destination by remember { mutableStateOf("home") }
        val items = listOf(
            NavigationRailItem("home", "Home") { Icon(IconName.House, size = IconSize.Lg) },
            NavigationRailItem("search", "Search") { Icon(IconName.Search, size = IconSize.Lg) },
            NavigationRailItem("inbox", "Inbox") { Icon(IconName.Bell, size = IconSize.Lg) },
            NavigationRailItem("settings", "Settings") { Icon(IconName.Settings, size = IconSize.Lg) },
        )
        val frameShape = RoundedCornerShape(Radius.lg)
        Row(
            Modifier
                .border(Border.widthThin, colors.borderDefault, frameShape)
                .clip(frameShape)
                .height(340.dp),
        ) {
            NavigationRail(
                items = items,
                selected = destination,
                onSelect = { destination = it },
                label = "Workspace navigation",
                header = {
                    IconButton(
                        icon = IconName.Plus,
                        label = "New item",
                        onClick = {},
                        variant = ButtonVariant.Primary,
                        size = ControlSize.Sm,
                    )
                },
                footer = {
                    Avatar("Ada Lovelace", size = AvatarSize.Sm)
                },
            )
            Box(Modifier.padding(Space.s4)) {
                Text("Selected: $destination", tone = TextTone.Secondary)
            }
        }
    }
}
