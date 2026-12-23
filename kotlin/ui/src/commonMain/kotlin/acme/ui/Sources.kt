package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Motion
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.window.Popup
import kotlinx.coroutines.delay

enum class SourcesVariant { Inline, List }

@Immutable
data class SourceItem(
    val id: String,
    val title: String,
    val url: String? = null,
    val domain: String? = null,
    val snippet: String? = null,
)

/**
 * The sources an answer cites, as inline citations or as a list.
 *
 * With a pointer, resting on an inline citation or reaching it with the keyboard shows its title
 * and snippet beside it, and Escape hides them. On touch a long press opens them in a sheet, as
 * the citation's own action does for a screen reader.
 *
 * @param onSelect Called with the id of the source the person presses. Without it a press on an
 *   inline citation shows the source too.
 */
@Composable
fun Sources(
    label: String,
    items: List<SourceItem>,
    modifier: Modifier = Modifier,
    variant: SourcesVariant = LocalComponentDefaults.current.sources.variant ?: SourcesVariant.Inline,
    onSelect: ((String) -> Unit)? = null,
) {
    val colors = LocalColors.current
    val resolvedLabel = label.ifBlank { LocalLabels.current.sources }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .semantics { contentDescription = resolvedLabel },
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        BasicText(
            text = resolvedLabel,
            style = Typography.label.copy(color = colors.textSecondary),
        )
        if (variant == SourcesVariant.Inline) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
                verticalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                items.forEachIndexed { index, item ->
                    key(item.id) { Citation(index + 1, item, onSelect) }
                }
            }
        } else {
            val shape = RoundedCornerShape(Radius.md)
            Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                items.forEachIndexed { index, item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .focusRing(shape)
                            .clip(shape)
                            .background(colors.backgroundSurface)
                            .border(Border.widthThin, colors.borderDefault, shape)
                            .then(
                                if (onSelect != null) {
                                    Modifier.clickable(role = Role.Button) { onSelect(item.id) }
                                } else {
                                    // One source is one thing to a screen reader.
                                    Modifier.semantics(mergeDescendants = true) {}
                                },
                            )
                            .padding(Space.s3),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(Space.s2),
                    ) {
                        Badge(label = "${index + 1}", tone = BadgeTone.Neutral)
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(Space.s1),
                        ) {
                            BasicText(
                                text = item.title,
                                style = Typography.bodyStrong.copy(color = colors.textPrimary),
                            )
                            val host = item.domain?.takeIf { it.isNotBlank() } ?: item.url
                            if (!host.isNullOrBlank()) {
                                BasicText(
                                    text = host,
                                    style = Typography.footnote.copy(color = colors.textSecondary),
                                )
                            }
                            if (!item.snippet.isNullOrBlank()) {
                                BasicText(
                                    text = item.snippet,
                                    style = Typography.detail.copy(color = colors.textSecondary),
                                )
                            }
                        }
                        if (onSelect != null) {
                            Icon(
                                name = IconName.ExternalLink,
                                size = IconSize.Sm,
                                color = colors.textSecondary,
                            )
                        }
                    }
                }
            }
        }
    }
}

private val SourceItem.host: String? get() = domain?.takeIf { it.isNotBlank() } ?: url?.takeIf { it.isNotBlank() }

@Composable
private fun Citation(number: Int, item: SourceItem, onSelect: ((String) -> Unit)?) {
    val pointer = LocalInput.current == Input.Pointer
    val preview = LocalLabels.current.preview
    val haptics = LocalHapticFeedback.current
    var open by remember { mutableStateOf(false) }

    // The pointer may go from the citation to the preview, to read or select what is in it.
    val chipHover = remember { MutableInteractionSource() }
    val cardHover = remember { MutableInteractionSource() }
    val overChip by chipHover.collectIsHoveredAsState()
    val overCard by cardHover.collectIsHoveredAsState()
    var focused by remember { mutableStateOf(false) }
    if (pointer) {
        val wanted = overChip || overCard || focused
        val motion = Motion
        LaunchedEffect(wanted) {
            if (wanted == open) return@LaunchedEffect
            // Passing over a line of citations opens none, and the way over the gap closes none.
            if (!wanted) delay(motion.durationFast.toLong()) else if (!focused) delay(motion.durationTooltipDelay.toLong())
            open = wanted
        }
    }

    Box {
        Chip(
            label = "[$number] ${item.domain?.takeIf { it.isNotBlank() } ?: item.title}",
            onClick = {
                if (onSelect != null) {
                    if (pointer) open = false
                    onSelect(item.id)
                } else {
                    open = true
                }
            },
            modifier = Modifier
                .hoverable(chipHover, enabled = pointer)
                .onFocusChanged { focused = it.isFocused }
                .onPreviewKeyEvent { event ->
                    val hides = pointer && open && event.type == KeyEventType.KeyDown && event.key == Key.Escape
                    if (hides) open = false
                    hides
                }
                .pointerInput(pointer) {
                    if (pointer) return@pointerInput
                    awaitEachGesture {
                        awaitFirstDown(requireUnconsumed = false)
                        if (!heldInPlace()) return@awaitEachGesture
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                        open = true
                        // The release is the end of the long press and not a press of the chip.
                        do {
                            val rest = awaitPointerEvent(PointerEventPass.Initial)
                            rest.changes.forEach { it.consume() }
                        } while (rest.changes.any { it.pressed })
                    }
                }
                .semantics {
                    contentDescription = listOfNotNull("$number", item.title, item.host).joinToString(", ")
                    customActions = listOf(CustomAccessibilityAction(preview) { open = true; true })
                },
            variant = ChipVariant.Standard,
        )
        if (pointer) {
            if (open) CitationCard(item, cardHover)
        } else {
            BottomSheet(open = open, onDismiss = { open = false }, title = item.title) {
                Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) { CitationDetails(item) }
            }
        }
    }
}

@Composable
private fun CitationCard(item: SourceItem, hover: MutableInteractionSource) {
    val colors = LocalColors.current
    val shape = RoundedCornerShape(Radius.lg)
    val gap = with(LocalDensity.current) { Space.s1.roundToPx() }
    Popup(remember(gap) { PopoverPosition(PopoverPlacement.Bottom, gap) }) {
        Column(
            modifier = Modifier
                .widthIn(max = Space.s12 * 6)
                .hoverable(hover)
                .shadow(Shadow.raised, shape)
                .background(colors.popoverBackground, shape)
                .border(Border.widthThin, colors.popoverBorder, shape)
                .semantics { liveRegion = LiveRegionMode.Polite }
                .padding(Space.s3),
            verticalArrangement = Arrangement.spacedBy(Space.s1),
        ) {
            BasicText(item.title, style = Typography.bodyStrong.resolved(colors.popoverTitle))
            CitationDetails(item)
        }
    }
}

@Composable
private fun CitationDetails(item: SourceItem) {
    val colors = LocalColors.current
    item.host?.let { BasicText(it, style = Typography.footnote.resolved(colors.textSecondary)) }
    item.snippet?.takeIf { it.isNotBlank() }?.let { BasicText(it, style = Typography.detail.resolved(colors.textPrimary)) }
}
