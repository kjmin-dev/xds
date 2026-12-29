package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp

// Icons made of closed shapes, since the current place's icon is filled.
private val Places = listOf(
    SidebarSection(
        listOf(
            SidebarItem("home", "Home", IconName.House),
            SidebarItem("messages", "Messages", IconName.MessageSquare, count = 12),
            SidebarItem("activity", "Activity", IconName.Bell, count = 3),
        ),
    ),
    SidebarSection(
        title = "Library",
        items = listOf(
            SidebarItem("saved", "Saved", IconName.Bookmark, count = 128),
            SidebarItem("starred", "Starred", IconName.Star),
            SidebarItem("liked", "Liked", IconName.Heart),
        ),
    ),
    SidebarSection(
        title = "Workspace",
        items = listOf(
            SidebarItem("members", "Members", IconName.Users),
            SidebarItem("settings", "Settings", IconName.Settings),
        ),
    ),
)

/** The places of the shells, which have one group of them. */
internal val ShellPlaces = Places.take(1)

@Composable
internal fun SidebarPlacesSection(colors: Colors) {
    Section("Sidebar") {
        var place by remember { mutableStateOf("home") }
        val current = Places.flatMap { it.items }.first { it.value == place }
        for (collapsed in listOf(false, true)) {
            val shape = RoundedCornerShape(Radius.lg)
            // As high as a window would make it, with a page beside it, as an app has.
            Row(
                Modifier
                    .fillMaxWidth()
                    .height(600.dp)
                    .border(Border.widthThin, colors.borderDefault, shape)
                    .clip(shape),
            ) {
                Sidebar(
                    sections = Places,
                    selected = place,
                    onSelect = { place = it },
                    label = if (collapsed) "Workspace, collapsed" else "Workspace",
                    collapsed = collapsed,
                    header = { SidebarEdge(collapsed, "Acme") { SidebarMark(colors) } },
                    footer = {
                        SidebarEdge(collapsed, "Ada Lovelace") { Avatar("Ada Lovelace", size = AvatarSize.Sm) }
                    },
                )
                Column(Modifier.weight(1f).padding(Space.s4)) {
                    Text(current.label, style = Typography.heading)
                }
            }
        }
    }
}

/** What a sidebar has at its ends: a picture, and its name where there is room for words. */
@Composable
private fun SidebarEdge(collapsed: Boolean, name: String, picture: @Composable () -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(horizontal = if (collapsed) 0.dp else Space.s2, vertical = Space.s1),
        horizontalArrangement = if (collapsed) Arrangement.Center else Arrangement.spacedBy(Space.s2),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        picture()
        if (!collapsed) Text(name, style = Typography.label)
    }
}

@Composable
private fun SidebarMark(colors: Colors) {
    Box(
        Modifier.size(Space.s8).background(colors.accentDefault, RoundedCornerShape(Radius.md)),
        contentAlignment = Alignment.Center,
    ) {
        Icon(IconName.Sparkles, size = IconSize.Sm, color = colors.textOnAccent)
    }
}
