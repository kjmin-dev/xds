package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment

@Composable
private fun textRoles() = listOf(
    "display" to Typography.display,
    "title" to Typography.title,
    "heading" to Typography.heading,
    "body" to Typography.body,
    "body-strong" to Typography.bodyStrong,
    "label" to Typography.label,
    "detail" to Typography.detail,
    "footnote" to Typography.footnote,
)

@Composable
internal fun TypographySection() {
    Section("Typography") {
        for ((name, style) in textRoles()) {
            Text("$name · 다람쥐 헌 쳇바퀴 Quick fox 123", style = style)
        }
        // After the type roles, since a link takes the type of the text around it.
        var followed by remember { mutableStateOf("Nothing followed yet.") }
        Samples(gap = Space.s4) {
            Link("Go to the buttons", onClick = { followed = "Followed the link." })
            Link("example.com", href = "https://example.com", external = true)
            Link("Not available yet", onClick = {}, enabled = false)
        }
        // A link cannot sit inside a run of Compose text, so the sentence is laid out as a row of
        // its pieces, which wraps between them and not inside them.
        FlowRow(itemVerticalAlignment = Alignment.CenterVertically) {
            Text("By signing up you agree to the ")
            Link("terms of service", onClick = { followed = "Opened the terms." })
            Text(" and the ")
            Link("privacy policy", href = "https://example.com/privacy", external = true)
            Text(".")
        }
        Text(followed, style = Typography.detail, tone = TextTone.Secondary)
    }
}
