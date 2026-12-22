package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.semantics

@Immutable
class CheckboxOption<T>(
    val value: T,
    val label: String,
    val description: String? = null,
    val disabled: Boolean = false,
)

/** Independent choices; changes always follow the order of the options. */
@Composable
fun <T> CheckboxGroup(
    label: String,
    options: List<CheckboxOption<T>>,
    values: List<T>,
    onValuesChange: (List<T>) -> Unit,
    modifier: Modifier = Modifier,
    description: String? = null,
    error: String? = null,
    enabled: Boolean = true,
) {
    Column(
        modifier,
        verticalArrangement = Arrangement.spacedBy(Space.s2),
    ) {
        // The group carries the legend for a screen reader, which would otherwise hear it twice.
        FieldLabel(label, enabled, Modifier.clearAndSetSemantics {})
        Column(
            modifier =
                Modifier.semantics {
                    desktopAccessibleDescription(label, error = error)
                    collectionInfo = CollectionInfo(rowCount = options.size, columnCount = 1)
                    if (error != null) error(error)
                },
            verticalArrangement = Arrangement.spacedBy(Space.s2),
        ) {
            options.forEachIndexed { index, option ->
                Column(verticalArrangement = Arrangement.spacedBy(Space.s1)) {
                    Checkbox(
                        checked = option.value in values,
                        onCheckedChange = { checked ->
                            val selected = values.toMutableSet()
                            if (checked) selected.add(option.value) else selected.remove(option.value)
                            onValuesChange(
                                options.map { it.value }.distinct().filter { it in selected }
                            )
                        },
                        label = option.label,
                        enabled = enabled && !option.disabled,
                        modifier =
                            Modifier.semantics {
                                // Checkbox already merges Text(option.label); add only the description.
                                if (option.description != null)
                                    contentDescription = option.description
                                if (error != null) error(error)
                                collectionItemInfo =
                                    CollectionItemInfo(
                                        rowIndex = index,
                                        rowSpan = 1,
                                        columnIndex = 0,
                                        columnSpan = 1,
                                    )
                            },
                    )
                    if (option.description != null)
                        FieldHelp(
                            error = null,
                            description = option.description,
                            modifier = Modifier.clearAndSetSemantics {},
                        )
                }
            }
        }
        FieldHelp(error = error, description = description)
    }
}
