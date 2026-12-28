package acme.ui

import acme.tokens.IconName
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

// What the fields that hold a choice share: the groups of a list of options, and the control that
// takes the choice away.

/**
 * [options] in the order a list shows them: those of a group together, where the first of them is.
 * The same as the web's `listedOptions`.
 */
fun <T> listedOptions(options: List<SelectOption<T>>): List<SelectOption<T>> =
    if (options.all { it.group == null }) options else options.groupBy { it.group }.values.flatten()

/** A line of an open list. */
@Immutable
sealed interface ListLine {
    /**
     * Where a group starts, with its name. The options of no group have none, only the room that
     * parts them from the group before.
     */
    data class Group(val name: String?) : ListLine

    /** An option, by its place among those listed. */
    data class Option(val place: Int) : ListLine
}

/** The lines of a list of [options], which are in the order of [listedOptions]. */
fun <T> listLines(options: List<SelectOption<T>>): List<ListLine> = buildList {
    var group: String? = null
    options.forEachIndexed { place, option ->
        if (option.group != group) {
            group = option.group
            add(ListLine.Group(option.group))
        }
        add(ListLine.Option(place))
    }
}

/**
 * The line a group starts with: its name, a heading to a screen reader.
 *
 * @param first The first line of the list has nothing above it to stand clear of.
 * @param compact Lines up with a popup's rows. Otherwise with the full rows of a sheet.
 */
@Composable
fun GroupLine(name: String?, first: Boolean, compact: Boolean, modifier: Modifier = Modifier) {
    val room = if (first) 0.dp else Space.s1
    if (name == null) {
        Spacer(modifier.height(room))
        return
    }
    BasicText(
        text = name,
        modifier = modifier
            .fillMaxWidth()
            .padding(top = room)
            .padding(horizontal = if (compact) Space.s2 else Space.s3, vertical = Space.s1)
            .semantics { heading() },
        style = Typography.footnote.copy(fontWeight = Typography.label.fontWeight)
            .resolved(LocalColors.current.textSecondary),
    )
}

/**
 * What the control of a field empties it with, or null where the field has no such control: it has
 * one only while it is [clearable].
 */
fun clearing(clearable: Boolean, onClear: (() -> Unit)?): (() -> Unit)? = if (clearable) onClear ?: {} else null

/**
 * The control in a field that takes its choice away.
 *
 * @param label The field's label, which its name ends with: "Clear Plan".
 */
@Composable
fun ClearControl(label: String, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val colors = LocalColors.current
    val name = "${LocalLabels.current.clear} $label"
    val interactions = remember { MutableInteractionSource() }
    val hovered by interactions.collectIsHoveredAsState()
    Box(
        modifier = modifier
            .size(LocalSizes.current.targetMin)
            .focusRing(CircleShape)
            .clickable(
                interactionSource = interactions,
                indication = null,
                role = Role.Button,
                onClick = onClick,
            )
            .semantics { contentDescription = name },
        contentAlignment = Alignment.Center,
    ) {
        Icon(IconName.CircleX, size = IconSize.Sm, color = if (hovered) colors.fieldText else colors.fieldPlaceholder)
    }
}

/**
 * The room a field that opens a list keeps for the control over it: before its icon, or in place of
 * the icon with [overIcon], as [ClearableField] lays the control.
 */
@Composable
fun ClearRoom(overIcon: Boolean = false) {
    val sizes = LocalSizes.current
    val room = if (overIcon) (sizes.targetMin + sizes.iconSm) / 2 else sizes.targetMin
    Spacer(Modifier.width(room - Space.s1))
}

/**
 * A field that opens something on a press, with the control that empties it over its end, before
 * its icon. The control is beside the field rather than in it: the field is one button to a screen
 * reader, which hears nothing of what is inside.
 *
 * @param onClear Takes the choice away. Null while there is none, and no control then.
 * @param overIcon Lays the control where the icon is, which the field then leaves out.
 */
@Composable
fun ClearableField(
    label: String,
    onClear: (() -> Unit)?,
    modifier: Modifier = Modifier,
    overIcon: Boolean = false,
    field: @Composable () -> Unit,
) {
    val sizes = LocalSizes.current
    Box(modifier) {
        field()
        if (onClear != null) {
            ClearControl(
                label = label,
                onClick = onClear,
                modifier = Modifier
                    .align(Alignment.CenterEnd)
                    // The middle of the icon's place is closer to the edge than half of the control.
                    .then(
                        if (overIcon) {
                            Modifier.offset(x = (sizes.targetMin - sizes.iconSm) / 2 - Space.s3)
                        } else {
                            Modifier.padding(end = Space.s3 + sizes.iconSm + Space.s1)
                        },
                    ),
            )
        }
    }
}
