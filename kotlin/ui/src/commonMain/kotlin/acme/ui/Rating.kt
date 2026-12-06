package acme.ui

import acme.tokens.IconName
import acme.tokens.Typography
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.*
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.roundToInt

@Composable
fun Rating(
    label: String,
    value: Float? = null,
    modifier: Modifier = Modifier,
    max: Int = 5,
    allowHalf: Boolean = false,
    size: ControlSize? = null,
    readOnly: Boolean = false,
    enabled: Boolean = true,
    onValueChange: (Float) -> Unit = {},
) {
    val colors = LocalColors.current
    val sizes = LocalSizes.current
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val count = max.coerceAtLeast(1)
    val step = if (allowHalf) 0.5f else 1f
    fun normalize(n: Float) =
        ((if (n.isFinite()) n else 0f).coerceIn(0f, count.toFloat()) / step).roundToInt() * step
    var own by remember { mutableFloatStateOf(0f) }
    val current = normalize(value ?: own)
    val interactive = enabled && !readOnly
    // A half is the only fraction a value has.
    fun spoken(n: Float) = if (n % 1f == 0f) n.toInt().toString() else "${n.toInt()}.5"
    val announced = "${spoken(current)} / $count"
    fun change(n: Float) {
        val next = normalize(n)
        if (!interactive || next == current) return
        if (value == null) own = next
        onValueChange(next)
    }
    val iconSize =
        when (size ?: LocalComponentDefaults.current.rating.size ?: ControlSize.Md) {
            ControlSize.Sm -> IconSize.Sm
            ControlSize.Md -> IconSize.Md
            ControlSize.Lg -> IconSize.Lg
        }
    Column(modifier) {
        Text(label, style = Typography.label)
        Row(
            Modifier.semantics(mergeDescendants = true) {
                    desktopAccessibleDescription(label, state = announced)
                    // Without it a screen reader makes a percentage of the range: "70 percent"
                    // for three and a half stars of five.
                    stateDescription = announced
                    progressBarRangeInfo =
                        ProgressBarRangeInfo(
                            current,
                            0f..count.toFloat(),
                            (count / step).toInt() - 1,
                        )
                    if (!enabled) disabled()
                    if (interactive)
                        setProgress {
                            change(it)
                            true
                        }
                }
                .onPreviewKeyEvent {
                    if (
                        !interactive ||
                            it.type != KeyEventType.KeyDown ||
                            it.isAltPressed ||
                            it.isCtrlPressed ||
                            it.isMetaPressed
                    )
                        false
                    else {
                        when (it.key) {
                            Key.DirectionRight -> change(current + if (rtl) -step else step)
                            Key.DirectionLeft -> change(current + if (rtl) step else -step)
                            Key.MoveHome -> change(0f)
                            Key.MoveEnd -> change(count.toFloat())
                            else -> return@onPreviewKeyEvent false
                        }
                        true
                    }
                }
                .focusable(interactive)
        ) {
            repeat(count) { i ->
                Box(
                    Modifier.sizeIn(minWidth = sizes.targetMin, minHeight = sizes.targetMin)
                        .pointerInput(
                            i,
                            interactive,
                            current,
                            rtl,
                            allowHalf,
                            value,
                            onValueChange,
                        ) {
                            if (interactive)
                                detectTapGestures { pos ->
                                    val leading = (pos.x < this.size.width / 2f) != rtl
                                    change(i + if (allowHalf && leading) 0.5f else 1f)
                                }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        IconName.Star,
                        size = iconSize,
                        filled = current >= i + 1,
                        color =
                            if (!enabled) colors.ratingDisabled
                            else if (current >= i + 1) colors.ratingFilled else colors.ratingEmpty,
                    )
                    if (current == i + 0.5f)
                        Icon(
                            IconName.StarHalf,
                            size = iconSize,
                            filled = true,
                            directional = true,
                            color = if (enabled) colors.ratingFilled else colors.ratingDisabled,
                        )
                }
            }
        }
    }
}
