package acme.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun BannersSection() {
    Section("Banners") {
        for (tone in BannerTone.entries) {
            Banner("Your changes are saved on this device.", tone = tone, title = tone.name.lowercase())
        }

        var dismissed by remember { mutableStateOf(false) }
        if (dismissed) {
            Button("Show the banner again", onClick = { dismissed = false })
        } else {
            Banner(
                message = "Restart the app to finish installing it.",
                title = "A new version is ready",
                action = BannerAction("Restart now") {},
                onDismiss = { dismissed = true },
            )
        }
        Banner(
            message = "The report could not be sent. Check the connection and try again.",
            tone = BannerTone.Danger,
            action = BannerAction("Try again") {},
        )
        Banner("Your changes are saved.", tone = BannerTone.Success, onDismiss = {}, dismissLabel = "Close")
    }
}
