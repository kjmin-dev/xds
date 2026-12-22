package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Radius
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics

enum class SourcesVariant { Inline, List }

@Immutable
data class SourceItem(
    val id: String,
    val title: String,
    val url: String? = null,
    val domain: String? = null,
    val snippet: String? = null,
)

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
                    val pillText = buildString {
                        append("[${index + 1}] ")
                        append(item.domain?.takeIf { it.isNotBlank() } ?: item.title)
                    }
                    Chip(
                        label = pillText,
                        onClick = { onSelect?.invoke(item.id) },
                        variant = ChipVariant.Standard,
                        enabled = onSelect != null,
                    )
                }
            }
        } else {
            val shape = RoundedCornerShape(Radius.md)
            Column(verticalArrangement = Arrangement.spacedBy(Space.s2)) {
                items.forEachIndexed { index, item ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(shape)
                            .background(colors.backgroundSurface)
                            .border(Border.widthThin, colors.borderDefault, shape)
                            .then(
                                if (onSelect != null) {
                                    Modifier
                                        .clickable { onSelect(item.id) }
                                        .semantics { role = Role.Button }
                                } else {
                                    Modifier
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
