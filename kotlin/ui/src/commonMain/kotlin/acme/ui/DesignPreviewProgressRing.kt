package acme.ui

import acme.tokens.Space
import androidx.compose.runtime.Composable

@Composable
internal fun ProgressRingSection() {
    Section("Progress ring") {
        Samples(gap = Space.s4) {
            ProgressRing(value = 0.25f, label = "Syncing", size = ProgressRingSize.Sm)
            ProgressRing(value = 0.65f, label = "Uploading", size = ProgressRingSize.Md)
            ProgressRing(value = 0.85f, label = "Exporting", size = ProgressRingSize.Lg)
        }
        Samples(gap = Space.s4) {
            ProgressRing(value = 0.4f, label = "Downloading", size = ProgressRingSize.Sm, showValue = true)
            ProgressRing(value = 0.72f, label = "Processing", size = ProgressRingSize.Md, showValue = true)
            ProgressRing(value = 1f, label = "Completed", size = ProgressRingSize.Lg, showValue = true)
        }
    }
}
