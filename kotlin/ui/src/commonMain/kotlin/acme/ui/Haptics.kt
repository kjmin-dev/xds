package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalHapticFeedback

/** Semantic haptic feedback kinds for touch interactions. */
enum class AcmeHaptic {
    Selection,
    ImpactLight,
    NotificationSuccess,
}

/** Triggers a semantic haptic cue using Compose's [HapticFeedback] handle. */
fun performAcmeHaptic(haptic: HapticFeedback, kind: AcmeHaptic) {
    val type = when (kind) {
        AcmeHaptic.Selection -> HapticFeedbackType.TextHandleMove
        AcmeHaptic.ImpactLight -> HapticFeedbackType.TextHandleMove
        AcmeHaptic.NotificationSuccess -> HapticFeedbackType.LongPress
    }
    haptic.performHapticFeedback(type)
}

/** Convenience composable helper returning a callback that fires [performAcmeHaptic]. */
@Composable
fun rememberAcmeHaptic(): (AcmeHaptic) -> Unit {
    val haptic = LocalHapticFeedback.current
    return { kind -> performAcmeHaptic(haptic, kind) }
}
