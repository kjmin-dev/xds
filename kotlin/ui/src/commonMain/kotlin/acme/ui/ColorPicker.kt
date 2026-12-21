package acme.ui

import acme.tokens.Border
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.key.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.LayoutDirection

private fun PickerHsv.color() =
    Color.hsv(
        h.toFloat().coerceIn(0f, 360f),
        s.toFloat().coerceIn(0f, 1f),
        v.toFloat().coerceIn(0f, 1f),
    )

@Composable
private fun ColorArea(
    model: PickerHsv,
    hue: Boolean,
    label: String,
    change: (PickerHsv, Boolean) -> Unit,
) {
    val current by rememberUpdatedState(model)
    val update by rememberUpdatedState(change)
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val radius = Space.s2
    val light = LocalColors.current.colorPickerThumbLight
    val dark = LocalColors.current.colorPickerThumbDark
    val thin = Border.widthThin
    val size = LocalSizes.current
    val density = LocalDensity.current
    val hueColor = remember(model.h) { PickerHsv(model.h, 1.0, 1.0).color() }
    val horizontalBrush = remember(hue, rtl, if (hue) Color.Unspecified else hueColor) {
        val colors =
            if (hue) (0..6).map { PickerHsv(it * 60.0, 1.0, 1.0).color() }
            else listOf(Color.White, hueColor)
        Brush.horizontalGradient(if (rtl) colors.reversed() else colors)
    }
    val verticalBrush = remember {
        Brush.verticalGradient(listOf(Color.Transparent, Color.Black))
    }
    val radiusPx = with(density) { radius.toPx() }
    val linePx = with(density) { thin.toPx() }
    val thumbStroke = remember(linePx) { Stroke(linePx) }
    Canvas(
        Modifier.fillMaxWidth()
            .height(if (hue) size.targetMin else Space.s12 * 3)
            .semantics {
                desktopAccessibleDescription(label, state = current.hex())
                stateDescription = current.hex()
                progressBarRangeInfo =
                    ProgressBarRangeInfo(
                        (if (hue) current.h / 360 else current.s).toFloat(),
                        0f..1f,
                    )
                setProgress {
                    update(
                        if (hue) current.copy(h = it.coerceIn(0f, 1f) * 360.0)
                        else current.copy(s = it.coerceIn(0f, 1f).toDouble()),
                        true,
                    )
                    true
                }
            }
            .onPreviewKeyEvent { e ->
                if (
                    e.type != KeyEventType.KeyDown ||
                        e.isCtrlPressed ||
                        e.isAltPressed ||
                        e.isMetaPressed
                )
                    return@onPreviewKeyEvent false
                val step = if (e.isShiftPressed) 0.1 else 0.01
                val x =
                    when (e.key) {
                        Key.DirectionRight -> if (rtl) -step else step
                        Key.DirectionLeft -> if (rtl) step else -step
                        else -> 0.0
                    }
                val y =
                    when (e.key) {
                        Key.DirectionUp -> step
                        Key.DirectionDown -> -step
                        else -> 0.0
                    }
                if (x == 0.0 && y == 0.0) return@onPreviewKeyEvent false
                update(
                    if (hue) current.copy(h = (current.h + (x + y) * 100).coerceIn(0.0, 360.0))
                    else
                        current.copy(
                            s = (current.s + x).coerceIn(0.0, 1.0),
                            v = (current.v + y).coerceIn(0.0, 1.0),
                        ),
                    true,
                )
                true
            }
            .focusable()
            .pointerInput(hue, rtl) {
                awaitEachGesture {
                    val down = awaitFirstDown()
                    down.consume()
                    fun at(pos: Offset): PickerHsv {
                        val x =
                            (pos.x / this@pointerInput.size.width.coerceAtLeast(1))
                                .coerceIn(0f, 1f)
                                .toDouble()
                        val logical = if (rtl) 1 - x else x
                        return if (hue) current.copy(h = logical * 360)
                        else
                            current.copy(
                                s = logical,
                                v =
                                    (1 - pos.y / this@pointerInput.size.height.coerceAtLeast(1))
                                        .coerceIn(0f, 1f)
                                        .toDouble(),
                            )
                    }
                    update(at(down.position), false)
                    do {
                        val event = awaitPointerEvent()
                        val point = event.changes.firstOrNull { it.id == down.id } ?: break
                        point.consume()
                        update(at(point.position), !point.pressed)
                    } while (point.pressed)
                }
            }
    ) {
        drawRect(horizontalBrush)
        if (!hue) drawRect(verticalBrush)
        val x = (if (hue) model.h / 360 else model.s).toFloat()
        val center =
            Offset(
                (if (rtl) 1 - x else x) * this.size.width,
                (if (hue) 0.5f else (1 - model.v).toFloat()) * this.size.height,
            )
        drawCircle(if (hue) hueColor else model.color(), radiusPx, center)
        // Two lines, as on the web: whatever color is under the thumb, one of them stands out.
        drawCircle(light, radiusPx - linePx / 2, center, style = thumbStroke)
        drawCircle(dark, radiusPx + linePx / 2, center, style = thumbStroke)
    }
}

