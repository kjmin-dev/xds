package acme.ui

import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle

private const val ExternalIcon = "external"

// Keeps the icon on the line of the label's last word. It stands for the icon in the text a
// screen reader reads, and a word joiner is read as nothing.
private const val WordJoiner = "⁠"

/**
 * Text that takes the person somewhere: another view of the app, a page or a site. Always
 * underlined, so it does not depend on color. It takes the type role of the text around it
 * ([LocalTextStyle]): body text, unless the component it is in sets another.
 *
 * The text is a link in an [androidx.compose.ui.text.AnnotatedString], so that accessibility
 * services announce it as a link.
 *
 * @param href The address the link opens, through [LocalUriHandler]: the system's browser.
 * @param onClick Called when the link is pressed, before [href] is opened.
 * @param external Draws the external-link icon after the text, for an address outside the app.
 * @param enabled A disabled link is plain text in the disabled color and cannot be pressed.
 */
@Composable
fun Link(
    label: String,
    modifier: Modifier = Modifier,
    href: String? = null,
    onClick: (() -> Unit)? = null,
    external: Boolean = false,
    enabled: Boolean = true,
) {
    val colors = LocalColors.current
    val style = LocalTextStyle.current
    val uriHandler = LocalUriHandler.current
    val press by rememberUpdatedState(onClick)
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    val pressed by interactions.collectIsPressedAsState()
    val color = when {
        !enabled -> colors.linkDisabledText
        pressed -> colors.linkTextPressed
        hovered -> colors.linkTextHover
        else -> colors.linkText
    }

    val text = remember(label, href, external, enabled, uriHandler) {
        buildAnnotatedString {
            val link = when {
                !enabled -> null
                // A URL annotation, not a clickable one, so that the address reaches
                // accessibility services. Given a listener, it leaves the opening to it.
                href != null -> LinkAnnotation.Url(href) {
                    press?.invoke()
                    uriHandler.openUri(href)
                }
                else -> LinkAnnotation.Clickable(label) { press?.invoke() }
            }
            val content: () -> Unit = {
                // Only under the words: an underline under the icon would read as part of it.
                withStyle(SpanStyle(textDecoration = TextDecoration.Underline)) { append(label) }
                // Inside the link, so that the icon is pressed with the text.
                if (external) appendInlineContent(ExternalIcon, WordJoiner)
            }
            if (link != null) withLink(link) { content() } else content()
        }
    }

    val sizes = LocalSizes.current
    val density = LocalDensity.current
    val fontSize = with(density) { (if (style.fontSize.isSp) style.fontSize else Typography.body.fontSize).toDp() }
    // The largest icon that is no taller than the letters it follows, as on the other clients,
    // so it reads as part of the text in whatever type role the link is in.
    val (iconSize, iconSide) = when {
        fontSize >= sizes.iconMd -> IconSize.Md to sizes.iconMd
        fontSize >= sizes.iconSm -> IconSize.Sm to sizes.iconSm
        else -> IconSize.Xs to sizes.iconXs
    }
    val gap = Space.s1
    val inline = if (external) {
        mapOf(
            ExternalIcon to InlineTextContent(
                with(density) {
                    Placeholder(
                        width = (iconSide + gap).toSp(),
                        height = iconSide.toSp(),
                        placeholderVerticalAlign = PlaceholderVerticalAlign.TextCenter,
                    )
                },
            ) {
                Icon(IconName.ExternalLink, Modifier.padding(start = gap), size = iconSize, color = color)
            },
        )
    } else {
        emptyMap()
    }

    Box(
        modifier
            // The link inside the text is what takes focus: the ring is drawn around the whole
            // of it, the icon too, as the focus ring of any control is. `includeChildren` follows
            // the child focus box Compose creates for the LinkAnnotation.
            .focusRing(RoundedCornerShape(Radius.sm), includeChildren = true)
            .then(
                if (enabled) {
                    // The link the text holds reports no hover or press of its own, and the icon
                    // must change color with the words, so both are noted here, on the way to it.
                    Modifier.hoverable(interactions).notePresses(interactions)
                } else {
                    Modifier.semantics(mergeDescendants = true) { disabled() }
                },
            ),
    ) {
        BasicText(text = text, style = style.resolved(color), inlineContent = inline)
    }
}

/**
 * Reports to [interactions] the presses that reach a child that keeps them to itself, without
 * taking them from it: they are watched on the way down, before the child sees them.
 */
private fun Modifier.notePresses(interactions: MutableInteractionSource): Modifier = pointerInput(interactions) {
    awaitEachGesture {
        val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
        val press = PressInteraction.Press(down.position)
        interactions.tryEmit(press)
        val up = waitForUpOrCancellation(PointerEventPass.Initial)
        interactions.tryEmit(if (up != null) PressInteraction.Release(press) else PressInteraction.Cancel(press))
    }
}
