package acme.ui

import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.SolidColor
import kotlinx.datetime.DayOfWeek
import kotlinx.datetime.LocalDate

@Composable
internal fun Tier1ComponentsSection() {
    val colors = LocalColors.current
    var selectedDate by remember { mutableStateOf<LocalDate?>(LocalDate(2026, 3, 18)) }
    var domain by remember { mutableStateOf("acme-design") }
    var lastSplitAction by remember { mutableStateOf("Publish") }

    Section("Core Tier 1 Components") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s4)) {
            Samples {
                StatusDot(tone = StatusDotTone.Success, pulse = true, label = "Online")
                StatusDot(tone = StatusDotTone.Warning, label = "Degraded")
                StatusDot(tone = StatusDotTone.Danger, label = "Offline")
                StatusDot(tone = StatusDotTone.Accent, size = StatusDotSize.Lg, label = "Syncing")
                StatusDot(tone = StatusDotTone.Neutral, size = StatusDotSize.Sm, label = "Idle")
            }

            Samples {
                ButtonGroup(label = "Alignment", attached = true) {
                    Button(label = "Left", onClick = {}, variant = ButtonVariant.Secondary, size = ControlSize.Sm)
                    Button(label = "Center", onClick = {}, variant = ButtonVariant.Secondary, size = ControlSize.Sm)
                    Button(label = "Right", onClick = {}, variant = ButtonVariant.Secondary, size = ControlSize.Sm)
                }
                SplitButton(
                    label = lastSplitAction,
                    items = listOf(
                        SplitButtonItem(id = "schedule", label = "Schedule publish"),
                        SplitButtonItem(id = "draft", label = "Save as draft"),
                        SplitButtonItem(id = "archive", label = "Archive", danger = true),
                    ),
                    onClick = { lastSplitAction = "Publish" },
                    onSelect = { lastSplitAction = it },
                )
            }

            InputGroup(startAddon = "https://", endAddon = ".acme.dev") {
                BasicTextField(
                    value = domain,
                    onValueChange = { domain = it },
                    singleLine = true,
                    textStyle = Typography.body.resolved(colors.fieldText),
                    cursorBrush = SolidColor(colors.accentDefault),
                    modifier = Modifier.padding(horizontal = Space.s3, vertical = Space.s2),
                )
            }

            Meter(
                value = 72f,
                label = "Storage quota",
                min = 0f,
                max = 100f,
                low = 30f,
                high = 80f,
                optimum = 20f,
                valueLabel = "72%",
            )

            Samples(gap = Space.s4) {
                Sparkline(
                    data = listOf(12f, 18f, 15f, 24f, 29f, 26f, 35f),
                    label = "Weekly signups",
                    variant = SparklineVariant.Line,
                    tone = SparklineTone.Success,
                )
                Sparkline(
                    data = listOf(22f, 19f, 25f, 14f, 17f, 11f, 9f),
                    label = "Error rate",
                    variant = SparklineVariant.Bar,
                    tone = SparklineTone.Danger,
                )
            }

            StatCard(
                label = "Active workspaces",
                value = "12,480",
                delta = "+8.4% vs last week",
                deltaTone = StatCardDeltaTone.Success,
                description = "Measured across all regions",
                sparkline = listOf(92f, 96f, 95f, 101f, 108f, 115f, 124f),
            )

            DescriptionList(
                items = listOf(
                    DescriptionItem(term = "Workspace", description = "acme-design"),
                    DescriptionItem(term = "Region", description = "us-west-2"),
                    DescriptionItem(term = "Plan", description = "Enterprise"),
                    DescriptionItem(term = "Status", description = "Active"),
                ),
                layout = DescriptionListLayout.Grid,
                columns = 2,
            )

            Timeline(
                items = listOf(
                    TimelineItem(
                        id = "1",
                        title = "Release 2.4 deployed",
                        description = "All 11 client targets passed verification.",
                        timestamp = "10m ago",
                        tone = TimelineTone.Success,
                    ),
                    TimelineItem(
                        id = "2",
                        title = "Token contrast audit",
                        description = "Checked light, dark, and more-contrast pairs.",
                        timestamp = "1h ago",
                        tone = TimelineTone.Accent,
                    ),
                    TimelineItem(
                        id = "3",
                        title = "Canary build started",
                        timestamp = "2h ago",
                        tone = TimelineTone.Neutral,
                    ),
                ),
            )

            Calendar(
                label = "Release date",
                value = selectedDate,
                onValueChange = { selectedDate = it },
                isDateUnavailable = { it.dayOfWeek >= DayOfWeek.SATURDAY },
            )
        }
    }
}