/**
 * The field a color is typed into. [onLeave] is called when the focus leaves it, which Done
 * brings about.
 */
@Composable
private fun HexField(text: String, label: String, onChange: (String) -> Unit, onLeave: () -> Unit) {
    val colors = LocalColors.current
    // Read here, inside the popover or the sheet: the one around the picker is the window's,
    // which has no focus to clear while they are open.
    val focus = LocalFocusManager.current
    BasicTextField(
        text,
        onChange,
        Modifier.fillMaxWidth()
            .border(Border.widthThin, colors.colorPickerBorder, RoundedCornerShape(Radius.sm))
            .onFocusChanged { if (!it.isFocused) onLeave() }
            .semantics { contentDescription = label }
            .padding(Space.s2),
        singleLine = true,
        textStyle = Typography.body.resolved(colors.colorPickerText).mono(),
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
        keyboardActions = KeyboardActions(onDone = { focus.clearFocus() }),
    )
}

@Composable
fun ColorPicker(
    label: String,
    value: String? = null,
    modifier: Modifier = Modifier,
    swatches: List<String> = emptyList(),
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    onValueChange: (String) -> Unit = {},
    onCommit: (String) -> Unit = {},
) {
    var own by remember { mutableStateOf(PickerHsv.from(value.orEmpty())) }
    val supplied = value?.let { normalizedHex(it) ?: "#000000" }
    val model = if (supplied != null && own.hex() != supplied) PickerHsv.from(supplied) else own
    val hex = model.hex()
    var open by remember { mutableStateOf(false) }
    // What has been typed into the field and not taken yet. Without it the field shows the color.
    var typed by remember(hex, open) { mutableStateOf<String?>(null) }
    val c = LocalColors.current
    val labels = LocalLabels.current
    val size = LocalSizes.current
    fun update(next: PickerHsv, end: Boolean) {
        val color = next.hex()
        own = next
        if (color != hex) onValueChange(color)
        if (end) onCommit(color)
    }
    fun finish() {
        // Given up before it is taken: closing ends the typing and then takes the focus from the
        // field, which ends it again with what this composition knew.
        val text = typed ?: return
        typed = null
        val normalized = normalizedHex(text)
        if (normalized != null && normalized != hex) update(PickerHsv.from(normalized), true)
    }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(Space.s1)) {
        Text(label, style = Typography.label)
        Popover(
            title = label,
            open = open && enabled,
            onOpenChange = {
                if (!it) finish()
                open = it
            },
            trigger = { show ->
                Row(
                    Modifier.clickable(enabled = enabled, role = Role.Button) { show() }
                        .heightIn(min = size.targetMin)
                        .semantics {
                            desktopAccessibleDescription(label, state = hex, error = error)
                            stateDescription = hex
                        },
                    horizontalArrangement = Arrangement.spacedBy(Space.s2),
                    verticalAlignment = androidx.compose.ui.Alignment.CenterVertically,
                ) {
                    Box(
                        Modifier.size(size.iconLg)
                            .background(model.color())
                            .border(Border.widthThin, c.colorPickerBorder)
                    )
                    Text(hex)
                }
            },
        ) {
            ColorArea(model, false, labels.colorArea, ::update)
            ColorArea(model, true, labels.hue, ::update)
            FlowRow {
                swatches.mapNotNull(::normalizedHex).distinct().forEach { swatch ->
                    Box(
                        Modifier.size(size.targetMin)
                            .clickable(role = Role.Button) { update(PickerHsv.from(swatch), true) }
                            .semantics {
                                contentDescription = swatch
                                selected = swatch == hex
                            },
                        contentAlignment = androidx.compose.ui.Alignment.Center,
                    ) {
                        Box(
                            Modifier.size(size.iconLg)
                                .background(PickerHsv.from(swatch).color())
                                .border(Border.widthThin, c.colorPickerBorder)
                        )
                    }
                }
            }
            Text(labels.hexColor, style = Typography.label)
            HexField(typed ?: hex, labels.hexColor, onChange = { typed = it }, onLeave = ::finish)
        }
        (error ?: description)?.let {
            BasicText(
                it,
                style =
                    Typography.detail.resolved(
                        if (error != null) c.colorPickerError else c.colorPickerText
                    ),
            )
        }
    }
}
