package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.dp

@Composable
internal fun Tier2ComponentsSection() {
    var selectedBar by remember { mutableStateOf<String?>(null) }

    val trafficSeries = remember {
        listOf(
            ChartSeries(id = "web", label = "Web", data = listOf(120f, 180f, 165f, 240f, 290f, 310f)),
            ChartSeries(id = "mobile", label = "Mobile", data = listOf(80f, 110f, 130f, 175f, 210f, 245f)),
        )
    }
    val months = remember { listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun") }

    Section("Data Visualization") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s4)) {
            BarList(
                label = "Top endpoints",
                items = listOf(
                    BarListItem(id = "docs", label = "/docs", value = 4820f, formattedValue = "4,820"),
                    BarListItem(id = "api", label = "/api/v1/tokens", value = 3210f, formattedValue = "3,210"),
                    BarListItem(id = "design", label = "/design", value = 1940f, formattedValue = "1,940"),
                    BarListItem(id = "health", label = "/healthz", value = 1260f),
                ),
                sort = true,
                tone = BarListTone.Accent,
                size = BarListSize.Md,
                onSelect = { selectedBar = it },
            )
            if (selectedBar != null) {
                Text(text = "Selected: $selectedBar", tone = TextTone.Secondary)
            }

            Chart(
                label = "Monthly requests (line)",
                variant = ChartVariant.Line,
                series = trafficSeries,
                categories = months,
                height = 180.dp,
            )

            Chart(
                label = "Monthly requests (area)",
                variant = ChartVariant.Area,
                series = trafficSeries,
                categories = months,
                height = 180.dp,
            )

            Chart(
                label = "Monthly requests (bar)",
                variant = ChartVariant.Bar,
                series = trafficSeries,
                categories = months,
                height = 180.dp,
            )

            Chart(
                label = "Traffic share (donut)",
                variant = ChartVariant.Donut,
                series = listOf(ChartSeries(id = "share", label = "Share", data = listOf(45f, 30f, 15f, 10f))),
                categories = listOf("Web", "iOS", "Android", "Desktop"),
                height = 180.dp,
            )

            Chart(
                label = "Net change (below zero)",
                variant = ChartVariant.Bar,
                series = listOf(ChartSeries(id = "net", label = "Net", data = listOf(12f, -8f, 0f, 21.5f, -3f, 9f), colorIndex = 4)),
                categories = months,
                height = 180.dp,
            )

            Tracker(
                label = "30-day API uptime",
                size = TrackerSize.Md,
                segments = List(20) { idx ->
                    val tone = when (idx) {
                        7 -> TrackerTone.Warning
                        13 -> TrackerTone.Danger
                        18 -> TrackerTone.Info
                        19 -> TrackerTone.Empty
                        else -> TrackerTone.Success
                    }
                    TrackerSegment(id = "day-$idx", tone = tone, label = "Day ${idx + 1}: ${tone.name}")
                },
            )
        }
    }
}
