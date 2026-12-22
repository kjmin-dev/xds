package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics

/**
 * Touch pull-to-refresh container coordinating refresh indicators with token colors.
 */
@Composable
fun PullToRefresh(
    refreshing: Boolean,
    onRefresh: () -> Unit,
    modifier: Modifier = Modifier,
    label: String? = null,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val haptic = LocalHapticFeedback.current
    val refreshLabel = label ?: labels.refresh
    var pullDistance by remember { mutableStateOf(0f) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .pointerInput(refreshing, onRefresh) {
                detectVerticalDragGestures(
                    onDragEnd = {
                        if (pullDistance >= 64f && !refreshing) {
                            performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                            onRefresh()
                        }
                        pullDistance = 0f
                    },
                    onDragCancel = { pullDistance = 0f },
                    onVerticalDrag = { _, dragAmount ->
                        if (dragAmount > 0f && !refreshing) {
                            pullDistance = (pullDistance + dragAmount).coerceAtMost(120f)
                        }
                    },
                )
            },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        if (refreshing || pullDistance > 16f) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(colors.backgroundSurface)
                    .padding(horizontal = Space.s3, vertical = Space.s2)
                    .semantics { contentDescription = refreshLabel },
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (refreshing) {
                    Spinner(size = SpinnerSize.Sm)
                }
                Text(
                    text = refreshLabel,
                    modifier = Modifier.padding(start = Space.s2),
                    style = Typography.footnote,
                    tone = TextTone.Secondary,
                )
            }
        } else {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        performAcmeHaptic(haptic, AcmeHaptic.ImpactLight)
                        onRefresh()
                    }
                    .semantics {
                        role = Role.Button
                        contentDescription = refreshLabel
                    },
            )
        }

        content()
    }
}
