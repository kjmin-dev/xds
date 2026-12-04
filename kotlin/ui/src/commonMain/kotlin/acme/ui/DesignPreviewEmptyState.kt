package acme.ui

import acme.tokens.IconName
import androidx.compose.runtime.Composable

@Composable
internal fun EmptyStateSection() {
    Section("Empty state") {
        Card {
            EmptyState(
                icon = IconName.Search,
                title = "No results for “tokens”",
                description = "Check the spelling, or search all files instead of this folder.",
                action = { Button("Search all files", onClick = {}) },
            )
        }
        EmptyState(
            icon = IconName.BellOff,
            title = "No notifications",
            description = "When someone mentions you, it shows up here.",
        )
    }
}
