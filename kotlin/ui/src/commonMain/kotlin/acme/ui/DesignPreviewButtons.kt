package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun ButtonsSection(extraVariants: List<CustomButtonVariant> = emptyList()) {
    Section("Buttons") {
        for (variant in ButtonVariant.entries) {
            Samples {
                for (size in ControlSize.entries) {
                    Button("Save", onClick = {}, variant = variant, size = size)
                }
                Button("Off", onClick = {}, variant = variant, enabled = false)
                Button("Saving", onClick = {}, variant = variant, loading = true)
            }
        }
        for (variant in extraVariants) {
            Samples {
                for (size in ControlSize.entries) {
                    Button("Save", onClick = {}, variant = variant, size = size)
                }
                Button("Off", onClick = {}, variant = variant, enabled = false)
                Button("Saving", onClick = {}, variant = variant, loading = true)
            }
        }
        Button("Full width", onClick = {}, variant = ButtonVariant.Primary, fullWidth = true)

        Samples {
            Button("Add", onClick = {}, variant = ButtonVariant.Primary, iconStart = IconName.Plus)
            Button("Next", onClick = {}, iconEnd = IconName.ArrowRight)
            Button("Share", onClick = {}, variant = ButtonVariant.Ghost, size = ControlSize.Sm, iconStart = IconName.Share2)
            Button("Download", onClick = {}, size = ControlSize.Lg, iconStart = IconName.Download)
            // The spinner stands where the icon was, so this one is as wide as when it is idle.
            Button("Download", onClick = {}, size = ControlSize.Lg, iconStart = IconName.Download, loading = true)
        }

        var liked by remember { mutableStateOf(true) }
        var saved by remember { mutableStateOf(true) }
        // Each toggle next to one that is off, for the difference.
        Samples {
            Button("Like", { liked = !liked }, iconStart = IconName.Heart, selected = liked)
            Button("Like", onClick = {}, iconStart = IconName.Heart, selected = false)
            Button("Saved", { saved = !saved }, variant = ButtonVariant.Ghost, iconStart = IconName.Bookmark, selected = saved)
            Button("Save", onClick = {}, variant = ButtonVariant.Ghost, iconStart = IconName.Bookmark, selected = false)
        }
        Samples {
            // A primary button reports the state and keeps its look; a disabled one looks disabled.
            Button("Following", onClick = {}, variant = ButtonVariant.Primary, iconStart = IconName.UserCheck, selected = true)
            Button("Like", onClick = {}, enabled = false, iconStart = IconName.Heart, selected = true)
        }

        // The same variants and sizes, holding only an icon.
        for (variant in ButtonVariant.entries) {
            Samples {
                for (size in ControlSize.entries) {
                    IconButton(IconName.Pencil, "Edit, ${size.name.lowercase()}", onClick = {}, variant = variant, size = size)
                }
                IconButton(IconName.Pencil, "Edit, disabled", onClick = {}, variant = variant, enabled = false)
                IconButton(IconName.Pencil, "Saving", onClick = {}, variant = variant, loading = true)
            }
        }
        for (variant in extraVariants) {
            Samples {
                for (size in ControlSize.entries) {
                    IconButton(IconName.Pencil, "${variant.name}, ${size.name.lowercase()}", onClick = {}, variant = variant, size = size)
                }
                IconButton(IconName.Pencil, "${variant.name}, disabled", onClick = {}, variant = variant, enabled = false)
                IconButton(IconName.Pencil, "${variant.name}, saving", onClick = {}, variant = variant, loading = true)
            }
        }
        var muted by remember { mutableStateOf(true) }
        var starred by remember { mutableStateOf(true) }
        // Each toggle next to one that is off, as above.
        Samples {
            // Icons of closed shapes, which a selected icon button fills.
            IconButton(IconName.Bell, "Mute notifications", { muted = !muted }, selected = muted)
            IconButton(IconName.Bell, "Mute notifications", onClick = {}, selected = false)
            IconButton(IconName.Star, "Star", { starred = !starred }, variant = ButtonVariant.Secondary, selected = starred)
            IconButton(IconName.Star, "Star", onClick = {}, variant = ButtonVariant.Secondary, selected = false)
            IconButton(IconName.Bookmark, "Saved", onClick = {}, enabled = false, selected = true)
        }
    }
}
