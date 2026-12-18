package acme.ui

import acme.tokens.Border
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** Semantic tone for a [TimelineItem]'s status marker. */
enum class TimelineTone {
    Neutral,
    Accent,
    Success,
    Warning,
    Danger,
}

/** One chronological event in a [Timeline]. */
@Immutable
data class TimelineItem(
    val id: String,
    val title: String,
    val description: String? = null,
    val timestamp: String? = null,
    val tone: TimelineTone = TimelineTone.Neutral,
)

/**
 * Displays a chronological vertical list of events with status markers, connecting rails,
 * timestamps, and descriptions.
 *
 * @param items Ordered chronological events to render.
 */
@Composable
fun Timeline(
    items: List<TimelineItem>,
    modifier: Modifier = Modifier,
) {
    val colors = LocalColors.current
    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics {
                collectionInfo = CollectionInfo(rowCount = items.size, columnCount = 1)
            },
    ) {
        items.forEachIndexed { index, item ->
            val markerColor = when (item.tone) {
                TimelineTone.Neutral -> colors.textTertiary
                TimelineTone.Accent -> colors.accentDefault
                TimelineTone.Success -> colors.statusSuccess
                TimelineTone.Warning -> colors.statusWarning
                TimelineTone.Danger -> colors.statusDanger
            }
            val isLast = index == items.lastIndex

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min)
                    .semantics(mergeDescendants = true) {
                        collectionItemInfo = CollectionItemInfo(
                            rowIndex = index,
                            rowSpan = 1,
                            columnIndex = 0,
                            columnSpan = 1,
                        )
                    },
                horizontalArrangement = Arrangement.spacedBy(Space.s3),
            ) {
                Column(
                    modifier = Modifier.fillMaxHeight(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Spacer(Modifier.height(Space.s1_5))
                    Box(
                        Modifier
                            .size(Space.s2_5)
                            .background(markerColor, CircleShape),
                    )
                    if (!isLast) {
                        Spacer(Modifier.height(Space.s1))
                        Box(
                            Modifier
                                .weight(1f)
                                .width(Border.widthThin)
                                .background(colors.borderDefault),
                        )
                    }
                }

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .padding(bottom = if (isLast) 0.dp else Space.s4),
                    verticalArrangement = Arrangement.spacedBy(Space.s1),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Space.s2),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            item.title,
                            modifier = Modifier.weight(1f),
                            style = Typography.bodyStrong,
                            tone = TextTone.Primary,
                        )
                        if (item.timestamp != null) {
                            Text(
                                item.timestamp,
                                style = Typography.footnote,
                                tone = TextTone.Secondary,
                            )
                        }
                    }
                    if (item.description != null) {
                        Text(
                            item.description,
                            style = Typography.detail,
                            tone = TextTone.Secondary,
                        )
                    }
                }
            }
        }
    }
}
