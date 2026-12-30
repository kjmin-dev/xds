package acme.ui

import acme.tokens.IconName
import acme.tokens.Space
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** A file of the files table: the text of its cells, beside the values its rows are sorted by. */
private class SampleFile(
    val id: String,
    val name: String,
    val owner: String,
    val bytes: Long,
    val size: String,
    val day: String,
    val modified: String,
)

// The same as the web preview's.
private val SampleFiles = listOf(
    SampleFile("brief", "Project brief.pdf", "Ada Lovelace", 2_400_000, "2.4 MB", "2026-03-10", "Mar 10, 2026"),
    SampleFile("budget", "Budget 2026.xlsx", "Grace Hopper", 860_000, "860 KB", "2026-03-12", "Mar 12, 2026"),
    SampleFile("logo", "Logo.svg", "Ada Lovelace", 48_000, "48 KB", "2026-02-27", "Feb 27, 2026"),
    SampleFile("notes", "Meeting notes.md", "Alan Turing", 12_000, "12 KB", "2026-03-14", "Mar 14, 2026"),
)

private fun fileColumns(sortable: Boolean) = listOf(
    TableColumn("name", "Name", sortable = sortable),
    TableColumn("owner", "Owner"),
    TableColumn("size", "Size", end = true, sortable = sortable),
    TableColumn("modified", "Modified", sortable = sortable),
)

private val releaseColumns = listOf(
    TableColumn("version", "Version"),
    TableColumn("date", "Date"),
    TableColumn("state", "State"),
    TableColumn("downloads", "Downloads", end = true),
)

private val releaseRows = (1..30).map {
    TableRow("$it", listOf("1.${30 - it}.0", "Week $it", "Stable", "${it * 120}"))
}

/** The files in the order the sort asks for, which the app keeps: the table does not sort. */
private fun fileRows(sort: TableSort): List<TableRow> {
    val sorted = when (sort.column) {
        "size" -> SampleFiles.sortedBy { it.bytes }
        "modified" -> SampleFiles.sortedBy { it.day }
        else -> SampleFiles.sortedBy { it.name }
    }
    return (if (sort.direction == SortDirection.Descending) sorted.reversed() else sorted)
        .map { TableRow(it.id, listOf(it.name, it.owner, it.size, it.modified)) }
}

@Composable
internal fun ListSection() {
    Section("List") {
        var fileSort by remember { mutableStateOf(TableSort("modified", SortDirection.Descending)) }
        Table(
            label = "Files",
            columns = fileColumns(sortable = true),
            rows = fileRows(fileSort),
            sort = fileSort,
            onSortChange = { fileSort = it },
        )
        Table(
            label = "Shared files",
            columns = fileColumns(sortable = false),
            rows = emptyList(),
            empty = "Nothing has been shared with you yet.",
        )
        // Lower than its rows, which scroll under the header, and sideways beside the first
        // column where the others do not fit.
        Table(
            label = "Releases",
            columns = releaseColumns,
            rows = releaseRows,
            modifier = Modifier.height(Space.s16 * 4),
            stickyHeader = true,
            stickyFirstColumn = true,
        )
        // Rows to press, whose state and action the app draws.
        Table(
            label = "Services",
            columns = listOf(
                TableColumn("name", "Service"),
                TableColumn("state", "State", custom = true, minWidth = 120.dp),
                TableColumn("action", "Action", custom = true, minWidth = 120.dp),
            ),
            rows = listOf("Gateway" to "Running", "Mail" to "Stopped", "Search" to "Failing")
                .map { (name, state) -> TableRow(name, listOf(name, state, "")) },
            reorderableColumns = true,
            renderCell = { cell ->
                if (cell.column == "state") {
                    val tone = when (cell.value) {
                        "Running" -> BadgeTone.Success
                        "Failing" -> BadgeTone.Danger
                        else -> BadgeTone.Neutral
                    }
                    Badge(cell.value, tone = tone, dot = true)
                } else {
                    Button("Restart", {}, size = ControlSize.Sm)
                }
            },
            onRowPress = {},
        )
        var notify by remember { mutableStateOf(true) }
        // Flush, so the rows and the dividers run from edge to edge of the card.
        Card(flush = true) {
            ListRow(
                title = "Notifications",
                description = "Sign-in codes and weekly reports.",
                trailing = {
                    Switch(
                        notify,
                        { notify = it },
                        modifier = Modifier.semantics { contentDescription = "Notifications" },
                    )
                },
            )
            Divider()
            ListRow(
                title = "Kim Minjun",
                description = "name@example.com",
                leading = { Avatar("Kim Minjun") },
                chevron = true,
                onClick = {},
            )
            Divider()
            ListRow(
                title = "Version",
                trailing = { Text("1.0.0", tone = TextTone.Secondary) },
            )
        }

        var folder by remember { mutableStateOf("inbox") }
        Card(flush = true) {
            ListRow(
                title = "Inbox",
                description = "3 unread",
                leading = { Icon(IconName.Mail) },
                trailing = { CountBadge(3, label = "3 unread messages") },
                onClick = { folder = "inbox" },
                selected = folder == "inbox",
            )
            Divider()
            ListRow(
                title = "Drafts",
                description = "Nothing waiting",
                leading = { Icon(IconName.FileText) },
                onClick = { folder = "drafts" },
                selected = folder == "drafts",
            )
        }

        // Compact rows, as in a sidebar or a menu.
        val pages = listOf(
            Triple("overview", "Overview", IconName.LayoutGrid),
            Triple("reports", "Reports", IconName.ChartColumn),
            Triple("members", "Members", IconName.Users),
        )
        var page by remember { mutableStateOf("reports") }
        Card(flush = true) {
            for ((key, title, icon) in pages) {
                ListRow(
                    title = title,
                    leading = { Icon(icon, size = IconSize.Sm) },
                    onClick = { page = key },
                    selected = page == key,
                    compact = true,
                )
            }
            Divider()
            ListRow(
                title = "Settings",
                description = "Notifications and sign-in",
                leading = { Icon(IconName.Settings, size = IconSize.Sm) },
                chevron = true,
                onClick = {},
                compact = true,
            )
        }
    }
}
