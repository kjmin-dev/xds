package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * The first word of every component color group. Those colors are shown by the components that
 * use them, so the color list leaves them out.
 */
private val ComponentColorGroups = setOf(
    // keep-sorted start
    "accordion",
    "approval",
    "avatar",
    "badge",
    "banner",
    "bar",
    "breadcrumb",
    "button",
    "card",
    "carousel",
    "chart",
    "checkbox",
    "chip",
    "code",
    "color",
    "date",
    "dialog",
    "diff",
    "empty",
    "fab",
    "field",
    "kbd",
    "link",
    "list",
    "menu",
    "message",
    "pagination",
    "popover",
    "progress",
    "radio",
    "rating",
    "scrim",
    "segmented",
    "sheet",
    "sidebar",
    "skeleton",
    "slider",
    "splitter",
    "swipe",
    "switch",
    "tab",
    "table",
    "tabs",
    "thumbnail",
    "toast",
    "tooltip",
    "top",
    "tour",
    "tracker",
    "tree",
    // keep-sorted end
)

/**
 * The semantic colors by group, in token order. A group is the first word of the token name:
 * `text-on-accent` is in `text`.
 */
internal fun <T> semanticColorGroups(entries: List<Pair<String, T>>): Map<String, List<Pair<String, T>>> =
    entries
        .groupBy { (name, _) -> name.substringBefore('-') }
        .filterKeys { it !in ComponentColorGroups }

@Composable
internal fun ColorsSection(colors: Colors) {
    Section("Colors") {
        // Read from the generated tokens, so a new color appears here without touching this file.
        for ((group, entries) in semanticColorGroups(colors.entries())) {
            Text(group, style = Typography.label, tone = TextTone.Secondary)
            BoxWithConstraints {
                // Two columns on a phone, more where there is room.
                val columns = (maxWidth / 200.dp).toInt().coerceIn(2, 4)
                Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                    for (line in entries.chunked(columns)) {
                        Row {
                            for ((name, color) in line) {
                                Row(
                                    modifier = Modifier.weight(1f),
                                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    val chip = RoundedCornerShape(Radius.sm)
                                    Box(
                                        Modifier
                                            .size(28.dp)
                                            .background(color, chip)
                                            .border(Border.widthThin, colors.borderDefault, chip),
                                    )
                                    Text(name, Modifier.weight(1f), Typography.footnote, TextTone.Secondary)
                                }
                            }
                            // Keeps the cells of a short last line as wide as the others.
                            repeat(columns - line.size) { Spacer(Modifier.weight(1f)) }
                        }
                    }
                }
            }
        }
    }
}
