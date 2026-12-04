package acme.ui

import acme.tokens.IconName
import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

// Plain text in a body takes the body's look; the second body holds a control as well.
private val Questions = listOf(
    AccordionItem("tokens", "Where do the colors come from?") {
        Text("From the design tokens. Every component reads them, so a change to a token changes every client at once.")
    },
    AccordionItem("themes", "Can I change the accent color?", description = "Themes and ramps") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
            Text("Make a theme with a new hue. Its ramps are generated, and the contrast of every pairing is checked on build.")
            Button("Make a theme", onClick = {}, size = ControlSize.Sm, iconStart = IconName.Palette)
        }
    },
    AccordionItem("fonts", "Why does the text look different on each platform?") {
        Text("The font files are not bundled, so each platform draws text in its own default font.")
    },
)

@Composable
internal fun AccordionSection() {
    Section("Accordion") {
        // One open at a time.
        var single by remember { mutableStateOf(setOf("tokens")) }
        Accordion(Questions, single, { single = it })
        // Several open at once.
        var several by remember { mutableStateOf(setOf("tokens", "themes")) }
        Accordion(Questions, several, { several = it }, multiple = true)
    }
}
