package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

private val Pages = listOf(
    TabsItem("overview", "Overview", IconName.LayoutGrid),
    TabsItem("activity", "Activity", IconName.History),
    TabsItem("members", "Members", IconName.Users),
    TabsItem("files", "Files", IconName.FileText),
    TabsItem("settings", "Settings", IconName.Settings),
)

@Composable
internal fun TabsSection() {
    Section("Tabs") {
        var page by remember { mutableStateOf("overview") }
        Tabs(Pages.map { TabsItem(it.value, it.label) }, page, { page = it }, label = "Project pages")
        // With icons the row is wider than a phone, and scrolls.
        Tabs(Pages, page, { page = it }, label = "Project pages")
        Tabs(Pages.take(3).map { TabsItem(it.value, it.label) }, page, { page = it }, label = "Project pages", fullWidth = true)
    }
}
