package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

// More than fit across a desktop window, so the bar scrolls there as well as on a phone.
private val FileKinds = listOf(
    Triple("docs", "Documents", IconName.FileText),
    Triple("sheets", "Spreadsheets", IconName.ChartColumn),
    Triple("images", "Images", IconName.Image),
    Triple("video", "Videos", IconName.Video),
    Triple("audio", "Audio", IconName.Music),
    Triple("links", "Links", IconName.Link),
    Triple("shared", "Shared with me", IconName.Users),
    Triple("starred", "Starred", IconName.Star),
    Triple("archived", "Archived", null),
    Triple("trash", "In the trash", null),
)

@Composable
internal fun ChipsSection() {
    Section("Chips") {
        Samples {
            Chip("Unselected", onClick = {})
            Chip("Selected", onClick = {}, selected = true)
            Chip("With icon", onClick = {}, iconStart = IconName.Flag)
            Chip("Selected", onClick = {}, selected = true, iconStart = IconName.Flag)
            Chip("Off", onClick = {}, enabled = false)
            Chip("Off", onClick = {}, selected = true, enabled = false)
        }
        // Press them: the bar holds no state, the screen does.
        var kinds by remember { mutableStateOf(setOf("docs", "images")) }
        ChipBar(label = "Kind of file") {
            for ((key, label, icon) in FileKinds) {
                val on = key in kinds
                Chip(label, onClick = { kinds = if (on) kinds - key else kinds + key }, selected = on, iconStart = icon)
            }
        }
    }
}
