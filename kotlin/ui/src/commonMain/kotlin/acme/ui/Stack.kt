package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Axis orientation of a [Stack]. */
enum class StackLayout { Vertical, Horizontal }

/** Token-backed spacing scale for [Stack]. */
enum class StackGap { None, Xs, Sm, Md, Lg, Xl }

/** Cross-axis alignment for [Stack]. */
enum class StackAlign { Start, Center, End, Stretch }

/** Main-axis justification for [Stack]. */
enum class StackJustify { Start, Center, End, SpaceBetween }

@Composable
private fun resolveStackGap(gap: StackGap): Dp = when (gap) {
    StackGap.None -> 0.dp
    StackGap.Xs -> Space.s1
    StackGap.Sm -> Space.s2
    StackGap.Md -> Space.s4
    StackGap.Lg -> Space.s6
    StackGap.Xl -> Space.s8
}

/**
 * Token-spaced vertical or horizontal layout stack enforcing design-system gap, alignment,
 * justification, and wrapping.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun Stack(
    modifier: Modifier = Modifier,
    layout: StackLayout = LocalComponentDefaults.current.stack.layout ?: StackLayout.Vertical,
    gap: StackGap = StackGap.Md,
    align: StackAlign = StackAlign.Stretch,
    justify: StackJustify = StackJustify.Start,
    wrap: Boolean = false,
    content: @Composable () -> Unit,
) {
    val spacing = resolveStackGap(gap)
    when (layout) {
        StackLayout.Vertical -> {
            val horizontalAlignment = when (align) {
                StackAlign.Start, StackAlign.Stretch -> Alignment.Start
                StackAlign.Center -> Alignment.CenterHorizontally
                StackAlign.End -> Alignment.End
            }
            val verticalArrangement = when (justify) {
                StackJustify.Start -> Arrangement.spacedBy(spacing, Alignment.Top)
                StackJustify.Center -> Arrangement.spacedBy(spacing, Alignment.CenterVertically)
                StackJustify.End -> Arrangement.spacedBy(spacing, Alignment.Bottom)
                StackJustify.SpaceBetween -> Arrangement.SpaceBetween
            }
            Column(
                modifier = modifier,
                verticalArrangement = verticalArrangement,
                horizontalAlignment = horizontalAlignment,
            ) {
                content()
            }
        }
        StackLayout.Horizontal -> {
            val verticalAlignment = when (align) {
                StackAlign.Start, StackAlign.Stretch -> Alignment.Top
                StackAlign.Center -> Alignment.CenterVertically
                StackAlign.End -> Alignment.Bottom
            }
            val horizontalArrangement = when (justify) {
                StackJustify.Start -> Arrangement.spacedBy(spacing, Alignment.Start)
                StackJustify.Center -> Arrangement.spacedBy(spacing, Alignment.CenterHorizontally)
                StackJustify.End -> Arrangement.spacedBy(spacing, Alignment.End)
                StackJustify.SpaceBetween -> Arrangement.SpaceBetween
            }
            if (wrap) {
                FlowRow(
                    modifier = modifier,
                    horizontalArrangement = horizontalArrangement,
                    verticalArrangement = Arrangement.spacedBy(spacing),
                ) {
                    content()
                }
            } else {
                Row(
                    modifier = modifier,
                    horizontalArrangement = horizontalArrangement,
                    verticalAlignment = verticalAlignment,
                ) {
                    content()
                }
            }
        }
    }
}
