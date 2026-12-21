package acme.ui

import acme.tokens.Radius
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** Semantic status tone for a [TrackerSegment]. */
enum class TrackerTone {
    Success,
    Warning,
    Danger,
    Info,
    Empty,
}

/** Block height size of a [Tracker]. */
enum class TrackerSize {
    Sm,
    Md,
    Lg,
}

/** One interval block in a [Tracker]. */
@Immutable
data class TrackerSegment(
    val id: String,
    val tone: TrackerTone,
    val label: String? = null,
)

/**
 * Compact horizontal strip of status blocks showing uptime, health, or discrete interval states.
 *
 * @param label Accessible name describing the status tracker.
 * @param segments Ordered status blocks displayed left-to-right.
 * @param size Height size of the status blocks.
 */
@Composable
fun Tracker(
    label: String,
    segments: List<TrackerSegment>,
    modifier: Modifier = Modifier,
    size: TrackerSize = LocalComponentDefaults.current.tracker.size ?: TrackerSize.Md,
) {
    val colors = LocalColors.current
    val blockHeight = when (size) {
        TrackerSize.Sm -> 16.dp
        TrackerSize.Md -> 24.dp
        TrackerSize.Lg -> 32.dp
    }
    val shape = RoundedCornerShape(Radius.sm)

    Row(
        modifier = modifier
            .fillMaxWidth()
            .semantics { contentDescription = label },
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        for (segment in segments) {
            val blockColor = when (segment.tone) {
                TrackerTone.Success -> colors.trackerSuccess
                TrackerTone.Warning -> colors.trackerWarning
                TrackerTone.Danger -> colors.trackerDanger
                TrackerTone.Info -> colors.trackerInfo
                TrackerTone.Empty -> colors.trackerEmpty
            }
            val desc = segment.label ?: segment.tone.name.lowercase()
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(blockHeight)
                    .clip(shape)
                    .background(blockColor)
                    .semantics { contentDescription = desc },
            )
        }
    }
}
