package acme.ui

import acme.tokens.IconName
import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
internal fun MediaSection() {
    Section("Media") {
        SectionHeader(
            title = "Continue watching",
            description = "Pick up where you left off.",
            action = SectionHeaderAction("See all") {},
        )
        // Every ratio at the same width, so the heights show the shapes.
        Samples(gap = Space.s3) {
            for (ratio in ThumbnailRatio.entries) {
                Thumbnail(SamplePicture, "A portrait at sunset", Modifier.width(120.dp), ratio = ratio)
            }
        }
        // The picture cannot be loaded, there is none, a badge, a bar, and both.
        Samples(gap = Space.s3) {
            val wide = Modifier.width(160.dp)
            Thumbnail(BrokenPicture, "Hallasan at dawn", wide)
            Thumbnail(null, "", wide)
            Thumbnail(SamplePicture, "A portrait at sunset", wide, badge = "12:04")
            Thumbnail(SamplePicture, "A portrait at sunset", wide, progress = 0.4f)
            Thumbnail(SamplePicture, "A portrait at sunset", wide, badge = "1:02:45", progress = 0.75f)
        }

        BoxWithConstraints {
            // Two across where there is room, as in a feed, their tops in line.
            val across = if (maxWidth >= 640.dp) 2 else 1
            val width = (maxWidth - Space.s4 * (across - 1)) / across
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(Space.s4),
                verticalArrangement = Arrangement.spacedBy(Space.s4),
            ) {
                MediaCard(
                    title = "Designing tokens that last: a talk from the Seoul design meetup",
                    modifier = Modifier.width(width),
                    src = SamplePicture,
                    alt = "A portrait at sunset",
                    badge = "24:10",
                    progress = 0.35f,
                    meta = listOf("Kim Minjun", "12K views · 3 days ago"),
                    leading = { Avatar("Kim Minjun", src = SamplePicture) },
                    action = { VideoMenu() },
                    onClick = {},
                )
                MediaCard(
                    title = "Hallasan at dawn",
                    modifier = Modifier.width(width),
                    src = BrokenPicture,
                    alt = "Hallasan at dawn",
                    badge = "8:31",
                    meta = listOf("Lee Seoyeon", "2 weeks ago"),
                    leading = { Avatar("Lee Seoyeon") },
                    action = { VideoMenu() },
                    onClick = {},
                )
            }
        }
        // As wide as a list beside a video would be, rather than the whole window.
        val listWidth = Modifier.widthIn(max = 560.dp)
        MediaCard(
            title = "A short guide to color contrast, and why 4.5 to 1 is the number",
            modifier = listWidth,
            layout = MediaCardLayout.Horizontal,
            src = SamplePicture,
            alt = "A portrait at sunset",
            badge = "6:12",
            meta = listOf("Park Jihoon", "3.4K views"),
            action = { VideoMenu() },
            onClick = {},
        )
        MediaCard(
            title = "Not pressable: the card has no fill and no padding of its own",
            modifier = listWidth,
            layout = MediaCardLayout.Horizontal,
            src = SamplePicture,
            alt = "A portrait at sunset",
            ratio = ThumbnailRatio.Ratio1x1,
            meta = listOf("Choi Yuna"),
        )

        // On its own, not over a group of content.
        SectionHeader(
            title = "Recommended for you",
            description = "Based on what you watched this week.",
            icon = IconName.Sparkles,
            level = 3,
        )
    }
}

/** The menu a media card's action opens. */
@Composable
private fun VideoMenu() {
    Menu(
        label = "Video",
        items = listOf(
            MenuItem.Action("Save to a list", onSelect = {}, icon = IconName.ListPlus),
            MenuItem.Action("Share", onSelect = {}, icon = IconName.Share2),
            MenuItem.Separator,
            MenuItem.Action("Not interested", onSelect = {}, icon = IconName.Ban),
        ),
        align = MenuAlign.End,
    ) { open ->
        IconButton(IconName.EllipsisVertical, "More actions", onClick = open, size = ControlSize.Sm)
    }
}
