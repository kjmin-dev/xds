package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** One coachmark step in a [Tour]. */
@Immutable
data class TourStep(
    val id: String,
    val title: String,
    val description: String,
)

/**
 * Step-by-step coachmark walkthrough card guiding users through features with skip,
 * previous, next, and finish controls.
 */
@Composable
fun Tour(
    open: Boolean,
    steps: List<TourStep>,
    modifier: Modifier = Modifier,
    currentStep: Int = 0,
    skipLabel: String? = null,
    previousLabel: String? = null,
    nextLabel: String? = null,
    finishLabel: String? = null,
    onStepChange: ((Int) -> Unit)? = null,
    onOpenChange: ((Boolean) -> Unit)? = null,
    onComplete: (() -> Unit)? = null,
) {
    if (!open || steps.isEmpty()) return
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val haptic = LocalHapticFeedback.current
    val safeStep = currentStep.coerceIn(0, steps.lastIndex)
    val step = steps[safeStep]
    val isFirst = safeStep == 0
    val isLast = safeStep == steps.lastIndex
    val shape = RoundedCornerShape(Radius.lg)

    val skipText = skipLabel ?: labels.skip
    val prevText = previousLabel ?: labels.back
    val nextText = nextLabel ?: labels.nextPage
    val finishText = finishLabel ?: labels.finish

    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(4.dp, shape)
            .clip(shape)
            .background(colors.tourBackground)
            .border(Border.widthThin, colors.tourBorder, shape)
            .padding(Space.s4)
            .semantics { contentDescription = "${step.title} (${safeStep + 1} / ${steps.size})" },
        verticalArrangement = Arrangement.spacedBy(Space.s3),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            BasicText(step.title, style = Typography.title.copy(color = colors.tourText))
            Text("${safeStep + 1} / ${steps.size}", style = Typography.footnote, tone = TextTone.Secondary)
        }

        BasicText(step.description, style = Typography.body.copy(color = colors.tourText))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Button(
                label = skipText,
                onClick = { onOpenChange?.invoke(false) },
                variant = ButtonVariant.Ghost,
                size = ControlSize.Sm,
            )
            Spacer(modifier = Modifier.weight(1f))
            if (!isFirst) {
                Button(
                    label = prevText,
                    onClick = {
                        performAcmeHaptic(haptic, AcmeHaptic.Selection)
                        onStepChange?.invoke((safeStep - 1).coerceAtLeast(0))
                    },
                    variant = ButtonVariant.Secondary,
                    size = ControlSize.Sm,
                )
            }
            if (isLast) {
                Button(
                    label = finishText,
                    onClick = {
                        performAcmeHaptic(haptic, AcmeHaptic.NotificationSuccess)
                        onComplete?.invoke()
                        onOpenChange?.invoke(false)
                    },
                    variant = ButtonVariant.Primary,
                    size = ControlSize.Sm,
                )
            } else {
                Button(
                    label = nextText,
                    onClick = {
                        performAcmeHaptic(haptic, AcmeHaptic.Selection)
                        onStepChange?.invoke((safeStep + 1).coerceAtMost(steps.lastIndex))
                    },
                    variant = ButtonVariant.Primary,
                    size = ControlSize.Sm,
                )
            }
        }
    }
}
