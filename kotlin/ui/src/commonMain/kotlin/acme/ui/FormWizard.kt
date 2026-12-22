package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics

/** One step in a [FormWizard]. */
@Immutable
data class FormWizardStep(
    val id: String,
    val title: String,
    val description: String? = null,
    /** Whether the step can be left empty, which the wizard says beside it. */
    val optional: Boolean = false,
)

/**
 * Multi-step form container pairing step indicators with validation gating,
 * previous/next/complete actions, and optional summary state.
 */
@Composable
fun FormWizard(
    label: String,
    steps: List<FormWizardStep>,
    currentStep: Int,
    modifier: Modifier = Modifier,
    canAdvance: Boolean = true,
    previousLabel: String? = null,
    nextLabel: String? = null,
    completeLabel: String? = null,
    summary: String? = null,
    onStepChange: ((Int) -> Unit)? = null,
    onComplete: (() -> Unit)? = null,
    content: (@Composable () -> Unit)? = null,
) {
    val colors = LocalColors.current
    val labels = LocalLabels.current
    val haptic = LocalHapticFeedback.current
    val safeStep = if (steps.isEmpty()) 0 else currentStep.coerceIn(0, steps.lastIndex)
    val isFirst = safeStep <= 0
    val isLast = steps.isEmpty() || safeStep >= steps.lastIndex
    val prevText = previousLabel ?: labels.back
    val nextText = nextLabel ?: labels.next
    val finishText = completeLabel ?: labels.complete
    val shape = RoundedCornerShape(Radius.lg)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.backgroundSurface)
            .border(Border.widthThin, colors.borderDefault, shape)
            .padding(Space.s4)
            .semantics { contentDescription = label },
        verticalArrangement = Arrangement.spacedBy(Space.s4),
    ) {
        if (steps.isNotEmpty()) {
            val progress = formatStepProgressLabel(labels.stepProgress, safeStep + 1, steps.size)
            Text(
                progress,
                // Announced with each step, without interrupting what is being read.
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
                style = Typography.footnote,
                tone = TextTone.Secondary,
            )
            Steps(
                label = progress,
                steps = steps.mapIndexed { idx, step ->
                    StepItem(
                        value = step.id,
                        label = step.title,
                        description = listOfNotNull(step.description, labels.optional.takeIf { step.optional })
                            .joinToString(" · ")
                            .ifEmpty { null },
                        completed = idx < safeStep,
                    )
                },
                value = steps[safeStep].id,
                layout = StepsLayout.Horizontal,
            )
        }

        if (summary != null) {
            Text(summary, style = Typography.body, tone = TextTone.Secondary)
        }

        if (content != null) {
            Box(modifier = Modifier.fillMaxWidth()) {
                content()
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (!isFirst) {
                Button(
                    label = prevText,
                    onClick = {
                        performAcmeHaptic(haptic, AcmeHaptic.Selection)
                        onStepChange?.invoke((safeStep - 1).coerceAtLeast(0))
                    },
                    variant = ButtonVariant.Secondary,
                    size = ControlSize.Md,
                )
            }
            Spacer(modifier = Modifier.weight(1f))
            if (isLast) {
                Button(
                    label = finishText,
                    onClick = {
                        performAcmeHaptic(haptic, AcmeHaptic.NotificationSuccess)
                        onComplete?.invoke()
                    },
                    enabled = canAdvance,
                    variant = ButtonVariant.Primary,
                    size = ControlSize.Md,
                )
            } else {
                Button(
                    label = nextText,
                    onClick = {
                        performAcmeHaptic(haptic, AcmeHaptic.Selection)
                        onStepChange?.invoke((safeStep + 1).coerceAtMost(steps.lastIndex))
                    },
                    enabled = canAdvance,
                    variant = ButtonVariant.Primary,
                    size = ControlSize.Md,
                )
            }
        }
    }
}
