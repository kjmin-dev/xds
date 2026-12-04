package acme.ui

import acme.tokens.Border
import acme.tokens.Colors
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
internal fun BadgesSection(colors: Colors) {
    Section("Badges") {
        Samples {
            // The overlay tone is for pictures: it is shown on blocks below.
            for (tone in BadgeTone.entries - BadgeTone.Overlay) Badge(tone.name.lowercase(), tone = tone)
        }
        Samples {
            Badge("Online", tone = BadgeTone.Success, dot = true)
            Badge("Connecting", tone = BadgeTone.Warning, dot = true)
            Badge("Offline", tone = BadgeTone.Danger, dot = true)
        }
        Samples {
            Badge("New", tone = BadgeTone.Accent, icon = IconName.Sparkles)
            Badge("Verified", tone = BadgeTone.Success, icon = IconName.Check)
            Badge("Live", tone = BadgeTone.Danger, dot = true, icon = IconName.Radio)
            Badge("Draft", icon = IconName.Pencil)
        }
        Samples {
            // One of the two is dark and the other light in either mode, as pictures are.
            for (block in listOf(colors.backgroundInverse, colors.backgroundSurface)) {
                val shape = RoundedCornerShape(Radius.md)
                Box(
                    modifier = Modifier
                        .size(width = 144.dp, height = 81.dp)
                        .background(block, shape)
                        .border(Border.widthThin, colors.borderDefault, shape)
                        .padding(Space.s2),
                    contentAlignment = Alignment.BottomEnd,
                ) {
                    Badge("12:04", tone = BadgeTone.Overlay, icon = IconName.Play)
                }
            }
        }
        // Wider apart than other samples: the badges hang over the corner of what they count.
        Samples(gap = Space.s6) {
            CountBadge(3)
            CountBadge(120)
            CountBadge(3, label = "3 unread notifications") { Icon(IconName.Bell, size = IconSize.Lg) }
            CountBadge(120, label = "More than 99 unread messages") { Icon(IconName.Mail, size = IconSize.Lg) }
            CountBadge(7, label = "7 messages from Kim Minjun") { Avatar("Kim Minjun", size = AvatarSize.Lg) }
            CountBadge(2, label = "2 items in the cart") {
                Button("Cart", onClick = {}, iconStart = IconName.ShoppingCart)
            }
            // Nothing to count, so no badge.
            CountBadge(0) { Icon(IconName.Bell, size = IconSize.Lg) }
        }
    }
}
