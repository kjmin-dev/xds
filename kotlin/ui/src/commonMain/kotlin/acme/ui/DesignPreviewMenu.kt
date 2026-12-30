package acme.ui

import acme.tokens.IconName
import acme.tokens.Typography
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Size

/** @param open Starts with the first menu open. */
@Composable
internal fun MenuSection(open: Boolean, popoverOpen: Boolean) {
    Section("Menu") {
        var pinned by remember { mutableStateOf(true) }
        var sort by remember { mutableStateOf("name") }
        // A popup with a pointer, a sheet of rows on touch.
        Samples {
            Menu(
                label = "Report",
                items = listOf(
                    MenuItem.Action("Rename", onSelect = {}, icon = IconName.Pencil),
                    MenuItem.Action("Duplicate", onSelect = {}, icon = IconName.Copy),
                    MenuItem.Action("Pinned", onSelect = { pinned = !pinned }, icon = IconName.Pin, selected = pinned),
                    MenuItem.Separator,
                    MenuItem.Submenu(
                        "Share",
                        icon = IconName.Share2,
                        items = listOf(
                            MenuItem.Action("Copy the link", onSelect = {}),
                            MenuItem.Separator,
                            MenuItem.Submenu(
                                "Send to",
                                items = listOf(
                                    MenuItem.Action("The team", onSelect = {}),
                                    MenuItem.Action("Everyone", onSelect = {}),
                                ),
                            ),
                        ),
                    ),
                    MenuItem.Action("Archive", onSelect = {}, icon = IconName.Folder, enabled = false),
                    MenuItem.Action("Delete", onSelect = {}, icon = IconName.Trash, danger = true),
                ),
                modifier = Modifier,
                align = MenuAlign.Start,
                initiallyOpen = open,
            ) { openMenu ->
                Button("Actions", onClick = openMenu, iconEnd = IconName.ChevronDown)
            }
            Menu(label = "File actions", triggerMode = MenuTriggerMode.Context,
                items = listOf(MenuItem.Action("Pin", { pinned = true }, shortcut = "P")),
            ) { Button("File actions", onClick = it) }
            Menu(
                label = "Sort by",
                items = listOf("name" to "Name", "date" to "Date", "size" to "Size").map { (key, label) ->
                    MenuItem.Action(label, onSelect = { sort = key }, selected = sort == key)
                },
                align = MenuAlign.End,
            ) { openMenu ->
                IconButton(IconName.Ellipsis, "Sort by", onClick = openMenu)
            }
        }
        // A surface beside its trigger with a pointer, a sheet on touch.
        Samples {
            var sharing by remember { mutableStateOf(popoverOpen) }
            var explaining by remember { mutableStateOf(false) }
            Popover(
                title = "Share the report",
                open = sharing,
                onOpenChange = { sharing = it },
                trigger = { openPopover -> Button("Share", onClick = openPopover, iconStart = IconName.Share2) },
            ) {
                Text(
                    "Everyone with the link can read the report. No one can change it.",
                    style = Typography.detail,
                    tone = TextTone.Secondary,
                )
                Button("Copy the link", onClick = { sharing = false }, variant = ButtonVariant.Primary)
            }
            Popover(
                title = "Due dates",
                open = explaining,
                onOpenChange = { explaining = it },
                placement = PopoverPlacement.Top,
                trigger = { openPopover ->
                    IconButton(IconName.Info, "About due dates", onClick = openPopover, variant = ButtonVariant.Secondary)
                },
            ) {
                Text("A report is due at the end of the Friday it is for.", style = Typography.detail, tone = TextTone.Secondary)
            }
        }
    }
}
