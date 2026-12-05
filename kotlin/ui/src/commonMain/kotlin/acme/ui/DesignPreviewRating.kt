package acme.ui

import androidx.compose.runtime.Composable

@Composable
internal fun RatingSection() {
    Section("Rating") {
        Rating("Review", allowHalf = true)
        Rating("Average", value = 3.5f, allowHalf = true, readOnly = true, size = ControlSize.Sm)
        Rating("Unavailable", value = 2f, enabled = false, size = ControlSize.Lg)
    }
}
