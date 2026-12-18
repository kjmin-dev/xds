package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.semantics

/** Layout options for [DescriptionList]. */
enum class DescriptionListLayout {
    Stacked,
    Horizontal,
    Grid,
}

/** One term-and-description pair in a [DescriptionList]. */
@Immutable
data class DescriptionItem(
    val term: String,
    val description: String,
)

/**
 * Displays structured term-and-description metadata pairs in stacked, horizontal, or grid layout.
 *
 * @param items The term/description pairs to display.
 * @param layout Visual arrangement of terms and descriptions.
 * @param columns Number of columns when [layout] is [DescriptionListLayout.Grid].
 */
@Composable
fun DescriptionList(
    items: List<DescriptionItem>,
    modifier: Modifier = Modifier,
    layout: DescriptionListLayout = LocalComponentDefaults.current.descriptionList.layout ?: DescriptionListLayout.Stacked,
    columns: Int = 2,
) {
    when (layout) {
        DescriptionListLayout.Stacked -> {
            Column(modifier = modifier.fillMaxWidth()) {
                items.forEachIndexed { index, item ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .semantics(mergeDescendants = true) {}
                            .padding(vertical = Space.s2_5),
                        verticalArrangement = Arrangement.spacedBy(Space.s1),
                    ) {
                        Text(item.term, style = Typography.label, tone = TextTone.Secondary)
                        Text(item.description, style = Typography.body, tone = TextTone.Primary)
                    }
                    if (index < items.lastIndex) Divider()
                }
            }
        }

        DescriptionListLayout.Horizontal -> {
            Column(modifier = modifier.fillMaxWidth()) {
                items.forEachIndexed { index, item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .semantics(mergeDescendants = true) {}
                            .padding(vertical = Space.s2_5),
                        horizontalArrangement = Arrangement.spacedBy(Space.s4),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Text(
                            item.term,
                            modifier = Modifier.weight(0.38f),
                            style = Typography.label,
                            tone = TextTone.Secondary,
                        )
                        Text(
                            item.description,
                            modifier = Modifier.weight(0.62f),
                            style = Typography.body,
                            tone = TextTone.Primary,
                        )
                    }
                    if (index < items.lastIndex) Divider()
                }
            }
        }

        DescriptionListLayout.Grid -> {
            val cols = columns.coerceAtLeast(1)
            val rows = items.chunked(cols)
            Column(
                modifier = modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Space.s4),
            ) {
                rows.forEach { rowItems ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Space.s4),
                        verticalAlignment = Alignment.Top,
                    ) {
                        rowItems.forEach { item ->
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .semantics(mergeDescendants = true) {},
                                verticalArrangement = Arrangement.spacedBy(Space.s1),
                            ) {
                                Text(item.term, style = Typography.label, tone = TextTone.Secondary)
                                Text(item.description, style = Typography.body, tone = TextTone.Primary)
                            }
                        }
                        repeat(cols - rowItems.size) {
                            Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }
        }
    }
}
