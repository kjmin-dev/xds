package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Radius
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.dismiss
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties

/** The side of its trigger a [Popover] opens on, where there is room. */
enum class PopoverPlacement { Bottom, Top }

/**
 * Details or a short task that do not need the whole screen: a few lines of text, a short form,
 * an action or two. The app keeps whether it is open and changes it in [onOpenChange].
 *
 * With a pointer it is a surface beside the control that opens it, titled with [title] and with
 * a close button named by [closeLabel]; a press outside, Escape or the close button closes it.
 * On touch it is a [BottomSheet] titled with [title] instead, since a surface beside a control
 * leaves too little room for a finger and the keyboard hides it as soon as a field in it takes
 * the focus; there [placement] changes nothing, and [closeLabel] names the area outside the sheet
 * for a screen reader.
 *
 * @param trigger The control that opens it, a [Button] or an [IconButton], given the function
 *   that opens it. Such a button also tells a screen reader whether it is open.
 */
@Composable
fun Popover(
    title: String,
    open: Boolean,
    onOpenChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    placement: PopoverPlacement = PopoverPlacement.Bottom,
    closeLabel: String = LocalLabels.current.close,
    trigger: @Composable (open: () -> Unit) -> Unit,
    content: @Composable ColumnScope.() -> Unit,
) {
    val close = { onOpenChange(false) }
    val outer = LocalLabels.current
    val triggerFocus = remember { FocusRequester() }
    var wasOpen by remember { mutableStateOf(open) }
    LaunchedEffect(open) {
        if (wasOpen && !open) runCatching { triggerFocus.requestFocus() }
        wasOpen = open
    }
    Box {
        CompositionLocalProvider(LocalMenuTrigger provides MenuTrigger(open, onOpenChange, triggerFocus)) {
            trigger { onOpenChange(true) }
        }
        // The form goes with the sizes, as a Menu's does.
        if (LocalInput.current == Input.Pointer) {
            if (open) PopoverSurface(title, placement, closeLabel, close, modifier, content)
        } else {
            // The sheet names the area outside it with `close`, which [closeLabel] stands for.
            val labels = LocalLabels.current.with(ComponentLabels(close = closeLabel))
            CompositionLocalProvider(LocalLabels provides labels) {
                BottomSheet(open = open, onDismiss = close, title = title, modifier = modifier) {
                    // What it holds keeps the labels of the place it opened from.
                    CompositionLocalProvider(LocalLabels provides outer) {
                        Column(verticalArrangement = Arrangement.spacedBy(Space.s3), content = content)
                    }
                }
            }
        }
    }
}

@Composable
private fun PopoverSurface(
    title: String,
    placement: PopoverPlacement,
    closeLabel: String,
    onClose: () -> Unit,
    modifier: Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalColors.current
    val gap = with(LocalDensity.current) { Space.s1.roundToPx() }
    val position = remember(placement, gap) { PopoverPosition(placement, gap) }
    val shape = RoundedCornerShape(Radius.lg)
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        withFrameNanos {}
        focus.requestFocus()
    }
    Popup(
        popupPositionProvider = position,
        onDismissRequest = onClose,
        // Focusable, so that the focus moves into it, Escape reaches it and a press outside
        // closes it.
        properties = PopupProperties(focusable = true),
    ) {
        Column(
            modifier
                // Six times `space.12`: room for a short form or a few lines of text.
                .width(Space.s12 * 6)
                .shadow(Shadow.raised, shape)
                .background(colors.popoverBackground, shape)
                .border(Border.widthThin, colors.popoverBorder, shape)
                .semantics {
                    desktopPaneTitle(title)
                    dismiss(label = closeLabel) { onClose(); true }
                }
                .focusRequester(focus)
                .focusable()
                // After what is in it: a field has the first word on Escape, for what an input method
                // composes in it, for its list or for the text it empties.
                .onKeyEvent { event ->
                    val closes = event.type == KeyEventType.KeyDown && event.key == Key.Escape
                    if (closes) onClose()
                    closes
                }
                .verticalScroll(rememberScrollState())
                .padding(Space.s4),
            verticalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            Row(
                // The close button's own room around its icon reaches into the padding, so its
                // icon lines up with the edge and the title with the body, as on the web.
                Modifier.fillMaxWidth().trimHeight(Space.s1),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Space.s2),
            ) {
                BasicText(
                    title,
                    Modifier.weight(1f).semantics { heading() },
                    style = Typography.heading.resolved(colors.popoverTitle),
                )
                IconButton(
                    icon = IconName.X,
                    label = closeLabel,
                    onClick = onClose,
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                    modifier = Modifier.offset(x = Space.s2),
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(Space.s3), content = content)
        }
    }
}

/** Takes [by] off the top and the bottom of what it is on, which still draws there. */
private fun Modifier.trimHeight(by: Dp): Modifier = layout { measurable, constraints ->
    val trim = by.roundToPx()
    val placeable = measurable.measure(constraints)
    layout(placeable.width, (placeable.height - 2 * trim).coerceAtLeast(0)) { placeable.place(0, -trim) }
}

/**
 * Lines a popover up with the start edge of its trigger, on the side [placement] asks for, and
 * on the other one when there is no room there.
 */
class PopoverPosition(private val placement: PopoverPlacement, private val gap: Int) :
    PopupPositionProvider {
    override fun calculatePosition(
        anchorBounds: IntRect,
        windowSize: IntSize,
        layoutDirection: LayoutDirection,
        popupContentSize: IntSize,
    ): IntOffset {
        val x = if (layoutDirection == LayoutDirection.Ltr) {
            anchorBounds.left
        } else {
            anchorBounds.right - popupContentSize.width
        }
        val below = anchorBounds.bottom + gap
        val above = anchorBounds.top - gap - popupContentSize.height
        val fitsBelow = below + popupContentSize.height <= windowSize.height
        val fitsAbove = above >= 0
        val y = when (placement) {
            PopoverPlacement.Bottom -> if (!fitsBelow && fitsAbove) above else below
            PopoverPlacement.Top -> if (!fitsAbove && fitsBelow) below else above
        }
        return IntOffset(
            x.coerceIn(0, (windowSize.width - popupContentSize.width).coerceAtLeast(0)),
            y.coerceIn(0, (windowSize.height - popupContentSize.height).coerceAtLeast(0)),
        )
    }
}
