package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
internal fun NavigationSection(colors: Colors, sheetOpen: Boolean) {
    Section("Navigation") {
        // Each bar is drawn in a frame that stands for the screen's edges. The frame does not
        // clip, so the tab bar's shadow is whole.
        val framed = Modifier.border(Border.widthThin, colors.borderDefault, RoundedCornerShape(Radius.lg))
        Box(framed) {
            TopBar(
                title = "Settings",
                onBack = {},
                trailing = { Button("Edit", onClick = {}, variant = ButtonVariant.Ghost, size = ControlSize.Sm) },
            )
        }

        var tab by remember { mutableStateOf("home") }
        Box(framed) {
            TabBar(
                items = listOf(
                    TabItem("home", "Home") { Icon(IconName.House, size = IconSize.Lg) },
                    TabItem("search", "Search") { Icon(IconName.Search, size = IconSize.Lg) },
                    TabItem("profile", "Profile") { Icon(IconName.User, size = IconSize.Lg) },
                ),
                selected = tab,
                onSelect = { tab = it },
                // The margins an app gives the bar: at the sides and below it. The one above
                // stands in for the content it floats over.
                modifier = Modifier.padding(Space.s4),
            )
        }

        Breadcrumb(
            listOf(
                BreadcrumbItem("Home", onClick = {}),
                BreadcrumbItem("Projects", onClick = {}),
                BreadcrumbItem("Website redesign"),
            ),
        )
        // Narrower than the trail, so it wraps between places.
        Breadcrumb(
            listOf(
                BreadcrumbItem("Home", onClick = {}),
                BreadcrumbItem("Settings", onClick = {}),
                BreadcrumbItem("Notifications", onClick = {}),
                BreadcrumbItem("Email and messages"),
            ),
            Modifier.widthIn(max = 224.dp),
        )
        var results by remember { mutableStateOf(4) }
        Pagination(count = 12, value = results, onValueChange = { results = it })
        Pagination(count = 12, value = 11, onValueChange = {})
        Pagination(count = 3, value = 1, onValueChange = {})

        var open by remember { mutableStateOf(sheetOpen) }
        Button("Open the sheet", onClick = { open = true })
        BottomSheet(open = open, onDismiss = { open = false }, title = "Share the report") {
            Text("Anyone with the link can read it.", tone = TextTone.Secondary)
            Button("Copy the link", onClick = { open = false }, variant = ButtonVariant.Primary, fullWidth = true)
            Button("Cancel", onClick = { open = false }, variant = ButtonVariant.Ghost, fullWidth = true)
        }
    }
}
